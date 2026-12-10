import unittest
from unittest.mock import Mock

from aiohttp.test_utils import TestClient, TestServer

from server.dashboard import DASHBOARD_COOKIE, create_dashboard_app


PASSWORD = "server-dashboard-password-for-tests"


class DashboardTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.relay = Mock()
        self.relay.dashboard_snapshot.return_value = {
            "rooms": [{"code": "room1", "players": [{"name": "Guest"}]}],
            "connections": {"game": 1},
        }
        dashboard = create_dashboard_app(self.relay, PASSWORD, "127.0.0.1", allow_loopback_http=True)
        self.client = await self.enterAsyncContext(TestClient(TestServer(dashboard)))
        self.origin = str(self.client.make_url("/").origin())

    async def test_status_requires_its_own_admin_cookie_and_logout_revokes_it(self):
        async with self.client.get("/api/status") as response:
            self.assertEqual(response.status, 401)
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            self.assertIn("frame-ancestors 'none'", response.headers["Content-Security-Policy"])
        self.relay.dashboard_snapshot.assert_not_called()

        headers = {"Origin": self.origin}
        async with self.client.post("/api/session", json={"key": PASSWORD}, headers=headers) as response:
            self.assertEqual(response.status, 200)
            cookie = response.cookies[DASHBOARD_COOKIE]
            self.assertTrue(cookie["secure"])
            self.assertTrue(cookie["httponly"])
            self.assertEqual(cookie["samesite"], "Strict")
            self.assertEqual(cookie["path"], "/")
            self.assertFalse(cookie["domain"])

        async with self.client.get("/api/status", headers={"Cookie": f"__Host-mygo-admin={cookie.value}"}) as response:
            self.assertEqual(response.status, 401)
        self.relay.dashboard_snapshot.assert_not_called()

        headers["Cookie"] = f"{DASHBOARD_COOKIE}={cookie.value}"
        async with self.client.get("/api/status", headers=headers) as response:
            self.assertEqual(response.status, 200)
            snapshot = await response.json()
            self.assertIsInstance(snapshot["updated_at"], int)
            self.assertIn("server", snapshot)
            self.assertEqual(snapshot["rooms"], self.relay.dashboard_snapshot.return_value["rooms"])
        self.relay.dashboard_snapshot.assert_called_once_with()

        async with self.client.delete("/api/session", headers=headers) as response:
            self.assertEqual(response.status, 200)
        async with self.client.get("/api/status", headers=headers) as response:
            self.assertEqual(response.status, 401)

    async def test_rejects_ip_aliases_origin_mismatch_and_wrong_password(self):
        async with self.client.get("/api/session", headers={"Host": "other.test"}) as response:
            self.assertEqual(response.status, 403)
        async with self.client.get("/api/session", headers={"Host": "127.0.0.2"}) as response:
            self.assertEqual(response.status, 403)
        for origin in (None, "https://other.test", self.origin.replace("http://", "https://")):
            headers = {} if origin is None else {"Origin": origin}
            async with self.client.post("/api/session", json={"key": PASSWORD}, headers=headers) as response:
                self.assertEqual(response.status, 403)
        async with self.client.post(
            "/api/session", json={"key": "wrong" * 8}, headers={"Origin": self.origin},
        ) as response:
            self.assertEqual(response.status, 401)
        self.relay.dashboard_snapshot.assert_not_called()

    async def test_transport_is_tls_by_default_and_forwarded_proto_is_ignored(self):
        dashboard = create_dashboard_app(self.relay, PASSWORD, "127.0.0.1")
        client = await self.enterAsyncContext(TestClient(TestServer(dashboard)))
        async with client.get(
            "/api/session", headers={"X-Forwarded-Proto": "https", "Forwarded": "proto=https"},
        ) as response:
            self.assertEqual(response.status, 403)
        with self.assertRaisesRegex(ValueError, "requires dashboard IP"):
            create_dashboard_app(self.relay, PASSWORD, "192.0.2.23", allow_loopback_http=True)

    def test_password_and_literal_address_are_required(self):
        with self.assertRaisesRegex(ValueError, "MYGO_DASHBOARD_PASSWORD"):
            create_dashboard_app(self.relay, "", "127.0.0.1")
        with self.assertRaisesRegex(ValueError, "MYGO_DASHBOARD_IP"):
            create_dashboard_app(self.relay, PASSWORD, "example.test")
