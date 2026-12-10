import asyncio
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from aiohttp import DummyCookieJar, WSMsgType
from aiohttp.test_utils import TestClient, TestServer

from server.app import create_app


ADMIN_KEY = "test-fixed-room-only-secret-a2dfeaca9c2178edf776b4fe"
FIXED = {"code": "onstage", "name": "夜场排练"}
TOPIC = f"realtime:live_room_{FIXED['code']}"
ORDINARY_CODE = "ordinary"
ORDINARY_TOPIC = f"realtime:live_room_{ORDINARY_CODE}"
VIDEO = {"type": "live", "room_id": "22603245"}
OK = {"status": "ok", "response": {}}
HOST_ONLY = {"status": "error", "response": {"reason": "host_only"}}
INVALID_MODERATION = {"status": "error", "response": {"reason": "invalid_moderation"}}


class FixedRoomTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.topic = TOPIC
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.storage = Path(directory.name) / "rooms.json"
        await self.start_server()

    async def start_server(self):
        app = create_app(admin_key=ADMIN_KEY, fixed_rooms_path=self.storage)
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

    async def join(self, pid, cookie="", *, existing=True, refused=False):
        ws = await self.client.ws_connect("/realtime", headers=self.headers(cookie))
        await self.send(ws, "phx_join", {
            "join_existing": existing,
            "config": {"presence": {"key": pid}},
            "capabilities": ["room_media", "voice_v1"],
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
        await self.send(ws, "presence", {"event": "track", "payload": {"n": pid, "admin": True}})
        return ws

    async def set_video(self, ws, expected):
        await self.send(ws, "room_media", {"kind": "video", "media": VIDEO}, "video")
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

    async def test_admin_can_moderate_ordinary_room_without_taking_playback(self):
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
        await self.set_video(admin, HOST_ONLY)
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
