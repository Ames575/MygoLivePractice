"""Exercise only disposable local applications and isolated updater functions."""

import asyncio
import base64
from copy import deepcopy
from http.client import HTTPConnection
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
import zlib

from aiohttp.test_utils import TestClient, TestServer

from deploy.check_concerts import ACTORS, expected_tracks, stage_parts, verify
from server.app import create_app
from tests.test_concert_assets import WEBP


ROOT = Path(__file__).resolve().parents[1]
SCRIPT = (ROOT / "deploy/update.sh").read_text()


def make_bundle():
    def packed(size):
        return base64.b64encode(zlib.compress(bytes(920 * size))).decode()

    actors = {name: {"rig": {}, "pose": packed(16), "off": packed(8), "goals": packed(64)} for name in ACTORS}
    source = {"meta": {"N": 920}, "actors": actors, "tex": {"face.webp": WEBP.decode()}}
    return (
        '/* 489 */\nwindow.nativeSource=' + json.dumps(source, separators=(",", ":")) + ';\n'
        "const maps={},loader=new T.TextureLoader();\n"
        "const unpack=txt=>{return atob(txt)};\n"
        "const image=key=>'data:image/webp;base64,'+assets.tex[key];\n"
    )


class ConcertPreflightTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory()))
        self.env = {"MYGO_MAYOIUTA_DIR": str(self.root), "MYGO_TANEBI_DIR": str(self.root)}
        (self.root / "mayoiuta.local.js").write_text(make_bundle())
        (self.root / "tanebi.local.js").write_text("/* extra */")
        for name in ("迷星叫.mp3", "焚音打.mp3"):
            (self.root / name).write_bytes(b"ID3" + bytes(500))
        app = create_app(mayoiuta_dir=self.root, tanebi_dir=self.root)
        self.client = await self.enterAsyncContext(TestClient(TestServer(app, host="127.0.0.1")))
        async with self.client.get("/music/playlist.js") as response:
            source = await response.text()
        self.stage = json.JSONDecoder().raw_decode(source.split("const tracks = ")[1])[0][0]["stage"]

    def probe(self, expected, match=None):
        conn = HTTPConnection("127.0.0.1", self.client.port, timeout=3)
        try:
            return verify(conn, expected, match)
        finally:
            conn.close()

    async def test_staged_and_activated_manifest(self):
        expected = expected_tracks(self.env)
        digest = await asyncio.to_thread(self.probe, expected)
        self.assertEqual(await asyncio.to_thread(self.probe, expected, digest), digest)
        with self.assertRaisesRegex(ValueError, "playlist differs"):
            await asyncio.to_thread(self.probe, expected, "0" * 64)
        with self.assertRaisesRegex(ValueError, "concert list"):
            await asyncio.to_thread(self.probe, {"mayoiuta": expected["mayoiuta"]})

    async def test_incomplete_or_changed_package(self):
        with self.assertRaisesRegex(ValueError, "version mismatch"):
            expected_tracks({**self.env, "MYGO_LIVE_TANEBI_VERSION": "wrong"})
        (self.root / "tanebi.local.js").write_text("changed")
        with self.assertRaisesRegex(ValueError, "Wrong tanebi version"):
            await asyncio.to_thread(self.probe, expected_tracks(self.env))
        (self.root / "焚音打.mp3").unlink()
        with self.assertRaisesRegex(ValueError, "Invalid"):
            expected_tracks(self.env)

    async def test_missing_mobile_idle_and_invalid_urls(self):
        for key in ("idle", "mobile"):
            with self.assertRaises(KeyError):
                stage_parts({k: v for k, v in self.stage.items() if k != key})
        bad = deepcopy(self.stage)
        bad["idle"]["targets"][1] = bad["idle"]["targets"][0]
        with self.assertRaisesRegex(ValueError, "idle"):
            stage_parts(bad)
        for path in ("https://invalid.test/a.webp", "/admin/session", "/assets/concert/../a.webp"):
            bad = deepcopy(self.stage)
            bad["mobile"]["textures"][0] = path
            with self.assertRaisesRegex(ValueError, "URL"):
                stage_parts(bad)

    async def test_rejects_changed_audio_after_manifest_generation(self):
        # Simulate a bad origin response with HTTP 206 and the correct length.
        expected = expected_tracks(self.env)
        audio = self.root / "expected" / "迷星叫.mp3"
        audio.parent.mkdir()
        audio.write_bytes(b"BAD" + bytes(500))
        expected["mayoiuta"] = (expected["mayoiuta"][0], audio)
        with self.assertRaisesRegex(ValueError, "audio range"):
            await asyncio.to_thread(self.probe, expected)


