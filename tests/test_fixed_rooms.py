import asyncio
import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from aiohttp import DummyCookieJar, WSMsgType
from aiohttp.test_utils import TestClient, TestServer

from server.app import create_app
from server.chat_store import ChatStore


ADMIN_KEY = "test-fixed-room-only-secret-a2dfeaca9c2178edf776b4fe"
FIXED = {"code": "onstage", "name": "夜场排练"}
TOPIC = f"realtime:live_room_{FIXED['code']}"
ORDINARY_CODE = "ordinary"
ORDINARY_TOPIC = f"realtime:live_room_{ORDINARY_CODE}"
VIDEO = {"type": "live", "room_id": "22603245"}
DOUYU = {"type": "live", "room_id": "288016", "provider": "douyu"}
VOD = {"type": "vod", "bv": "BV1Q541167Qg", "p": 2, "sec": 20, "dm": False}
SONG = {"file": "迷星叫.mp3", "position": 0, "playing": True, "loop": False}
OK = {"status": "ok", "response": {}}
HOST_ONLY = {"status": "error", "response": {"reason": "host_only"}}
INVALID_MODERATION = {"status": "error", "response": {"reason": "invalid_moderation"}}


class FixedRoomTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.topic = TOPIC
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.storage = Path(directory.name) / "rooms.json"
        # Give the isolated server one shared song without needing the real concert.
        self.concert = Path(directory.name) / "concert"
        self.concert.mkdir()
        (self.concert / "mayoiuta.local.js").write_bytes(b"/* stage */")
        (self.concert / SONG["file"]).write_bytes(b"ID3-test")
        await self.start_server()

    async def start_server(self):
        app = create_app(admin_key=ADMIN_KEY, fixed_rooms_path=self.storage, mayoiuta_dir=self.concert)
        self.client = TestClient(TestServer(app), cookie_jar=DummyCookieJar())
        self.addAsyncCleanup(self.client.close)
        await self.client.start_server()
        self.origin = str(self.client.make_url("/").origin())

    def headers(self, cookie=""):
        headers = {"Origin": self.origin}
        if cookie:
            headers["Cookie"] = cookie
        return headers

    async def session(self, cookie=""):
        async with self.client.get("/admin/session", headers=self.headers(cookie)) as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            return await response.json()

    async def login(self):
        async with self.client.post("/admin/session", json={"key": ADMIN_KEY}, headers=self.headers()) as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(await response.json(), {"enabled": True, "authenticated": True})
            cookie, = response.cookies.values()
            self.assertTrue(cookie["httponly"])
            self.assertEqual(cookie["samesite"].lower(), "strict")
            self.assertFalse(cookie["domain"])
            self.assertNotEqual(cookie.value, ADMIN_KEY)
            return f"{cookie.key}={cookie.value}"

    async def create_room(self, cookie):
        async with self.client.post("/admin/rooms", json=FIXED, headers=self.headers(cookie)) as response:
            self.assertEqual(response.status, 201)

    async def directory(self):
        async with self.client.get("/rooms") as response:
            self.assertEqual(response.status, 200)
            return (await response.json())["rooms"]

    async def visible_room(self, players):
        expected = [{**FIXED, "persistent": True, "players": players, "max_players": 20}]
        async with asyncio.timeout(3):
            while await self.directory() != expected:
                await asyncio.sleep(0.015)

    async def send(self, ws, event, payload, ref=None):
        await ws.send_json({"topic": self.topic, "event": event, "payload": payload, "ref": ref})

    async def event(self, ws, event):
        return (await self.events(ws, event))[event]

    async def events(self, ws, *events):
        pending = set(events)
        received = {}
        async with asyncio.timeout(3):
            while pending:
                message = await ws.receive_json()
                event = message["event"]
                if event in pending:
                    self.assertEqual(message["topic"], self.topic)
                    received[event] = message["payload"]
                    pending.remove(event)
        return received

    async def join(self, pid, cookie="", *, existing=True, refused=False, track=True):
        ws = await self.client.ws_connect("/realtime", headers=self.headers(cookie))
        await self.send(ws, "phx_join", {
            "join_existing": existing,
            "config": {"presence": {"key": pid}},
            "capabilities": ["room_media", "voice_v1", "douyu_live"],
            "admin": True,
            "host": True,
            "persistent": True,
        }, "join")
        reply = await self.event(ws, "phx_reply")
        if refused:
            self.assertEqual(reply, {"status": "error", "response": {"reason": "room_closed"}})
            await ws.close()
            return None
        self.assertEqual(reply["status"], "ok")
        self.assertTrue(reply["response"]["voice_ticket"])
        if track:
            await self.send(ws, "presence", {"event": "track", "payload": {"n": pid, "admin": True}})
        return ws

    async def set_media(self, ws, kind, media, expected):
        await self.send(ws, "room_media", {"kind": kind, "media": media}, kind)
        self.assertEqual(await self.event(ws, "phx_reply"), expected)

    async def set_video(self, ws, expected):
        await self.set_media(ws, "video", VIDEO, expected)

    async def announce(self, ws, text, expected=OK, **fields):
        await self.send(ws, "room_announcement", {"text": text, **fields}, "notice")
        self.assertEqual(await self.event(ws, "phx_reply"), expected)

    async def moderate(self, ws, action, pid, expected):
        await self.send(ws, "moderate", {"action": action, "pid": pid}, action)
        self.assertEqual(await self.event(ws, "phx_reply"), expected)

    async def wait_closed(self, ws, code):
        async with asyncio.timeout(3):
            while True:
                event = await ws.receive()
                if event.type == WSMsgType.CLOSE:
                    self.assertEqual(event.data, code)
                    return
                self.assertNotIn(event.type, (WSMsgType.CLOSING, WSMsgType.CLOSED, WSMsgType.ERROR))

    async def test_http_authentication_and_origin_guard(self):
        self.assertEqual(await self.session(), {"enabled": True, "authenticated": False})
        async with self.client.post("/admin/rooms", json=FIXED, headers=self.headers()) as response:
            self.assertIn(response.status, (401, 403))
        async with self.client.post("/admin/session", json={"key": "wrong"}, headers=self.headers()) as response:
            self.assertIn(response.status, (401, 403))
            self.assertFalse(response.cookies)
        async with self.client.post("/admin/session", json={"key": ADMIN_KEY}, headers={
            "Origin": "https://other.example",
        }) as response:
            self.assertEqual(response.status, 403)
            self.assertFalse(response.cookies)
        cookie = await self.login()
        self.assertEqual(await self.session(cookie), {"enabled": True, "authenticated": True})
        async with self.client.post("/admin/rooms", json=FIXED, headers={
            "Cookie": cookie, "Origin": "https://other.example",
        }) as response:
            self.assertEqual(response.status, 403)
        self.assertEqual(await self.directory(), [])

    async def test_empty_room_survives_relay_restart(self):
        cookie = await self.login()
        await self.create_room(cookie)
        await self.visible_room(0)
        guest = await self.join("guest")
        self.assertIsNone((await self.event(guest, "room_media_state"))["host_id"])
        await self.visible_room(1)
        await guest.close()
        await self.visible_room(0)

        await self.client.close()
        await self.start_server()
        await self.visible_room(0)
        self.assertFalse((await self.session(cookie))["authenticated"])
        late = await self.join("late")
        self.assertIsNone((await self.event(late, "room_media_state"))["host_id"])

    async def test_only_admin_can_control_media_and_moderation(self):
        cookie = await self.login()
        await self.create_room(cookie)
        guest = await self.join("guest")
        presence = await self.events(guest, "room_media_state", "room_moderation")
        self.assertTrue(all(event["host_id"] is None for event in presence.values()))
        await self.set_video(guest, HOST_ONLY)

        host = await self.join("admin", cookie)
        presence = await self.events(guest, "room_media_state", "room_moderation")
        self.assertTrue(all(event["host_id"] == "admin" for event in presence.values()))
        await self.set_video(host, {"status": "ok", "response": {}})
        shared = (await self.event(guest, "room_media_state"))["video"]
        self.assertEqual({key: shared[key] for key in VIDEO}, VIDEO)

        await self.send(guest, "moderate", {"action": "mic_off", "pid": "admin"}, "guest-mute")
        self.assertEqual(await self.event(guest, "phx_reply"), HOST_ONLY)
        await self.send(host, "moderate", {"action": "mic_off", "pid": "guest"}, "admin-mute")
        self.assertEqual(await self.event(host, "phx_reply"), {"status": "ok", "response": {}})
        self.assertTrue((await self.event(guest, "room_moderation"))["members"]["guest"]["mic_locked"])

        await host.close()
        without_host = await self.event(guest, "room_media_state")
        self.assertIsNone(without_host["host_id"])
        self.assertEqual(without_host["video"], shared)
        await self.set_video(guest, HOST_ONLY)
        await guest.close()
        await self.visible_room(0)
        late = await self.join("late")
        self.assertEqual((await self.event(late, "room_media_state"))["video"], shared)

    async def test_logout_revokes_existing_admin_session(self):
        cookie = await self.login()
        await self.create_room(cookie)
        guest = await self.join("guest")
        self.assertIsNone((await self.event(guest, "room_media_state"))["host_id"])
        host = await self.join("admin", cookie)
        self.assertEqual((await self.event(guest, "room_media_state"))["host_id"], "admin")

        async def logout():
            async with self.client.delete("/admin/session", headers=self.headers(cookie)) as response:
                self.assertEqual(response.status, 200)
                self.assertFalse((await response.json())["authenticated"])

        await asyncio.gather(logout(), self.wait_closed(host, 4411))
        self.assertFalse((await self.session(cookie))["authenticated"])
        self.assertIsNone((await self.event(guest, "room_media_state"))["host_id"])
        await self.visible_room(1)
        stale = await self.join("revoked", cookie)
        await self.event(stale, "room_media_state")
        await self.set_video(stale, HOST_ONLY)

    async def test_admin_can_close_occupied_room(self):
        cookie = await self.login()
        await self.create_room(cookie)
        guest = await self.join("guest")
        await self.visible_room(1)
        async with self.client.delete(f"/admin/rooms/{FIXED['code']}", headers=self.headers()) as response:
            self.assertIn(response.status, (401, 403))
        await self.visible_room(1)

        async def close_room():
            async with self.client.delete(f"/admin/rooms/{FIXED['code']}", headers=self.headers(cookie)) as response:
                self.assertEqual(response.status, 204)

        await asyncio.gather(close_room(), self.wait_closed(guest, 4410))
        self.assertEqual(await self.directory(), [])
        await self.join("late", refused=True)
        await self.client.close()
        await self.start_server()
        self.assertEqual(await self.directory(), [])

    async def test_announcement_shared_without_touching_media_or_transferring_host(self):
        self.topic = ORDINARY_TOPIC
        host = await self.join("host", existing=False)
        await self.set_media(host, "video", VOD, OK)
        await self.set_media(host, "song", SONG, OK)
        guest = await self.join("guest")
        before = await self.event(guest, "room_media_state")
        self.assertEqual(before["announcement"], "")
        await self.announce(guest, "ignored", HOST_ONLY, host=True, admin=True)
        admin = await self.join("admin", await self.login())
        await self.announce(host, "  欢迎！\r\n请先试音  ", previous="")
        shared = await self.event(guest, "room_media_state")
        for key in ("host_id", "revision", "song", "video"):
            self.assertEqual(shared[key], before[key])
        self.assertEqual(shared["announcement"], "欢迎！\n请先试音")
        await self.announce(admin, "🎵" * 200, previous=shared["announcement"])
        self.assertEqual((await self.event(host, "room_media_state"))["announcement"], "🎵" * 200)
        late = await self.join("late")
        self.assertEqual((await self.event(late, "room_media_state"))["announcement"], "🎵" * 200)
        self.assertNotIn("announcement", (await self.directory())[0])
        await self.announce(host, " \t\n ")
        self.assertEqual((await self.event(late, "room_media_state"))["announcement"], "")
        await self.announce(admin, "公告沿用至关房")
        await self.event(late, "room_media_state")
        await host.close()
        transfer = await self.event(late, "room_media_state")
        self.assertEqual(transfer["host_id"], "guest")
        self.assertEqual(transfer["announcement"], "公告沿用至关房")
        await self.announce(guest, "新房主更新")
        await asyncio.gather(guest.close(), admin.close(), late.close())
        async with asyncio.timeout(3):
            while await self.directory():
                await asyncio.sleep(0.01)
        fresh = await self.join("fresh", existing=False)
        self.assertEqual((await self.event(fresh, "room_media_state"))["announcement"], "")

    async def test_invalid_announcement_cannot_replace_current_text(self):
        self.topic = ORDINARY_TOPIC
        host = await self.join("host", existing=False)
        await self.announce(host, "请勿刷屏")
        invalid = {"status": "error", "response": {"reason": "invalid_announcement"}}
        for value in (None, 5, [], "长" * 201, "x\x00y", "\ud800"):
            await self.announce(host, value, invalid)
        await self.announce(host, "覆盖", invalid, previous=None)
        guest = await self.join("guest")
        self.assertEqual((await self.event(guest, "room_media_state"))["announcement"], "请勿刷屏")

    async def test_fixed_announcement_survives_restart_until_cleared_or_room_recreated(self):
        cookie = await self.login()
        await self.create_room(cookie)
        host = await self.join("host", cookie)
        admin = await self.join("second", await self.login())
        await self.announce(admin, "公开排练 19:00")
        await self.set_video(host, OK)
        await self.client.close()
        await self.start_server()
        guest = await self.join("guest")
        restored = await self.event(guest, "room_media_state")
        self.assertEqual(restored["announcement"], "公开排练 19:00")
        self.assertEqual(restored["video"], {**VIDEO, "at": 0})
        await self.announce(guest, "", HOST_ONLY)
        host = await self.join("host", await self.login())
        await self.announce(host, "")
        await self.client.close()
        await self.start_server()
        cookie = await self.login()
        host = await self.join("host", cookie)
        self.assertEqual((await self.event(host, "room_media_state"))["announcement"], "")
        await self.announce(host, "旧房公告")
        await host.close()
        await self.visible_room(0)
        async with self.client.delete(f"/admin/rooms/{FIXED['code']}", headers=self.headers(cookie)) as response:
            self.assertEqual(response.status, 204)
        await self.create_room(cookie)
        await self.client.close()
        await self.start_server()
        fresh = await self.join("fresh")
        self.assertEqual((await self.event(fresh, "room_media_state"))["announcement"], "")

    async def test_fixed_announcement_rejects_competing_edits_and_failed_writes(self):
        cookie = await self.login()
        await self.create_room(cookie)
        host = await self.join("host", cookie)
        admin = await self.join("second", await self.login())
        guest = await self.join("guest")
        await self.event(guest, "room_media_state")
        unavailable = {"status": "error", "response": {"reason": "announcement_storage_unavailable"}}
        with patch.object(ChatStore, "set_announcement", side_effect=sqlite3.OperationalError("test failure")):
            with self.assertLogs("server.realtime", level="ERROR"):
                await self.announce(host, "保存失败", unavailable)
        # Both operators started with the same blank draft. Only one may overwrite it.
        for ws, text in ((host, "房主"), (admin, "管理员")):
            await self.send(ws, "room_announcement", {"text": text, "previous": ""}, "notice")
        replies = await asyncio.gather(self.event(host, "phx_reply"), self.event(admin, "phx_reply"))
        conflict = {"status": "error", "response": {"reason": "announcement_changed"}}
        self.assertCountEqual(replies, [OK, conflict])
        selected = ("房主", "管理员")[replies.index(OK)]
        self.assertEqual((await self.event(guest, "room_media_state"))["announcement"], selected)
        await self.client.close()
        await self.start_server()
        late = await self.join("late")
        self.assertEqual((await self.event(late, "room_media_state"))["announcement"], selected)

    async def test_admin_must_be_present_to_control_media(self):
        self.topic = ORDINARY_TOPIC
        host = await self.join("host", existing=False)
        await self.event(host, "room_media_state")
        admin = await self.join("admin", await self.login(), track=False)
        await self.announce(admin, "未入房", HOST_ONLY)
        await self.set_video(admin, HOST_ONLY)
        await self.set_media(admin, "song", SONG, HOST_ONLY)
        await self.send(admin, "presence", {"event": "track", "payload": {"n": "admin"}})
        await self.set_video(admin, OK)
        state = await self.event(host, "room_media_state")
        self.assertEqual(state["revision"], 1)
        self.assertEqual(state["host_id"], "host")

    async def test_admin_and_host_share_playback_in_ordinary_room(self):
        self.topic = ORDINARY_TOPIC
        host = await self.join("host", existing=False)
        guest = await self.join("guest")
        admin = await self.join("admin", await self.login())
        peers = (host, guest, admin)
        for ws in peers:
            state = await self.event(ws, "room_media_state")
            self.assertEqual(state["host_id"], "host")
            self.assertIs(state["can_control"], ws is not guest)

        # The guest also claims admin and host flags in join() but has no session.
        await self.set_video(guest, HOST_ONLY)
        await self.set_media(guest, "song", SONG, HOST_ONLY)
        changes = [
            (host, "video", VOD),
            (admin, "video", {**VOD, "sec": 130, "dm": True}),
            (admin, "video", VIDEO),
            (host, "video", DOUYU),
            (admin, "video", None),
            (admin, "song", SONG),
            (host, "song", {**SONG, "position": 9, "playing": False}),
            (admin, "song", {**SONG, "position": 34.5, "loop": True}),
            (host, "song", None),
        ]
        for revision, (actor, kind, media) in enumerate(changes, start=1):
            await self.set_media(actor, kind, media, OK)
            for ws in peers:
                if ws is actor:
                    continue  # set_media already read through the sender's acknowledgement.
                state = await self.event(ws, "room_media_state")
                self.assertEqual(state["revision"], revision)
                self.assertEqual(state["host_id"], "host")
                self.assertIs(state["can_control"], ws is not guest)
                if media is None:
                    self.assertIsNone(state[kind])
                else:
                    self.assertEqual(state[kind], {**media, "at": state[kind]["at"]})

    async def test_second_admin_can_change_fixed_room_media_without_taking_host(self):
        cookie = await self.login()
        await self.create_room(cookie)
        host = await self.join("first", cookie)
        admin = await self.join("second", await self.login())
        guest = await self.join("guest")
        for ws in (host, admin, guest):
            state = await self.event(ws, "room_media_state")
            self.assertEqual(state["host_id"], "first")
            self.assertIs(state["can_control"], ws is not guest)

        await self.set_media(admin, "song", SONG, OK)
        shared = await self.event(host, "room_media_state")
        self.assertEqual(shared["host_id"], "first")
        self.assertEqual(shared["song"]["file"], SONG["file"])
        await self.set_media(host, "song", None, OK)
        self.assertIsNone((await self.event(admin, "room_media_state"))["song"])
        await self.set_media(admin, "video", DOUYU, OK)
        shared = await self.event(host, "room_media_state")
        self.assertEqual(shared["host_id"], "first")
        self.assertEqual(shared["video"]["provider"], "douyu")
        await self.set_media(guest, "video", None, HOST_ONLY)

        # The secondary administrator's change must take the normal persistent path.
        await self.client.close()
        await self.start_server()
        late = await self.join("late")
        restored = await self.event(late, "room_media_state")
        self.assertIsNone(restored["host_id"])
        self.assertFalse(restored["can_control"])
        self.assertEqual(restored["video"], {**DOUYU, "at": 0})

    async def test_admin_can_moderate_ordinary_room_without_taking_host(self):
        self.topic = ORDINARY_TOPIC
        host = await self.join("host", existing=False)
        self.assertEqual((await self.event(host, "room_media_state"))["host_id"], "host")
        guest = await self.join("guest")
        self.assertFalse((await self.event(guest, "room_moderation")).get("admin", False))
        await self.moderate(guest, "mute", "host", HOST_ONLY)

        admin = await self.join("admin", await self.login())
        state = await self.events(admin, "room_media_state", "room_moderation")
        self.assertEqual(state["room_media_state"]["host_id"], "host")
        self.assertTrue(state["room_moderation"]["admin"])
        await self.set_video(admin, OK)
        self.assertEqual((await self.event(host, "room_media_state"))["host_id"], "host")
        await self.set_video(host, OK)
        shared = await self.event(admin, "room_media_state")
        self.assertEqual(shared["host_id"], "host")
        self.assertEqual({key: shared["video"][key] for key in VIDEO}, VIDEO)

        await self.moderate(host, "mute", "guest", OK)
        self.assertTrue((await self.event(guest, "room_moderation"))["members"]["guest"]["muted"])
        await self.moderate(host, "unmute", "guest", OK)
        self.assertNotIn("guest", (await self.event(guest, "room_moderation"))["members"])
        await self.moderate(admin, "mute", "guest", OK)
        self.assertTrue((await self.event(guest, "room_moderation"))["members"]["guest"]["muted"])
        await self.moderate(host, "unmute", "guest", INVALID_MODERATION)
        await self.moderate(admin, "unmute", "guest", OK)
        self.assertNotIn("guest", (await self.event(guest, "room_moderation"))["members"])
        await self.moderate(admin, "mic_off", "guest", OK)
        self.assertTrue((await self.event(guest, "room_moderation"))["members"]["guest"]["mic_locked"])
        await self.moderate(admin, "kick", "guest", OK)
        await self.wait_closed(guest, 4003)
        await self.set_video(host, OK)

    async def test_ordinary_room_admin_logout_preserves_host_and_playback(self):
        self.topic = ORDINARY_TOPIC
        host = await self.join("host", existing=False)
        await self.event(host, "room_media_state")
        await self.set_video(host, OK)
        cookie = await self.login()
        admin = await self.join("admin", cookie)
        shared = await self.event(admin, "room_media_state")
        self.assertTrue(shared["can_control"])

        async def logout():
            async with self.client.delete("/admin/session", headers=self.headers(cookie)) as response:
                self.assertEqual(response.status, 200)
                self.assertFalse((await response.json())["authenticated"])

        await asyncio.gather(logout(), self.wait_closed(admin, 4411))
        self.assertFalse((await self.session(cookie))["authenticated"])
        stale = await self.join("revoked", cookie)
        after = await self.event(stale, "room_media_state")
        for key in ("host_id", "video", "revision"):
            self.assertEqual(after[key], shared[key])
        self.assertEqual(shared["host_id"], "host")
        self.assertEqual({key: shared["video"][key] for key in VIDEO}, VIDEO)
        self.assertFalse(after["can_control"])
        await self.announce(stale, "已登出", HOST_ONLY)
        await self.set_media(stale, "video", None, HOST_ONLY)
        await self.set_media(stale, "song", SONG, HOST_ONLY)
        await self.moderate(stale, "mic_off", "host", HOST_ONLY)
        await self.set_video(host, OK)

    async def test_admin_can_close_ordinary_room_from_the_lobby(self):
        self.topic = ORDINARY_TOPIC
        host = await self.join("host", existing=False)
        await self.event(host, "room_media_state")
        guest = await self.join("guest")
        await self.event(guest, "room_media_state")
        self.assertEqual(await self.directory(), [
            {"code": ORDINARY_CODE, "players": 2, "max_players": 20},
        ])
        path = f"/admin/rooms/{ORDINARY_CODE}"
        async with self.client.delete(path, headers=self.headers()) as response:
            self.assertIn(response.status, (401, 403))
        await self.set_video(host, OK)
        cookie = await self.login()

        async def close_room():
            async with self.client.delete(path, headers=self.headers(cookie)) as response:
                self.assertEqual(response.status, 204)

        await asyncio.gather(close_room(), self.wait_closed(host, 4410), self.wait_closed(guest, 4410))
        self.assertEqual(await self.directory(), [])
        await self.join("late", refused=True)
