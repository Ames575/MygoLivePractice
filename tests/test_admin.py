import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, Mock, patch

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer

from server.admin import AdminAccess, FixedRooms, MAX_FIXED_ROOMS
from server.app import create_app
from server.dashboard import DASHBOARD_COOKIE, create_dashboard_app


class FixedRoomsTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "state" / "rooms.json"

    def test_room_definitions_survive_reload_and_removal(self):
        fixed = FixedRooms(self.path)
        fixed.add("stage1", "  固定舞台🎸  ")
        fixed.add("lobby")
        self.assertEqual(FixedRooms(self.path).rooms, {"lobby": "", "stage1": "固定舞台🎸"})
        fixed.remove("stage1")
        self.assertEqual(FixedRooms(self.path).rooms, {"lobby": ""})

    def test_reject_invalid_names_and_full_definitions(self):
        fixed = FixedRooms(self.path)
        for code, name in [("A123", "ok"), ("alt1", "x\ny"), ("alt1", "x" * 33)]:
            with self.assertRaises(ValueError):
                fixed.add(code, name)
        for number in range(MAX_FIXED_ROOMS):
            fixed.add(f"room{number}")
        with self.assertRaises(FileExistsError):
            fixed.add("room0")
        with self.assertRaises(ValueError):
            fixed.add("overflow")

    def test_failed_write_leaves_both_versions_unchanged(self):
        fixed = FixedRooms(self.path)
        fixed.add("stage1")
        with patch("server.admin.os.replace", side_effect=OSError("disk write failed")):
            with self.assertRaises(OSError):
                fixed.remove("stage1")
            with self.assertRaises(OSError):
                fixed.add("stage2")
        self.assertEqual(fixed.rooms, {"stage1": ""})
        self.assertEqual(FixedRooms(self.path).rooms, fixed.rooms)
        self.assertEqual(list(self.path.parent.iterdir()), [self.path])


class AdminAccessTests(unittest.IsolatedAsyncioTestCase):
    key = "00badfake3b87add5e85a9473edd9d8e"

    async def asyncSetUp(self):
        self.access = AdminAccess(self.key)
        app = web.Application()
        app.router.add_get("/admin/session", self.access.status)
        app.router.add_post("/admin/session", self.access.login)
        app.router.add_delete("/admin/session", self.access.logout)
        self.client = await self.enterAsyncContext(TestClient(TestServer(app)))
        self.origin = {"Origin": str(self.client.make_url("/").origin())}

    async def test_login_requires_key_and_origin_logout_revokes_session(self):
        for headers, key, status in [
            ({}, self.key, 403),
            ({"Origin": "https://other.example"}, self.key, 403),
            (self.origin, "a" * 42, 401),
        ]:
            async with self.client.post("/admin/session", headers=headers, json={"key": key}) as response:
                self.assertEqual(response.status, status)

        async with self.client.post("/admin/session", headers=self.origin, json={"key": self.key}) as response:
            self.assertEqual(await response.json(), {"enabled": True, "authenticated": True})
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            cookie = response.cookies["__Host-mygo-admin"]
            self.assertEqual(cookie["samesite"], "Strict")
            self.assertEqual(cookie["path"], "/")
            self.assertTrue(cookie["httponly"])
            self.assertTrue(cookie["secure"])
            self.assertFalse(cookie["domain"])
        auth_headers = {**self.origin, "Cookie": f"{cookie.key}={cookie.value}"}
        self.assertTrue(self.access.is_active(cookie.value))
        async with self.client.get("/admin/session", headers=auth_headers) as response:
            self.assertTrue((await response.json())["authenticated"])
        async with self.client.delete("/admin/session", headers=auth_headers) as response:
            self.assertEqual(response.status, 200)
        self.assertFalse(self.access.is_active(cookie.value))
        async with self.client.get("/admin/session", headers=auth_headers) as response:
            self.assertFalse((await response.json())["authenticated"])

    async def test_rate_limits_repeated_login_attempts(self):
        for _ in range(12):
            async with self.client.post("/admin/session", headers=self.origin, json={"key": "b" * 40}) as response:
                self.assertEqual(response.status, 401)
        async with self.client.post("/admin/session", headers=self.origin, json={"key": "b" * 40}) as response:
            self.assertEqual(response.status, 429)
            self.assertGreater(int(response.headers["Retry-After"]), 0)


class SharedAdminKeyTests(unittest.IsolatedAsyncioTestCase):
    def test_shared_key_configuration_requires_valid_value_and_primary(self):
        for key in ("", "short", "with a space" * 4, "字" * 40, "x" * 129):
            with self.assertRaisesRegex(ValueError, "MYGO_SHARED_ADMIN_KEY"):
                AdminAccess("a" * 40, shared_key=key)
        self.assertFalse(AdminAccess(None, shared_key="s" * 40).enabled)

    async def test_both_login_surfaces_accept_shared_key_and_keep_sessions_separate(self):
        game_key, dashboard_password, shared_key = "g" * 40, "d" * 40, "s" * 40
        directory = self.enterContext(tempfile.TemporaryDirectory())
        game = create_app(
            admin_key=game_key, shared_admin_key=shared_key, fixed_rooms_path=Path(directory) / "fixed.json",
        )
        dashboard = create_dashboard_app(
            Mock(), dashboard_password, "127.0.0.1", close_room=AsyncMock(), allow_loopback_http=True,
            shared_admin_key=shared_key,
        )
        game_client = await self.enterAsyncContext(TestClient(TestServer(game)))
        dashboard_client = await self.enterAsyncContext(TestClient(TestServer(dashboard)))
        sessions = []
        for client, path, cookie_name, own_key, other_key in (
            (game_client, "/admin/session", "__Host-mygo-admin", game_key, dashboard_password),
            (dashboard_client, "/api/session", DASHBOARD_COOKIE, dashboard_password, game_key),
        ):
            headers = {"Origin": str(client.make_url("/").origin())}
            for key, status in ((own_key, 200), (other_key, 401), ("w" * 40, 401), (shared_key, 200)):
                async with client.post(path, headers=headers, json={"key": key}) as response:
                    self.assertEqual(response.status, status)
                    if key == shared_key:
                        sessions.append(response.cookies[cookie_name].value)

        for client, path, cookie_name, other_session in (
            (game_client, "/admin/session", "__Host-mygo-admin", sessions[1]),
            (dashboard_client, "/api/session", DASHBOARD_COOKIE, sessions[0]),
        ):
            async with client.get(path, headers={"Cookie": f"{cookie_name}={other_session}"}) as response:
                self.assertFalse((await response.json())["authenticated"])