class UpdatePolicyTests(unittest.TestCase):
    def shell(self, name, commands, **env):
        # Extract only the named function. No root checks, service controls,
        # user switching, network, installation, or release deletion can run.
        prefix = name + "() {"
        function = prefix + SCRIPT.split(prefix, 1)[1].split("\n}\n", 1)[0] + "\n}\n"
        return subprocess.run(
            ["bash", "-c", "set -eu -o pipefail\ndie() { echo \"$*\" >&2; exit 1; }\n" + function + commands],
            env={"PATH": os.environ["PATH"], "python": sys.executable, **env},
            capture_output=True, text=True, timeout=5,
        )

    def test_candidate_environment_excludes_privileged_state(self):
        result = self.shell("prepare_candidate_env",
                            'as_app=(env -i); prepare_candidate_env; "${stage_app[@]}"',
                            MYGO_MAYOIUTA_DIR="/tmp/test packs", MYGO_MAX_ROOM_PLAYERS="108",
                            MYGO_FIXED_ROOMS_FILE="private", MYGO_ADMIN_KEY="private",
                            MYGO_CHAT_DB="private", MYGO_DASHBOARD_PASSWORD="private",
                            MYGO_LIVE_DEPLOY_REQUEST_FILE="private")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(set(result.stdout.splitlines()), {"MYGO_MAYOIUTA_DIR=/tmp/test packs", "MYGO_MAX_ROOM_PLAYERS=108"})
        result = self.shell("prepare_candidate_env", 'as_app=(env -i); prepare_candidate_env; "${stage_app[@]}"')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout, "")

    def test_health_wait_has_bounded_deadline(self):
        result = self.shell("wait_for_health", """
            curl() { echo request >&2; return 1; }
            sleep() { SECONDS=$((SECONDS+1)); }
            wait_for_health 1
        """, health_seconds="3")
        self.assertEqual(result.returncode, 1)
        self.assertIn(result.stderr.count("request"), range(1, 4))

    def test_route_override_clears_inherited_or_explicit_address(self):
        with TemporaryDirectory() as folder:
            old = Path(folder) / "old"
            new = Path(folder) / "new"
            old.mkdir()
            new.mkdir()
            tag = '<meta name="mygo-direct-wss" content="{}">'
            direct = "wss://direct.invalid/realtime"
            (old / "index.html").write_text(tag.format(direct))
            for mode, initial, target in (
                ("inherit", "", direct), ("same-origin", direct, ""),
                ("same-origin", "", ""), (direct, "", direct),
            ):
                candidate = new / "index.html"
                candidate.write_text(tag.format(initial))
                result = self.shell("preserve_direct_wss", "preserve_direct_wss",
                                    previous=str(old), release=str(new), wss_route=mode)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(candidate.read_text(), tag.format(target))

    def test_room_join_during_main_recheck_defers_automatic_activation(self):
        guard = 'curl() { echo "$rooms"; }\ndefer_while_busy; echo activate'
        env = dict(previous="previous", revision="current", live_port="1", MYGO_LIVE_DEFER_ACTIVE_ROOMS="1",
                   requested_revision="", approved_revision="current", rooms='{"rooms":[{"players":1}]}')
        early = self.shell("defer_while_busy", guard, **{**env, "rooms": '{"rooms":[]}'})
        self.assertEqual(early.stdout, "activate\n")
        late = self.shell("defer_while_busy", guard, **env)
        self.assertEqual(late.returncode, 0, late.stderr)
        self.assertIn("deferring", late.stdout)
        self.assertNotIn("activate", late.stdout)
        forced = self.shell("defer_while_busy", guard, **{**env, "requested_revision": "current"})
        self.assertEqual(forced.stdout, "activate\n")
        error = self.shell("defer_while_busy", guard, **{**env, "rooms": '{"rooms":[{"players":false}]}'})
        self.assertNotEqual(error.returncode, 0)
        self.assertLess(SCRIPT.index("\ndefer_while_busy\n"), SCRIPT.index("\nprepare_candidate_env\n"))
        self.assertLess(SCRIPT.index("latest=$(github_main_revision)"), SCRIPT.rindex("\ndefer_while_busy\n"))
        self.assertLess(SCRIPT.rindex("\ndefer_while_busy\n"), SCRIPT.index("\nrollback=1\n"))
