"""Deployment metadata and the unprivileged manual-publish request queue."""

import asyncio
import os
import re
import stat
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path

from aiohttp import ClientError, ClientSession, ClientTimeout


_REPOSITORY = "Ames575/MygoLivePractice"
_API = f"https://api.github.com/repos/{_REPOSITORY}"
_WEB = f"https://github.com/{_REPOSITORY}"
_RUNS = "/actions/workflows/deploy-production.yml/runs"
_RUN_FILTER = {"branch": "main", "event": "push"}
_RELEASE = Path(__file__).resolve().parents[1]
_CACHE_SECONDS = 15 * 60
_MANUAL_REFRESH_SECONDS = 120
_SHA = re.compile(r"[0-9a-f]{40}")
_RUN_STATE = re.compile(r"[a-z_]{1,32}")


def valid_sha(value):
    return isinstance(value, str) and _SHA.fullmatch(value) is not None


def _read_marker(path):
    """Report presence separately so malformed queue files cannot be overwritten."""
    try:
        descriptor = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    except FileNotFoundError:
        return False, None
    except OSError:
        return True, None
    with os.fdopen(descriptor, "rb") as file:
        info = os.fstat(file.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_size != 41:
            return True, None
        contents = file.read(42)
    digest = contents[:-1].decode("ascii", errors="replace")
    return True, digest if contents.endswith(b"\n") and valid_sha(digest) else None


@dataclass(frozen=True, slots=True)
class _WorkflowRun:
    sha: str
    status: str
    conclusion: str | None
    run_id: int

    @property
    def successful(self):
        return self.status == "completed" and self.conclusion == "success"

    def payload(self):
        return {
            "status": self.status,
            "conclusion": self.conclusion,
            "url": f"{_WEB}/actions/runs/{self.run_id}",
        }

    @classmethod
    def parse(cls, data):
        sha, status, conclusion, run_id = (data[key] for key in ("head_sha", "status", "conclusion", "id"))
        if (
            data["head_branch"] != "main" or data["event"] != "push" or not valid_sha(sha)
            or not isinstance(status, str) or not _RUN_STATE.fullmatch(status)
            or (conclusion is not None and (not isinstance(conclusion, str) or not _RUN_STATE.fullmatch(conclusion)))
            or type(run_id) is not int or run_id <= 0
        ):
            raise ValueError("Unexpected GitHub workflow run")
        return cls(sha, status, conclusion, run_id)


_GITHUB_ERRORS = (ClientError, OSError, TimeoutError, ValueError, KeyError, TypeError)


class DeploymentStatus:
    def __init__(self, request_file: str | Path | None = None, *, release_dir: Path = _RELEASE):
        self._release_dir = release_dir
        self._request_file = Path(request_file) if request_file else None
        self._inflight_file = self._request_file.with_suffix(".inflight") if self._request_file else None
        self._refresh_lock = asyncio.Lock()
        self._refresh_after = 0.0
        self._latest = None
        self._validated = None
        self._workflow = None
        self._updated_at = None
        self._stale = True
        self._pulls: dict[str, tuple[float, dict | None]] = {}

    async def _github(self, session, route, **params):
        async with session.get(_API + route, params=params, allow_redirects=False) as response:
            if response.status != 200:
                raise ValueError("GitHub did not return metadata")
            return await response.json()

    async def _pull(self, session, sha):
        cached = self._pulls.get(sha)
        if cached is not None and time.monotonic() < cached[0]:
            return
        try:
            data = await self._github(session, f"/commits/{sha}/pulls", per_page=10)
            if not isinstance(data, list):
                raise ValueError("Unexpected GitHub pull request list")
            merged = []
            for pull in data:
                base = pull["base"]
                if (
                    not pull["merged_at"] or pull["state"] != "closed" or base["ref"] != "main"
                    or base["repo"]["full_name"].lower() != _REPOSITORY.lower()
                    or type(pull["number"]) is not int or pull["number"] <= 0
                    or not isinstance(pull["title"], str)
                ):
                    continue
                merged.append(pull)
        except _GITHUB_ERRORS:
            return
        exact = [pull for pull in merged if pull.get("merge_commit_sha") == sha]
        choice = exact[0] if len(exact) == 1 else merged[0] if len(merged) == 1 else None
        association = None
        if choice:
            number = choice["number"]
            association = {"number": number, "url": f"{_WEB}/pull/{number}", "title": choice["title"][:300]}
        if len(self._pulls) >= 32 and sha not in self._pulls:
            self._pulls.pop(next(iter(self._pulls)))
        expiry = float("inf") if association else time.monotonic() + 2 * _CACHE_SECONDS
        self._pulls[sha] = expiry, association

    async def _workflow_runs(self, session, **params):
        data = await self._github(session, _RUNS, **_RUN_FILTER, **params)
        return [_WorkflowRun.parse(run) for run in data["workflow_runs"]]

    def _refresh_due(self, manual):
        threshold = self._refresh_after
        if manual:
            threshold -= _CACHE_SECONDS - _MANUAL_REFRESH_SECONDS
        return time.monotonic() >= threshold

    async def _refresh(self, current, manual):
        if not self._refresh_due(manual):
            return
        async with self._refresh_lock:
            if not self._refresh_due(manual):
                return
            async with ClientSession(
                timeout=ClientTimeout(total=5),
                headers={"Accept": "application/vnd.github+json", "User-Agent": "mygo-live-deployment-status"},
            ) as session:
                try:
                    ref, runs = await asyncio.gather(
                        self._github(session, "/git/ref/heads/main"), self._workflow_runs(session, per_page=10),
                        return_exceptions=True,
                    )
                    for result in (ref, runs):
                        if isinstance(result, BaseException):
                            raise result
                    latest = ref["object"]["sha"]
                    if ref["ref"] != "refs/heads/main" or ref["object"]["type"] != "commit" or not valid_sha(latest):
                        raise ValueError("Unexpected GitHub main ref")
                except _GITHUB_ERRORS:
                    self._stale = True
                else:
                    validated = next((run.sha for run in runs if run.successful), None)
                    if validated is None and runs:
                        try:
                            successes = await self._workflow_runs(session, status="success", per_page=1)
                            validated = next((run.sha for run in successes if run.successful), None)
                        except _GITHUB_ERRORS:
                            validated = self._validated
                    self._latest = latest
                    self._validated = validated
                    self._workflow = runs[0] if runs and runs[0].sha == latest else None
                    self._updated_at = time.time_ns() // 1_000_000
                    self._stale = False
                    commits = {sha for sha in (current, latest, validated) if sha}
                    await asyncio.gather(*(self._pull(session, sha) for sha in commits))
            self._refresh_after = time.monotonic() + _CACHE_SECONDS

    def _commit(self, sha):
        return {"sha": sha, "pr": self._pulls.get(sha, (0.0, None))[1]} if sha else None

    def _pending(self):
        if self._request_file is None:
            return False, None
        exists, sha = _read_marker(self._request_file)
        return (exists, sha) if exists else _read_marker(self._inflight_file)

    def _publish_error(self, latest, current):
        if self._request_file is None or not os.access(self._request_file.parent, os.W_OK | os.X_OK):
            return "publish_unavailable"
        if self._pending()[0]:
            return "deployment_pending"
        if self._stale:
            return "github_unavailable"
        if not current or current == latest or latest != self._latest:
            return "release_changed"
        if latest != self._validated or self._workflow is None or not self._workflow.successful:
            return "release_not_validated"
        return None

    async def snapshot(self, *, refresh=False):
        current = _read_marker(self._release_dir / ".ready")[1]
        await self._refresh(current, refresh)
        return {
            "current": self._commit(current),
            "latest": self._commit(self._latest),
            "validated": self._commit(self._validated),
            "workflow": self._workflow.payload() if self._workflow else None,
            "can_publish": self._publish_error(self._latest, current) is None,
            "pending_sha": self._pending()[1],
            "updated_at": self._updated_at,
            "stale": self._stale,
            "error": "github_unavailable" if self._stale else None,
        }

    def request_publish(self, sha):
        current = _read_marker(self._release_dir / ".ready")[1]
        error = self._publish_error(sha, current)
        if error:
            return error
        try:
            with tempfile.NamedTemporaryFile(dir=self._request_file.parent, prefix=".deployment-request-") as file:
                file.write(f"{sha}\n".encode("ascii"))
                file.flush()
                os.fsync(file.fileno())
                if self._pending()[0]:
                    return "deployment_pending"
                # Link the completed file without replacing a concurrent request.
                os.link(file.name, self._request_file)
        except FileExistsError:
            return "deployment_pending"
        except OSError:
            return "publish_unavailable"
        return None
