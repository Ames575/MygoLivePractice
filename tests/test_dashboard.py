import sqlite3
import unittest
from unittest.mock import AsyncMock, Mock, patch

from aiohttp.test_utils import TestClient, TestServer

from server.dashboard import DASHBOARD_COOKIE, create_dashboard_app


PASSWORD = "server-dashboard-password-for-tests"


class DashboardTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.relay = Mock()
        self.relay.dashboard_chat = AsyncMock()
        self.relay.dashboard_global_chat = AsyncMock()
        self.relay.dashboard_live_sources = AsyncMock()
        self.close_room = AsyncMock()
        self.relay.dashboard_snapshot.return_value = {
            "rooms": [{"code": "room1", "players": [{"name": "Guest"}]}],
            "connections": {"game": 1},
        }
        dashboard = create_dashboard_app(
            self.relay, PASSWORD, "127.0.0.1", close_room=self.close_room, allow_loopback_http=True,
        )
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
            self.assertEqual(snapshot["connections"], self.relay.dashboard_snapshot.return_value["connections"])
        self.relay.dashboard_snapshot.assert_called_once_with()

        async with self.client.delete("/api/session", headers=headers) as response:
            self.assertEqual(response.status, 200)
        async with self.client.get("/api/status", headers=headers) as response:
            self.assertEqual(response.status, 401)

    async def test_metrics_require_session_and_do_not_sample_rooms(self):
        server = {"cpu_count": 2, "load_average": [0.1, 0.2, 0.3]}
        with patch("server.dashboard.ServerMetrics.snapshot", return_value=server) as snapshot:
            async with self.client.get("/api/metrics") as response:
                self.assertEqual(response.status, 401)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            snapshot.assert_not_called()

            headers = {"Origin": self.origin}
            async with self.client.post("/api/session", json={"key": PASSWORD}, headers=headers) as response:
                self.assertEqual(response.status, 200)
                headers["Cookie"] = f"{DASHBOARD_COOKIE}={response.cookies[DASHBOARD_COOKIE].value}"

            async with self.client.get("/api/metrics", headers=headers) as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
                payload = await response.json()
                self.assertEqual(set(payload), {"updated_at", "server"})
                self.assertIsInstance(payload["updated_at"], int)
                self.assertEqual(payload["server"], server)
            snapshot.assert_called_once_with()
            self.relay.dashboard_snapshot.assert_not_called()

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

    async def test_room_actions_require_dashboard_session_and_matching_origin(self):
        moderation = {"pid": "guest", "action": "mic_off"}
        async with self.client.post(
            "/api/rooms/room1/moderation", headers={"Origin": self.origin}, json=moderation,
        ) as response:
            self.assertEqual(response.status, 401)
        async with self.client.delete("/api/rooms/room1", headers={"Origin": self.origin}) as response:
            self.assertEqual(response.status, 401)
        self.relay.admin_moderate.assert_not_called()
        self.close_room.assert_not_awaited()

        headers = {"Origin": self.origin}
        async with self.client.post("/api/session", json={"key": PASSWORD}, headers=headers) as response:
            headers["Cookie"] = f"{DASHBOARD_COOKIE}={response.cookies[DASHBOARD_COOKIE].value}"

        async with self.client.post(
            "/api/rooms/room1/moderation", headers={**headers, "Origin": "https://other.test"}, json=moderation,
        ) as response:
            self.assertEqual(response.status, 403)
        async with self.client.delete(
            "/api/rooms/room1", headers={**headers, "Origin": "https://other.test"},
        ) as response:
            self.assertEqual(response.status, 403)
        self.relay.admin_moderate.assert_not_called()
        self.close_room.assert_not_awaited()

        self.relay.admin_moderate.return_value = None
        async with self.client.post("/api/rooms/room1/moderation", headers=headers, json=moderation) as response:
            self.assertEqual(response.status, 204)
        self.relay.admin_moderate.assert_called_once_with("room1", moderation)
        async with self.client.delete("/api/rooms/room1", headers=headers) as response:
            self.assertEqual(response.status, 204)
        self.close_room.assert_awaited_once_with("room1")

    async def test_chat_and_circle_operations_are_private_and_stops_are_versioned(self):
        chat_path = "/api/rooms/room1/chat"
        circle_path = "/api/rooms/room1/circle/round1"
        headers = {"Origin": self.origin}
        async with self.client.get(chat_path) as response:
            self.assertEqual(response.status, 401)
        async with self.client.delete(circle_path, headers=headers) as response:
            self.assertEqual(response.status, 401)
        self.relay.dashboard_chat.assert_not_called()
        self.relay.dashboard_stop_circle.assert_not_called()

        async with self.client.post("/api/session", json={"key": PASSWORD}, headers=headers) as response:
            headers["Cookie"] = f"{DASHBOARD_COOKIE}={response.cookies[DASHBOARD_COOKIE].value}"

        self.relay.dashboard_chat.return_value = {
            "messages": [{"name": "Guest", "text": "Hello", "at": 123}], "before": 10,
        }
        async with self.client.get(chat_path, headers=headers) as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(await response.json(), self.relay.dashboard_chat.return_value)
            self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.relay.dashboard_chat.assert_awaited_once_with("room1", None)
        async with self.client.get(f"{chat_path}?before=10", headers=headers) as response:
            self.assertEqual(response.status, 200)
        self.relay.dashboard_chat.assert_awaited_with("room1", 10)
        for query in ("before=-1", "before=0", "before=9223372036854775808", "before=1&before=2"):
            async with self.client.get(f"{chat_path}?{query}", headers=headers) as response:
                self.assertEqual(response.status, 400)
        async with self.client.delete(circle_path, headers={**headers, "Origin": "https://other.test"}) as response:
            self.assertEqual(response.status, 403)
        self.relay.dashboard_stop_circle.assert_not_called()
        self.relay.dashboard_stop_circle.return_value = "stale_circle"
        async with self.client.delete(circle_path, headers=headers) as response:
            self.assertEqual(response.status, 409)
        self.relay.dashboard_stop_circle.assert_called_once_with("room1", "round1")

    async def test_live_sources_requires_dashboard_session_and_pages_archived_records(self):
        path = "/api/live-sources"
        async with self.client.get(path) as response:
            self.assertEqual(response.status, 401)
            self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.relay.dashboard_live_sources.assert_not_awaited()

        async with self.client.post("/api/session", json={"key": PASSWORD}, headers={"Origin": self.origin}) as response:
            headers = {"Cookie": f"{DASHBOARD_COOKIE}={response.cookies[DASHBOARD_COOKIE].value}"}

        self.relay.dashboard_live_sources.return_value = {
            "events": [{
                "room_code": "room1", "archived": True, "action": "close",
                "provider": "bilibili", "source_room_id": "123456", "url": "https://live.bilibili.com/123456",
                "actor": "房主", "at": 1730000000000,
            }],
            "before": 10,
        }
        async with self.client.get(path, headers=headers) as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            self.assertEqual(await response.json(), self.relay.dashboard_live_sources.return_value)
        self.relay.dashboard_live_sources.assert_awaited_once_with(None)
        async with self.client.get(f"{path}?before=10", headers=headers) as response:
            self.assertEqual(response.status, 200)
        self.relay.dashboard_live_sources.assert_awaited_with(10)
        for query in ("before=", "before=-1", "before=0", "before=9223372036854775808", "before=1&before=2"):
            async with self.client.get(f"{path}?{query}", headers=headers) as response:
                self.assertEqual(response.status, 400)
        self.assertEqual(self.relay.dashboard_live_sources.await_count, 2)

        self.relay.dashboard_live_sources.side_effect = sqlite3.OperationalError("database busy")
        async with self.client.get(path, headers=headers) as response:
            self.assertEqual(response.status, 503)
            self.assertNotIn("database busy", await response.text())

    async def test_room_actions_check_the_optional_generation_before_touching_a_reused_code(self):
        headers = {"Origin": self.origin}
        async with self.client.post("/api/session", json={"key": PASSWORD}, headers=headers) as response:
            self.assertEqual(response.status, 200)
            headers["Cookie"] = f"{DASHBOARD_COOKIE}={response.cookies[DASHBOARD_COOKIE].value}"

        selected = "a" * 32
        current = "b" * 32
        code_path = "/api/rooms/room1"
        operations = (
            ("DELETE", code_path, {}),
            ("POST", code_path + "/moderation", {"json": {"pid": "guest", "action": "kick"}}),
            ("GET", code_path + "/chat", {}),
            ("DELETE", code_path + "/circle/round1", {}),
        )
        for generation, expected in ((current, 412), (None, 404)):
            self.relay.dashboard_generation.return_value = generation
            for method, path, options in operations:
                with self.subTest(path=path, expected=expected):
                    async with self.client.request(
                        method, path, headers={**headers, "If-Match": f'"{selected}"'}, **options,
                    ) as response:
                        self.assertEqual(response.status, expected)
        self.close_room.assert_not_awaited()
        self.relay.admin_moderate.assert_not_called()
        self.relay.dashboard_chat.assert_not_called()
        self.relay.dashboard_stop_circle.assert_not_called()

        async with self.client.get(code_path + "/chat", headers={**headers, "If-Match": current}) as response:
            self.assertEqual(response.status, 400)

        self.relay.dashboard_generation.return_value = current
        self.relay.admin_moderate.return_value = None
        self.relay.dashboard_chat.return_value = {"messages": [], "before": None}
        self.relay.dashboard_stop_circle.return_value = None
        for method, path, options in operations:
            with self.subTest(path=path):
                async with self.client.request(
                    method, path, headers={**headers, "If-Match": f'"{current}"'}, **options,
                ) as response:
                    self.assertEqual(response.status, 200 if method == "GET" else 204)
        self.close_room.assert_awaited_once_with("room1")
        self.relay.admin_moderate.assert_called_once_with("room1", {"pid": "guest", "action": "kick"})
        self.relay.dashboard_chat.assert_awaited_once_with("room1", None)
        self.relay.dashboard_stop_circle.assert_called_once_with("room1", "round1")

    async def test_history_rechecks_generation_after_waiting_for_database(self):
        headers = {"Origin": self.origin}
        async with self.client.post("/api/session", json={"key": PASSWORD}, headers=headers) as response:
            self.assertEqual(response.status, 200)
            headers["Cookie"] = f"{DASHBOARD_COOKIE}={response.cookies[DASHBOARD_COOKIE].value}"

        original = "a" * 32
        self.relay.dashboard_generation.return_value = original

        async def reassign_room(_code, _before):
            self.relay.dashboard_generation.return_value = "b" * 32
            return {"messages": [{"name": "Guest", "text": "Previous room", "at": 123}], "before": None}

        self.relay.dashboard_chat.side_effect = reassign_room
        async with self.client.get(
            "/api/rooms/room1/chat", headers={**headers, "If-Match": f'"{original}"'},
        ) as response:
            self.assertEqual(response.status, 412)
            self.assertNotIn("Previous room", await response.text())

    async def test_global_chat_requires_session_and_validates_cursor(self):
        async with self.client.get("/api/chat?before=0") as response:
            self.assertEqual(response.status, 401)
            self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.relay.dashboard_global_chat.assert_not_awaited()

        headers = {"Origin": self.origin}
        async with self.client.post("/api/session", json={"key": PASSWORD}, headers=headers) as response:
            self.assertEqual(response.status, 200)
            headers["Cookie"] = f"{DASHBOARD_COOKIE}={response.cookies[DASHBOARD_COOKIE].value}"

        latest = {
            "messages": [{"name": "Guest", "text": "Hello", "at": 42, "room_code": "old", "archived": True}],
            "before": 10,
        }
        older = {"messages": [], "before": None}
        self.relay.dashboard_global_chat.side_effect = [latest, older]
        for suffix, page in (("", latest), ("?before=10", older)):
            with self.subTest(suffix=suffix):
                async with self.client.get(f"/api/chat{suffix}", headers=headers) as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(response.headers["Cache-Control"], "no-store")
                    self.assertEqual(await response.json(), page)
        self.relay.dashboard_global_chat.assert_any_await(None)
        self.relay.dashboard_global_chat.assert_awaited_with(10)

        for invalid in ("", "-1", "0", "9223372036854775808", "1&before=2", "1.0"):
            with self.subTest(cursor=invalid):
                async with self.client.get(f"/api/chat?before={invalid}", headers=headers) as response:
                    self.assertEqual(response.status, 400)
        self.assertEqual(self.relay.dashboard_global_chat.await_count, 2)

    async def test_global_chat_rechecks_session_after_database_read(self):
        headers = {"Origin": self.origin}
        async with self.client.post("/api/session", json={"key": PASSWORD}, headers=headers) as response:
            self.assertEqual(response.status, 200)
            headers["Cookie"] = f"{DASHBOARD_COOKIE}={response.cookies[DASHBOARD_COOKIE].value}"

        async def logout_during_read(_before):
            async with self.client.delete("/api/session", headers=headers) as response:
                self.assertEqual(response.status, 200)
            return {"messages": [{"text": "Private history"}], "before": None}

        self.relay.dashboard_global_chat.side_effect = logout_during_read
        async with self.client.get("/api/chat", headers=headers) as response:
            self.assertEqual(response.status, 401)
            self.assertNotIn("Private history", await response.text())

    async def test_transport_is_tls_by_default_and_forwarded_proto_is_ignored(self):
        dashboard = create_dashboard_app(self.relay, PASSWORD, "127.0.0.1", close_room=self.close_room)
        client = await self.enterAsyncContext(TestClient(TestServer(dashboard)))
        async with client.get(
            "/api/session", headers={"X-Forwarded-Proto": "https", "Forwarded": "proto=https"},
        ) as response:
            self.assertEqual(response.status, 403)
        with self.assertRaisesRegex(ValueError, "requires dashboard IP"):
            create_dashboard_app(
                self.relay, PASSWORD, "192.0.2.23", close_room=self.close_room, allow_loopback_http=True,
            )

    def test_password_and_literal_address_are_required(self):
        with self.assertRaisesRegex(ValueError, "MYGO_DASHBOARD_PASSWORD"):
            create_dashboard_app(self.relay, "", "127.0.0.1", close_room=self.close_room)
        with self.assertRaisesRegex(ValueError, "MYGO_DASHBOARD_IP"):
            create_dashboard_app(self.relay, PASSWORD, "example.test", close_room=self.close_room)
