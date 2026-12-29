import asyncio
import json
import sqlite3
import unittest
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import AsyncMock, patch

from aiohttp.test_utils import TestClient, TestServer

from server.admin import FixedRooms
from server.app import create_app
from server.chat_store import ChatStore
from server.local_shows import optional_show
from server.media import now_ms


ROOM = "realtime:live_room_media01"
SONG_FILE = "迷星叫.mp3"
SONG = {"file": SONG_FILE, "position": 12.5, "playing": True, "loop": False}
VOD = {"type": "vod", "bv": "BV1Q541167Qg", "p": 2, "sec": 20, "dm": False}
LIVE = {"type": "live", "room_id": "22603245"}
DOUYU = {"type": "live", "room_id": "288016", "provider": "douyu"}
YOUTUBE_LIVE = {"type": "live", "room_id": "jfKfPfyJRdk", "provider": "youtube"}
YOUTUBE_VOD = {"type": "vod", "id": "dQw4w9WgXcQ", "provider": "youtube", "sec": 42}
FIXED_KEY = "test-fixed-room-live-admin-key-7bf284fc"
FIXED_ROOM = {"code": "media01", "name": "固定舞台"}


def write_show(directory, performance, audio, extra=None):
    package = directory / performance
    assets = {
        audio: b"ID3-local", "show.js": b"export {}",
        "data/show.json": b'{"end":60.5}', "data/camera.bin": b"camera",
        "data/meteor/catalog.json": b"{}", "data/meteor/lighting.json": b"{}",
        "export/video/led.mp4": b"012345",
    }
    for name, content in assets.items():
        path = package / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
    files = {name: sha256(content).hexdigest() for name, content in assets.items()}
    files.update(extra or {})
    raw = json.dumps(files, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    version = sha256(raw.encode()).hexdigest()[:16]
    (package / "manifest.json").write_text(json.dumps({
        "id": performance, "version": version, "duration": 60.5, "files": files,
    }))
    return version


class RoomMediaTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        await self.start_server()

    async def start_server(self, **options):
        if "mayoiuta_dir" not in options:
            # A room needs one published song, even in a clean checkout without audio.
            concert = Path(self.enterContext(TemporaryDirectory()))
            (concert / "mayoiuta.local.js").write_bytes(b"/* stage */")
            (concert / SONG_FILE).write_bytes(b"ID3-0123456789")
            options["mayoiuta_dir"] = concert
        self.client = TestClient(TestServer(create_app(**options)))
        self.addAsyncCleanup(self.client.close)
        await self.client.start_server()
        self.origin = str(self.client.make_url("/").origin())

    async def send(self, socket, event, payload, ref=None, topic=ROOM):
        await socket.send_json({"topic": topic, "event": event, "payload": payload, "ref": ref})

    async def read(self, socket, event):
        async with asyncio.timeout(3):
            while True:
                message = await socket.receive_json()
                if message["event"] == event:
                    return message["payload"]

    async def join(self, pid, *, modern=True, douyu=False, youtube=False, clock=False, topic=ROOM, headers=None, name=None):
        socket = await self.client.ws_connect("/realtime", headers=headers or {"Origin": self.origin})
        capabilities = ["room_media"] if modern else []
        if clock:
            capabilities.append("room_clock")
        if douyu:
            capabilities.append("douyu_live")
        if youtube:
            capabilities.append("youtube_media")
        await self.send(socket, "phx_join", {
            "config": {"presence": {"key": pid}},
            "capabilities": capabilities,
        }, "join", topic)
        reply = await self.read(socket, "phx_reply")
        self.assertEqual(reply["status"], "ok")
        self.assertEqual("room_media" in reply["response"].get("capabilities", []), modern)
        self.assertEqual("douyu_live" in reply["response"].get("capabilities", []), douyu)
        self.assertEqual("youtube_media" in reply["response"].get("capabilities", []), youtube)
        await self.send(socket, "presence", {"event": "track", "payload": {"n": pid if name is None else name}}, topic=topic)
        await self.read(socket, "presence_state")
        return socket

    async def set_media(self, socket, kind, media, error=None, *, topic=ROOM):
        await self.send(socket, "room_media", {"kind": kind, "media": media}, "media", topic)
        reply = await self.read(socket, "phx_reply")
        if error is None:
            self.assertEqual(reply, {"status": "ok", "response": {}})
        else:
            self.assertEqual(reply, {"status": "error", "response": {"reason": error}})

    async def act(self, socket, data):
        await self.send(socket, "broadcast", {"event": "act", "payload": data}, "old")

    async def heartbeat(self, socket, payload, *, clock=False):
        # Read the next frame directly so an unexpected snapshot cannot go unnoticed.
        await self.send(socket, "heartbeat", payload, "ping", topic="phoenix")
        reply = await socket.receive_json(timeout=3)
        self.assertEqual((reply["topic"], reply["event"], reply["ref"]), ("phoenix", "phx_reply", "ping"))
        if clock:
            timestamps = reply["payload"]["response"].pop("clock")
            self.assertGreaterEqual(timestamps["sent"], timestamps["received"])
        self.assertEqual(reply["payload"], {"status": "ok", "response": {}})

    async def prepare_fixed_room(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.fixed_path = Path(directory.name) / "rooms.json"
        FixedRooms(self.fixed_path).add(FIXED_ROOM["code"], FIXED_ROOM["name"])
        await self.restart_fixed_server()

    async def restart_fixed_server(self):
        await self.client.close()
        await self.start_server(admin_key=FIXED_KEY, fixed_rooms_path=self.fixed_path)

    async def login_fixed_admin(self):
        headers = {"Origin": self.origin}
        async with self.client.post("/admin/session", json={"key": FIXED_KEY}, headers=headers) as response:
            self.assertEqual(response.status, 200)
            cookie, = response.cookies.values()
            return {**headers, "Cookie": f"{cookie.key}={cookie.value}"}

    async def fixed_video(self):
        async with self.client.get("/rooms/media01/video") as response:
            self.assertEqual(response.status, 200)
            return (await response.json())["video"]

    async def test_preflight_reads_only_current_video_and_server_time(self):
        async with self.client.get("/rooms/media01/video") as response:
            self.assertEqual(response.status, 404)
        host = await self.join("host")
        async with self.client.get("/rooms/media01/video") as response:
            self.assertEqual(response.status, 200)
            self.assertIsNone((await response.json())["video"])
        await self.set_media(host, "song", SONG)
        await self.set_media(host, "video", VOD)

        before = now_ms()
        async with self.client.get("/rooms/MEDIA01/video") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers.get("Cache-Control"), "no-store")
            state = await response.json()
        guest = await self.join("guest")
        snapshot = await self.read(guest, "room_media_state")
        self.assertGreaterEqual(state["now"], before)
        self.assertLessEqual(state["now"], snapshot["now"])
        self.assertEqual(state, {"video": snapshot["video"], "now": state["now"]})

    async def test_concert_installation_and_late_join(self):
        with TemporaryDirectory() as tmp:
            path = Path(tmp)
            (path / "mayoiuta.local.js").write_bytes(b"/* stage */")
            (path / "迷星叫.mp3").write_bytes(b"ID3-0123456789")
            (path / "unlisted.mp3").write_bytes(b"private")
            await self.start_server(mayoiuta_dir=path)
            async with self.client.get("/music/playlist.js?v=concert-1") as response:
                manifest = await response.text()
                self.assertEqual(response.headers["Cache-Control"], "no-store")
                self.assertIn('"performance": "mayoiuta"', manifest)
                self.assertIn(SONG_FILE, manifest)
                for old in ("往欄印.mp3", "証命讃歌.mp3"):
                    self.assertNotIn(old, manifest)
                version = manifest.split('"version": "')[1].split('"')[0]
            async with self.client.get("/assets/mayoiuta.local.js?v=" + version) as response:
                self.assertEqual(await response.read(), b"/* stage */")
                self.assertIn("immutable", response.headers["Cache-Control"])
            async with self.client.get("/music/迷星叫.mp3", headers={"Range": "bytes=4-6"}) as response:
                self.assertEqual(response.status, 206)
                self.assertEqual(response.headers["Content-Range"], "bytes 4-6/14")
                self.assertEqual(await response.read(), b"012")
            async with self.client.get("/music/unlisted.mp3") as response:
                self.assertEqual(response.status, 404)
            host = await self.join("host")
            await self.read(host, "room_media_state")
            for old in ("往欄印.mp3", "証命讃歌.mp3"):
                async with self.client.get("/music/" + old) as response:
                    self.assertEqual(response.status, 404)
                await self.set_media(host, "song", {**SONG, "file": old}, "invalid_media")
            await self.set_media(host, "song", SONG)
            guest = await self.join("guest")
            self.assertEqual((await self.read(guest, "room_media_state"))["song"]["file"], "迷星叫.mp3")

    async def test_two_concerts_share_the_playlist_and_room(self):
        extra = Path(self.enterContext(TemporaryDirectory()))
        (extra / "tanebi.local.js").write_bytes(b"/* second track */")
        (extra / "焚音打.mp3").write_bytes(b"ID3-abcdefghij")
        (extra / "unlisted.mp3").write_bytes(b"private")
        await self.start_server(tanebi_dir=extra)
        async with self.client.get("/music/playlist.js") as response:
            manifest = await response.text()
            self.assertNotIn(str(extra), manifest)
            tracks = json.loads(manifest.split("const tracks = ")[1].split(";")[0])
            self.assertEqual([track["file"] for track in tracks], [SONG_FILE, "焚音打.mp3"])
            first, second = tracks
            self.assertEqual(second["performance"], "tanebi")
            self.assertEqual(second["bpm"], 190)
            self.assertNotEqual(first["version"], second["version"])
        async with self.client.get("/assets/tanebi.local.js?v=" + second["version"]) as response:
            self.assertEqual(await response.read(), b"/* second track */")
            self.assertIn("immutable", response.headers["Cache-Control"])
        async with self.client.get("/assets/tanebi.local.js?v=" + first["version"]) as response:
            self.assertEqual(response.headers["Cache-Control"], "no-cache")
        async with self.client.get("/music/焚音打.mp3", headers={"Range": "bytes=4-6"}) as response:
            self.assertEqual(response.status, 206)
            self.assertEqual(response.headers["Content-Range"], "bytes 4-6/14")
            self.assertEqual(await response.read(), b"abc")
        async with self.client.get("/music/unlisted.mp3") as response:
            self.assertEqual(response.status, 404)
        host = await self.join("host")
        await self.set_media(host, "song", {**SONG, "file": "unlisted.mp3"}, "invalid_media")
        await self.set_media(host, "song", {**SONG, "file": "焚音打.mp3", "position": 302.75})
        guest = await self.join("guest")
        song = (await self.read(guest, "room_media_state"))["song"]
        self.assertEqual((song["file"], song["position"]), ("焚音打.mp3", 302.75))
        await self.set_media(host, "song", SONG)
        self.assertEqual((await self.read(guest, "room_media_state"))["song"]["file"], SONG_FILE)

    async def test_local_shows_share_playlist_and_room_and_only_serve_listed_assets(self):
        directory = Path(self.enterContext(TemporaryDirectory()))
        first = write_show(directory, "mayoiuta", SONG_FILE)
        second = write_show(directory, "firebird", "FIRE BIRD.mp3")
        package = directory / "firebird"
        (package / "data/private.json").write_bytes(b"private")
        (package / "show.js.gz").write_bytes(b"also private")
        await self.start_server(shows_dir=str(directory))
        async with self.client.get("/music/playlist.js") as response:
            source = await response.text()
            self.assertNotIn(str(directory), source)
            mayoiuta, firebird = json.loads(source.split("const tracks = ")[1].split(";")[0])
        self.assertTrue(mayoiuta["requireMobileStage"])
        self.assertEqual(firebird["performance"], "firebird")
        self.assertEqual(firebird["bpm"], 75)
        self.assertEqual(firebird["version"], second)
        for track, version in [(mayoiuta, first), (firebird, second)]:
            base = f"/shows/{track['performance']}/{version}/"
            self.assertEqual(track["show"], {"base": base, "version": version, "duration": 60.5})
            async with self.client.get("/music/" + track["file"], headers={"Range": "bytes=4-"}) as response:
                self.assertEqual(response.status, 206)
                self.assertEqual(await response.read(), b"local")
            async with self.client.get(base + "export/video/led.mp4", headers={"Range": "bytes=1-2"}) as response:
                self.assertEqual(response.status, 206)
                self.assertEqual(response.headers["Content-Range"], "bytes 1-2/6")
                self.assertEqual(await response.read(), b"12")
        async with self.client.get("/assets/mayoiuta.local.js?v=" + mayoiuta["version"]) as response:
            self.assertEqual(await response.read(), b"/* stage */")
            self.assertIn("immutable", response.headers["Cache-Control"])
        base = firebird["show"]["base"]
        async with self.client.get(base + "show.js", headers={"Accept-Encoding": "gzip"}) as response:
            self.assertEqual(await response.read(), b"export {}")
            self.assertIn("immutable", response.headers["Cache-Control"])
        (package / "data/camera.bin").unlink()
        (package / "data/camera.bin").symlink_to(package / "data/private.json")
        for name in ("manifest.json", "FIRE BIRD.mp3", "data/private.json", "data/camera.bin", "show.js.gz"):
            async with self.client.get(base + name) as response:
                self.assertEqual(response.status, 404)
        host = await self.join("host")
        await self.set_media(host, "song", {**SONG, "file": "FIRE BIRD.mp3"})
        guest = await self.join("guest")
        self.assertEqual((await self.read(guest, "room_media_state"))["song"]["file"], "FIRE BIRD.mp3")

    async def test_invalid_local_shows_keep_original_playlist_and_audio(self):
        directory = Path(self.enterContext(TemporaryDirectory()))
        write_show(directory, "mayoiuta", SONG_FILE)
        (directory / "mayoiuta/show.js").write_bytes(b"tampered")
        version = write_show(directory, "firebird", "FIRE BIRD.mp3")
        package = directory / "firebird"
        (package / "data").rename(directory / "private")
        (package / "data").symlink_to(directory / "private")
        with self.assertLogs("server.local_shows", level="WARNING"):
            await self.start_server(shows_dir=directory)
        async with self.client.get("/music/playlist.js") as response:
            source = await response.text()
            self.assertNotIn('"show":', source)
            self.assertNotIn("firebird", source)
        async with self.client.get("/music/" + SONG_FILE) as response:
            self.assertEqual(await response.read(), b"ID3-0123456789")
        for path in ("/music/FIRE BIRD.mp3", f"/shows/firebird/{version}/show.js"):
            async with self.client.get(path) as response:
                self.assertEqual(response.status, 404)
        host = await self.join("host")
        await self.set_media(host, "song", {**SONG, "file": "FIRE BIRD.mp3"}, "invalid_media")

    def test_local_show_rejects_manifest_path_traversal(self):
        directory = Path(self.enterContext(TemporaryDirectory()))
        (directory / "secret.bin").write_bytes(b"private")
        write_show(directory, "mayoiuta", SONG_FILE, {"data/../../secret.bin": sha256(b"private").hexdigest()})
        with self.assertLogs("server.local_shows", level="WARNING"):
            self.assertIsNone(optional_show(directory, "mayoiuta", "迷星叫"))

    async def test_incomplete_optional_concert_keeps_original(self):
        extra = Path(self.enterContext(TemporaryDirectory()))
        (extra / "tanebi.local.js").write_bytes(b"/* second track */")
        (extra / "焚音打.mp3").write_bytes(b"")
        with self.assertLogs("server.mayoiuta", level="WARNING"):
            await self.start_server(tanebi_dir=extra)
        async with self.client.get("/music/playlist.js") as response:
            manifest = await response.text()
            self.assertIn(SONG_FILE, manifest)
            self.assertNotIn("焚音打", manifest)
        for route in ["/assets/tanebi.local.js", "/music/焚音打.mp3"]:
            async with self.client.get(route) as response:
                self.assertEqual(response.status, 404)
        host = await self.join("host")
        await self.set_media(host, "song", {**SONG, "file": "焚音打.mp3"}, "invalid_media")
        await self.set_media(host, "song", SONG)

    async def test_no_model_package_keeps_static_playlist(self):
        extra = Path(self.enterContext(TemporaryDirectory()))
        (extra / "tanebi.local.js").write_bytes(b"/* second track */")
        (extra / "焚音打.mp3").write_bytes(b"ID3-abcdefghij")
        await self.start_server(mayoiuta_dir=None, tanebi_dir=extra)
        async with self.client.get("/music/playlist.js") as response:
            self.assertEqual(response.status, 200)
            self.assertNotIn("tanebi", await response.text())
        async with self.client.get("/assets/tanebi.local.js") as response:
            self.assertEqual(response.status, 404)

    async def test_partial_concert_is_rejected(self):
        with TemporaryDirectory() as tmp:
            path = Path(tmp)
            (path / "mayoiuta.local.js").write_bytes(b"/* stage */")
            with self.assertRaisesRegex(ValueError, "迷星叫"):
                create_app(mayoiuta_dir=path)
            (path / "迷星叫.mp3").symlink_to(path / "mayoiuta.local.js")
            with self.assertRaisesRegex(ValueError, "迷星叫"):
                create_app(mayoiuta_dir=path)

    async def test_room_timeline_persists_for_late_join_reconnect_and_new_host(self):
        host = await self.join("host")
        state = await self.read(host, "room_media_state")
        self.assertEqual(state["host_id"], "host")
        self.assertIsNone(state["song"])
        self.assertIsNone(state["video"])

        guest = await self.join("guest")
        self.assertEqual((await self.read(guest, "room_media_state"))["host_id"], "host")
        await self.set_media(guest, "song", SONG, "host_only")
        await self.set_media(guest, "video", LIVE, "host_only")

        before = now_ms()
        await self.set_media(host, "song", {**SONG, "delay": 3500, "at": 0})
        state = await self.read(guest, "room_media_state")
        self.assertEqual(state["revision"], 1)
        song = state["song"]
        self.assertEqual(song, {**SONG, "at": song["at"]})
        self.assertGreaterEqual(song["at"], before + 3500)
        self.assertLessEqual(song["at"], state["now"] + 3500)

        await self.set_media(host, "video", LIVE)
        state = await self.read(guest, "room_media_state")
        self.assertEqual(state["revision"], 2)
        self.assertEqual(state["video"], {**LIVE, "at": state["video"]["at"]})
        await guest.close()
        guest = await self.join("guest")
        rejoined = await self.read(guest, "room_media_state")
        self.assertEqual(rejoined["song"], song)
        self.assertEqual(rejoined["video"], state["video"])

        await host.close()
        promoted = await self.read(guest, "room_media_state")
        self.assertEqual(promoted["host_id"], "guest")
        self.assertEqual(promoted["song"], song)
        self.assertEqual(promoted["video"], state["video"])
        late = await self.join("late")
        self.assertEqual((await self.read(late, "room_media_state"))["video"], state["video"])
        await self.set_media(guest, "song", {**SONG, "position": 25, "playing": False})
        paused = await self.read(late, "room_media_state")
        self.assertEqual(paused["song"]["position"], 25)
        self.assertFalse(paused["song"]["playing"])
        await self.set_media(guest, "video", None)
        self.assertIsNone((await self.read(late, "room_media_state"))["video"])

        outside = await self.join("outside", topic="realtime:live_room_outside")
        isolated = await self.read(outside, "room_media_state")
        self.assertEqual(isolated["host_id"], "outside")
        self.assertEqual(isolated["revision"], 0)
        self.assertIsNone(isolated["song"])

    async def test_heartbeat_replays_missed_video_stop_only_to_stale_guest(self):
        host = await self.join("host")
        guest = await self.join("guest", clock=True)
        await self.read(guest, "room_media_state")
        for media in (VOD, LIVE):
            with self.subTest(mode=media["type"]):
                await self.set_media(host, "video", media)
                playing = await self.read(guest, "room_media_state")
                await self.set_media(host, "video", None)
                # Discard the stop frame as if the guest had missed it.
                stopped = await self.read(guest, "room_media_state")
                await self.heartbeat(guest, {"media_revision": playing["revision"]}, clock=True)
                replay = await guest.receive_json(timeout=3)
                self.assertEqual((replay["topic"], replay["event"]), (ROOM, "room_media_state"))
                snapshot = replay["payload"]
                self.assertIsNone(snapshot["video"])
                self.assertFalse(snapshot["can_control"])
                self.assertEqual(snapshot, {**stopped, "now": snapshot["now"]})
                await self.heartbeat(guest, {"media_revision": snapshot["revision"]}, clock=True)
                await self.heartbeat(guest, {}, clock=True)
                await self.heartbeat(host, {})

    async def test_heartbeat_ignores_invalid_revisions_and_legacy_peers(self):
        host = await self.join("host")
        legacy = await self.join("legacy", modern=False)
        await self.set_media(host, "video", LIVE)
        await self.set_media(host, "video", None)
        for revision in (None, False, True, -1, 0.0, "1", [], {}, 2, 3):
            await self.heartbeat(host, {"media_revision": revision})
        await self.heartbeat(host, {})
        await self.heartbeat(legacy, {"media_revision": 0})
        await self.heartbeat(legacy, {})

    async def test_room_rejects_unrecognized_files_external_urls_and_invalid_timestamps(self):
        host = await self.join("host", douyu=True, youtube=True)
        for kind, media in (
            ("song", {**SONG, "file": f"../{SONG_FILE}"}),
            ("song", {**SONG, "file": "unknown.mp3"}),
            ("song", {**SONG, "position": -1}),
            ("song", {**SONG, "playing": 1}),
            ("video", {**LIVE, "room_id": "https://example.org/video"}),
            ("video", {**DOUYU, "room_id": "https://www.douyu.com/288016"}),
            ("video", {**DOUYU, "room_id": "0288016"}),
            ("video", {**DOUYU, "room_id": 288016}),
            ("video", {**DOUYU, "provider": "example.org"}),
            ("video", {**DOUYU, "provider": None}),
            ("video", {**YOUTUBE_LIVE, "room_id": "https://www.youtube.com/live/jfKfPfyJRdk"}),
            ("video", {**YOUTUBE_LIVE, "room_id": "short"}),
            ("video", {**YOUTUBE_VOD, "id": "https://youtu.be/dQw4w9WgXcQ"}),
            ("video", {**YOUTUBE_VOD, "id": "bad<script>"}),
            ("video", {**YOUTUBE_VOD, "sec": -5}),
            ("video", {**VOD, "bv": "BV<script>"}),
            ("video", {**VOD, "p": 0}),
            ("video", {**VOD, "delay": 60_000}),
            ("other", None),
        ):
            with self.subTest(kind=kind, media=media):
                await self.set_media(host, kind, media, "invalid_media")
        guest = await self.join("guest")
        state = await self.read(guest, "room_media_state")
        self.assertEqual(state["revision"], 0)
        self.assertIsNone(state["song"])
        self.assertIsNone(state["video"])

    async def test_douyu_syncs_with_current_and_late_guests(self):
        host = await self.join("host", douyu=True)
        guest = await self.join("guest", douyu=True)
        await self.read(guest, "room_media_state")
        old_guest = await self.join("old_guest")
        await self.read(old_guest, "room_media_state")

        await self.set_media(guest, "video", DOUYU, "host_only")
        await self.set_media(host, "video", {**DOUYU, "url": "https://example.org/ignored"})
        shared = await self.read(guest, "room_media_state")
        self.assertEqual(shared["revision"], 1)
        self.assertEqual(shared["video"], {**DOUYU, "at": shared["video"]["at"]})
        old_state = await self.read(old_guest, "room_media_state")
        self.assertIsNone(old_state["video"])
        self.assertEqual(old_state["revision"], shared["revision"])
        async with self.client.get("/rooms/media01/video") as response:
            self.assertEqual((await response.json())["video"], shared["video"])

        late = await self.join("late", douyu=True)
        self.assertEqual((await self.read(late, "room_media_state"))["video"], shared["video"])
        old_late = await self.join("old_late")
        self.assertIsNone((await self.read(old_late, "room_media_state"))["video"])

        await self.set_media(host, "video", {**LIVE, "provider": "bilibili"})
        for viewer in (guest, old_guest, late, old_late):
            state = await self.read(viewer, "room_media_state")
            self.assertEqual(state["video"], {**LIVE, "at": state["video"]["at"]})

    async def test_douyu_requires_clients_to_declare_decoding_support(self):
        host = await self.join("old_host")
        await self.set_media(host, "video", DOUYU, "invalid_media")
        await self.set_media(host, "video", YOUTUBE_LIVE, "invalid_media")
        await self.set_media(host, "video", YOUTUBE_VOD, "invalid_media")
        late = await self.join("late", douyu=True, youtube=True)
        state = await self.read(late, "room_media_state")
        self.assertIsNone(state["video"])
        self.assertEqual(state["revision"], 0)

    async def test_youtube_live_and_vod_sync_and_hide_from_older_clients(self):
        host = await self.join("host", youtube=True)
        guest = await self.join("guest", youtube=True)
        await self.read(guest, "room_media_state")
        old_guest = await self.join("old_guest", douyu=True)
        await self.read(old_guest, "room_media_state")

        await self.set_media(host, "video", YOUTUBE_VOD)
        vod_state = await self.read(guest, "room_media_state")
        self.assertEqual(vod_state["video"], {**YOUTUBE_VOD, "at": vod_state["video"]["at"]})
        self.assertIsNone((await self.read(old_guest, "room_media_state"))["video"])
        async with self.client.get(f"/bilibili/vod/{VOD['bv']}/{VOD['p']}/source?room=media01") as response:
            self.assertEqual(response.status, 404)

        await self.set_media(host, "video", YOUTUBE_LIVE)
        live_state = await self.read(guest, "room_media_state")
        self.assertEqual(live_state["video"], {**YOUTUBE_LIVE, "at": live_state["video"]["at"]})
        self.assertIsNone((await self.read(old_guest, "room_media_state"))["video"])

    async def test_legacy_host_video_is_bridged_and_guest_presence_cannot_change_it(self):
        old_host = await self.join("host", modern=False)
        guest = await self.join("guest")
        self.assertIsNone((await self.read(guest, "room_media_state"))["video"])
        old_guest = await self.join("legacy", modern=False)
        await self.read(guest, "presence_state")
        await self.send(old_guest, "presence", {"event": "track", "payload": {
            "n": "renamed", "rv": {"bv": "BV1Q541167Qg", "p": 1, "at": 9999999999999},
        }})
        self.assertNotIn("rv", (await self.read(guest, "presence_state"))["legacy"]["metas"][0])
        for action in ("vs", "vcd"):
            await self.act(old_guest, {"k": action, "bv": VOD["bv"]})
            self.assertEqual((await self.read(old_guest, "phx_reply"))["response"]["reason"], "host_only")

        await self.act(old_host, {"k": "vs", "bv": VOD["bv"], "p": 2, "sec": 20, "dm": 0})
        state = await self.read(guest, "room_media_state")
        self.assertEqual(state["video"], {**VOD, "at": state["video"]["at"]})
        legacy_action = (await self.read(old_guest, "broadcast"))["payload"]
        self.assertEqual(legacy_action["f"], "host")
        self.assertEqual(legacy_action["bv"], VOD["bv"])
        await old_host.close()
        self.assertEqual((await self.read(guest, "room_media_state"))["host_id"], "guest")
        await self.set_media(guest, "video", {**VOD, "p": 3})
        self.assertEqual((await self.read(old_guest, "broadcast"))["payload"]["p"], 3)

    async def test_fixed_bilibili_and_douyu_restore_without_the_admin(self):
        await self.prepare_fixed_room()
        for media in (LIVE, DOUYU, YOUTUBE_LIVE):
            with self.subTest(media=media):
                viewer = await self.join("viewer", douyu=True, youtube=True)
                await self.read(viewer, "room_media_state")
                await self.set_media(viewer, "video", media, "host_only")
                host = await self.join(
                    "host", douyu=True, youtube=True, headers=await self.login_fixed_admin(), name=" 舞台\n主  ",
                )
                await self.set_media(host, "song", SONG)
                await self.set_media(host, "video", {**media, "actor": "spoofed", "url": "https://ignored.invalid/"})
                await self.restart_fixed_server()

                expected = {**media, "at": 0}
                self.assertEqual(await self.fixed_video(), expected)
                late = await self.join("late", douyu=True, youtube=True)
                restored = await self.read(late, "room_media_state")
                self.assertEqual(restored["video"], expected)
                self.assertIsNone(restored["song"])
                self.assertIsNone(restored["host_id"])
                old_viewer = await self.join("old_viewer")
                self.assertEqual(
                    (await self.read(old_viewer, "room_media_state"))["video"],
                    None if media in (DOUYU, YOUTUBE_LIVE) else expected,
                )
                await late.close()
                await old_viewer.close()

        await self.client.close()
        store = ChatStore(self.fixed_path.with_name("room-chat.sqlite3"), {FIXED_ROOM["code"]})
        self.addAsyncCleanup(store.close)
        events = (await store.live_source_history())["events"]
        self.assertEqual([event["provider"] for event in events], ["youtube", "douyu", "bilibili"])
        self.assertTrue(all(event["actor"] == "舞台主" for event in events))

    async def test_fixed_live_stop_and_legacy_vod_clear_the_restorable_source(self):
        await self.prepare_fixed_room()
        for replacement in (None, VOD):
            with self.subTest(replacement=replacement):
                headers = await self.login_fixed_admin()
                host = await self.join("host", headers=headers)
                await self.set_media(host, "video", LIVE)
                if replacement is None:
                    await self.set_media(host, "video", None)
                    self.assertIsNone(await self.fixed_video())
                else:
                    guest = await self.join("guest")
                    self.assertEqual((await self.read(guest, "room_media_state"))["video"]["type"], "live")
                    await self.act(host, {"k": "vs", "bv": VOD["bv"], "p": VOD["p"], "sec": VOD["sec"], "dm": 0})
                    result = (await self.read(guest, "room_media_state"))["video"]
                    self.assertEqual(result, {**replacement, "at": result["at"]})
                await self.restart_fixed_server()
                self.assertIsNone(await self.fixed_video())

    async def test_temporary_live_and_rejected_fixed_changes_do_not_write_a_source(self):
        await self.prepare_fixed_room()
        fixed_viewer = await self.join("viewer")
        await self.set_media(fixed_viewer, "video", LIVE, "host_only")
        temporary = "realtime:live_room_temp01"
        host = await self.join("host", topic=temporary)
        await self.set_media(host, "video", LIVE, topic=temporary)
        await self.client.close()
        store = ChatStore(self.fixed_path.with_name("room-chat.sqlite3"), {FIXED_ROOM["code"]})
        self.addAsyncCleanup(store.close)
        self.assertEqual(await store.live_source_history(), {"events": [], "before": None})
        self.assertEqual(store.fixed_live_sources, {})

    async def test_save_failure_preserves_media_and_close_failure_reserves_the_generation(self):
        await self.prepare_fixed_room()
        headers = await self.login_fixed_admin()
        host = await self.join("host", douyu=True, headers=headers)
        await self.set_media(host, "video", LIVE)
        saved = await self.fixed_video()
        error = sqlite3.OperationalError("injected write error")
        with patch.object(ChatStore, "set_live_source", new=AsyncMock(side_effect=error)):
            await self.set_media(host, "video", DOUYU, "live_source_storage_unavailable")
            await self.set_media(host, "video", None, "live_source_storage_unavailable")
        self.assertEqual(await self.fixed_video(), saved)

        path = f"/admin/rooms/{FIXED_ROOM['code']}"
        with patch.object(ChatStore, "archive", new=AsyncMock(side_effect=error)):
            async with self.client.delete(path, headers=headers) as response:
                self.assertEqual(response.status, 503)
        self.assertEqual(await self.fixed_video(), saved)
        async with self.client.post("/admin/rooms", json=FIXED_ROOM, headers=headers) as response:
            self.assertEqual(response.status, 409)
        await host.close()
        async with self.client.delete(path, headers=headers) as response:
            self.assertEqual(response.status, 204)
        async with self.client.post("/admin/rooms", json=FIXED_ROOM, headers=headers) as response:
            self.assertEqual(response.status, 201)
        await self.restart_fixed_server()
        self.assertIsNone(await self.fixed_video())

    async def test_closing_fixed_room_waits_for_an_inflight_video_save(self):
        await self.prepare_fixed_room()
        headers = await self.login_fixed_admin()
        host = await self.join("host", headers=headers)
        save_started = asyncio.Event()
        allow_save = asyncio.Event()
        save_finished = asyncio.Event()
        original_save = ChatStore.set_live_source
        original_archive = ChatStore.archive

        async def delayed_save(store, *args):
            save_started.set()
            await allow_save.wait()
            await original_save(store, *args)
            save_finished.set()

        async def ordered_archive(store, room_key):
            self.assertTrue(save_finished.is_set())
            await original_archive(store, room_key)

        path = f"/admin/rooms/{FIXED_ROOM['code']}"
        with patch.object(ChatStore, "set_live_source", delayed_save), patch.object(ChatStore, "archive", ordered_archive):
            async with asyncio.timeout(3):
                await self.send(host, "room_media", {"kind": "video", "media": LIVE}, "write")
                await save_started.wait()
                close = asyncio.ensure_future(self.client.delete(path, headers=headers))
                try:
                    while True:
                        async with self.client.get("/rooms/media01/video") as response:
                            if response.status == 404:
                                break
                    self.assertFalse(close.done())
                    async with self.client.post("/admin/rooms", json=FIXED_ROOM, headers=headers) as response:
                        self.assertEqual(response.status, 409)
                finally:
                    allow_save.set()
                async with await close as response:
                    self.assertEqual(response.status, 204)
        async with self.client.post("/admin/rooms", json=FIXED_ROOM, headers=headers) as response:
            self.assertEqual(response.status, 201)
        await self.restart_fixed_server()
        self.assertIsNone(await self.fixed_video())

    async def test_disconnected_host_does_not_cancel_an_accepted_live_save(self):
        await self.prepare_fixed_room()
        viewer = await self.join("viewer")
        await self.read(viewer, "room_media_state")
        host = await self.join("host", headers=await self.login_fixed_admin())
        self.assertEqual((await self.read(viewer, "room_media_state"))["host_id"], "host")
        save_started = asyncio.Event()
        allow_save = asyncio.Event()
        original_save = ChatStore.set_live_source

        async def delayed_save(store, *args):
            save_started.set()
            await allow_save.wait()
            await original_save(store, *args)

        with patch.object(ChatStore, "set_live_source", delayed_save):
            async with asyncio.timeout(3):
                await self.send(host, "room_media", {"kind": "video", "media": LIVE}, "write")
                await save_started.wait()
                try:
                    host._response.connection.transport.abort()
                    self.assertIsNone((await self.read(viewer, "room_media_state"))["host_id"])
                finally:
                    allow_save.set()
                state = await self.read(viewer, "room_media_state")
                self.assertEqual(state["video"], {**LIVE, "at": state["video"]["at"]})
        await self.restart_fixed_server()
        self.assertEqual(await self.fixed_video(), {**LIVE, "at": 0})
