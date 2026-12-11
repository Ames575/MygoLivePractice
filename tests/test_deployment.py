import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, Mock

from aiohttp.test_utils import TestClient, TestServer

from server.dashboard import DASHBOARD_COOKIE, create_dashboard_app
from server.deployment import DeploymentStatus


CURRENT, LATEST, EARLIER = "a" * 40, "b" * 40, "c" * 40
PASSWORD = "deployment-dashboard-test-password"


def run(sha, status="completed", conclusion="success", run_id=12):
    return {
        "head_sha": sha, "head_branch": "main", "event": "push",
        "status": status, "conclusion": conclusion, "id": run_id,
    }


def pull(sha, number, *, merged=True):
    return {
        "merge_commit_sha": sha, "number": number, "title": f"Release {number}", "state": "closed",
        "merged_at": "2026-12-12T00:00:00Z" if merged else None,
        "base": {"ref": "main", "repo": {"full_name": "Ames575/MygoLivePractice"}},
        "html_url": "https://unrelated.example/will-not-be-used",
    }


class DeploymentTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.directory = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.request = self.directory / "deployment.request"
        (self.directory / ".ready").write_text(CURRENT + "\n")
        self.deployment = DeploymentStatus(self.request, release_dir=self.directory)
        self.ref = LATEST
        self.runs = [run(LATEST)]
        self.pulls = {
            CURRENT: [pull(CURRENT, 19), pull(CURRENT, 100, merged=False)],
            LATEST: [pull(EARLIER, 20), pull(LATEST, 21)],
        }
        self.deployment._github = AsyncMock(side_effect=self.github)
        dashboard = create_dashboard_app(
            Mock(), PASSWORD, "127.0.0.1", close_room=AsyncMock(), allow_loopback_http=True,
            deployment=self.deployment,
        )
        self.client = await self.enterAsyncContext(TestClient(TestServer(dashboard)))
        self.origin = {"Origin": str(self.client.make_url("/").origin())}

    async def github(self, _session, path, **params):
        if path == "/git/ref/heads/main":
            return {"ref": "refs/heads/main", "object": {"sha": self.ref, "type": "commit"}}
        if path == "/actions/workflows/deploy-production.yml/runs":
            self.assertEqual(params["branch"], "main")
            self.assertEqual(params["event"], "push")
            return {"workflow_runs": self.runs}
        if path.startswith("/commits/") and path.endswith("/pulls"):
            return self.pulls.get(path.split("/")[2], [])
        self.fail("Unexpected GitHub endpoint")

    async def login(self):
        async with self.client.post("/api/session", json={"key": PASSWORD}, headers=self.origin) as response:
            self.assertEqual(response.status, 200)
            session = response.cookies[DASHBOARD_COOKIE].value
        return {**self.origin, "Cookie": f"{DASHBOARD_COOKIE}={session}"}

    async def snapshot(self, headers, *, refresh=False):
        url = "/api/deployment?refresh=1" if refresh else "/api/deployment"
        async with self.client.get(url, headers=headers) as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            return await response.json()

    async def test_status_auth_and_commit_provenance(self):
        async with self.client.get("/api/deployment") as response:
            self.assertEqual(response.status, 401)
        async with self.client.post("/api/deployment/publish", headers=self.origin, json={"sha": LATEST}) as response:
            self.assertEqual(response.status, 401)
        self.deployment._github.assert_not_awaited()
        headers = await self.login()
        state = await self.snapshot(headers)
        self.assertEqual(state["current"]["sha"], CURRENT)
        self.assertEqual(state["current"]["pr"]["number"], 19)
        self.assertEqual(state["validated"], state["latest"])
        self.assertEqual(state["latest"]["pr"], {
            "number": 21, "title": "Release 21", "url": "https://github.com/Ames575/MygoLivePractice/pull/21",
        })
        self.assertEqual(state["workflow"]["url"], "https://github.com/Ames575/MygoLivePractice/actions/runs/12")
        self.assertTrue(state["can_publish"])
        calls = self.deployment._github.await_count
        self.assertEqual(await self.snapshot(headers), state)
        self.assertEqual(self.deployment._github.await_count, calls)

    async def test_validated_sha_must_match_and_same_sha_retry_must_pass(self):
        headers = await self.login()
        self.runs = [run(LATEST, "in_progress", None), run(EARLIER)]
        state = await self.snapshot(headers)
        self.assertEqual(state["validated"], {"sha": EARLIER, "pr": None})
        self.assertEqual(state["workflow"]["status"], "in_progress")
        self.assertFalse(state["can_publish"])
        async with self.client.post("/api/deployment/publish", headers=headers, json={"sha": LATEST}) as response:
            self.assertEqual(response.status, 409)
            self.assertEqual((await response.json())["error"], "release_not_validated")

        self.deployment._refresh_after = 0
        self.runs = [run(LATEST, conclusion="failure"), run(LATEST)]
        state = await self.snapshot(headers)
        self.assertEqual(state["latest"]["sha"], state["validated"]["sha"])
        self.assertFalse(state["can_publish"])
        self.assertFalse(self.request.exists())

    async def test_publish_checks_origin_and_sha_then_tracks_pending_and_inflight(self):
        headers = await self.login()
        for changes, candidate, status in (
            ({"Origin": "http://other.test"}, LATEST, 403),
            ({}, LATEST.upper(), 400),
            ({}, EARLIER, 409),
        ):
            async with self.client.post(
                "/api/deployment/publish", headers={**headers, **changes}, json={"sha": candidate}
            ) as response:
                self.assertEqual(response.status, status)
        self.assertFalse(self.request.exists())
        async with self.client.post("/api/deployment/publish", headers=headers, json={"sha": LATEST}) as response:
            self.assertEqual(response.status, 202)
            self.assertEqual(await response.json(), {"pending_sha": LATEST})
        self.assertEqual(self.request.read_bytes(), (LATEST + "\n").encode())
        self.assertEqual(self.request.stat().st_mode & 0o777, 0o600)
        self.assertEqual((await self.snapshot(headers))["pending_sha"], LATEST)

        inflight = self.request.with_suffix(".inflight")
        self.request.rename(inflight)
        state = await self.snapshot(headers)
        self.assertEqual(state["pending_sha"], LATEST)
        self.assertFalse(state["can_publish"])
        async with self.client.post("/api/deployment/publish", headers=headers, json={"sha": LATEST}) as response:
            self.assertEqual(response.status, 409)
            self.assertEqual((await response.json())["error"], "deployment_pending")
        self.assertFalse(self.request.exists())
        self.assertEqual(inflight.read_text(), LATEST + "\n")

    async def test_github_failure_retains_metadata_and_blocks_publish(self):
        headers = await self.login()
        before = await self.snapshot(headers)
        self.deployment._refresh_after = 0
        self.deployment._github.side_effect = OSError()
        after = await self.snapshot(headers)
        self.assertEqual(before["latest"], after["latest"])
        self.assertEqual(before["current"], after["current"])
        self.assertEqual(before["updated_at"], after["updated_at"])
        self.assertTrue(after["stale"])
        self.assertFalse(after["can_publish"])
        async with self.client.post("/api/deployment/publish", headers=headers, json={"sha": LATEST}) as response:
            self.assertEqual(response.status, 503)
            self.assertEqual((await response.json())["error"], "github_unavailable")
        self.assertFalse(self.request.exists())

    async def test_queue_symlink_is_not_followed_or_overwritten(self):
        headers = await self.login()
        target = self.directory / "other"
        target.write_text(CURRENT + "\n")
        os.symlink(target, self.request)
        state = await self.snapshot(headers)
        self.assertIsNone(state["pending_sha"])
        self.assertFalse(state["can_publish"])
        async with self.client.post("/api/deployment/publish", headers=headers, json={"sha": LATEST}) as response:
            self.assertEqual(response.status, 409)
        self.assertTrue(self.request.is_symlink())
        self.assertEqual(target.read_text(), CURRENT + "\n")

    async def test_manual_refresh_throttles_successes_and_errors(self):
        headers = await self.login()
        original = await self.snapshot(headers)
        calls = self.deployment._github.await_count
        self.assertEqual(await self.snapshot(headers, refresh=True), original)
        self.assertEqual(self.deployment._github.await_count, calls)
        self.deployment._refresh_after -= 121
        self.assertEqual(await self.snapshot(headers), original)
        self.assertEqual(self.deployment._github.await_count, calls)
        self.deployment._github.side_effect = OSError()
        self.assertTrue((await self.snapshot(headers, refresh=True))["stale"])
        calls = self.deployment._github.await_count
        self.deployment._github.side_effect = self.github
        self.assertTrue((await self.snapshot(headers, refresh=True))["stale"])
        self.assertEqual(self.deployment._github.await_count, calls)
