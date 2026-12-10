import os
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer

from server.metrics import ServerMetrics
from server.realtime import MAX_CONNECTIONS, TOPIC_PREFIX, RoomRelay


class ServerMetricsTests(unittest.TestCase):
    def test_linux_metrics_measure_cpu_interval_and_memory(self):
        with TemporaryDirectory() as directory, patch("server.metrics.time.monotonic") as clock:
            proc = Path(directory)
            (proc / "self").mkdir()
            (proc / "self" / "statm").write_text("1234 47 18 0 0 0 0\n", encoding="ascii")
            (proc / "meminfo").write_text("MemTotal: 2048 kB\nMemAvailable: 512 kB\n", encoding="ascii")
            (proc / "stat").write_text("cpu 100 10 20 300 10 0 0 0 35 0\n", encoding="ascii")
            clock.return_value = 4.0
            metrics = ServerMetrics(proc_path=proc, disk_path=proc)
            initial = metrics.snapshot()
            self.assertIsNone(initial["cpu_percent"])
            self.assertEqual(initial["rss_bytes"], 47 * os.sysconf("SC_PAGE_SIZE"))
            self.assertEqual(initial["memory"], {"used_bytes": 1536 * 1024, "total_bytes": 2048 * 1024})
            self.assertGreater(initial["disk"]["total_bytes"], 0)

            (proc / "stat").write_text("cpu 130 10 30 345 15 0 0 0 60 0\n", encoding="ascii")
            clock.return_value = 4.5
            self.assertIsNone(metrics.snapshot()["cpu_percent"])
            clock.return_value = 6.0
            next_sample = metrics.snapshot()
            self.assertEqual(next_sample["cpu_percent"], 44.4)
            self.assertEqual(next_sample["uptime_seconds"], 2)

    def test_proc_metrics_are_optional(self):
        with TemporaryDirectory() as directory:
            nonexistent = Path(directory) / "missing"
            snapshot = ServerMetrics(proc_path=nonexistent, disk_path=nonexistent).snapshot()
            for key in ("cpu_percent", "memory", "rss_bytes", "disk"):
                self.assertIsNone(snapshot[key])
            self.assertGreater(snapshot["cpu_count"], 0)


class DashboardSnapshotTests(unittest.IsolatedAsyncioTestCase):
    async def test_lists_rooms_and_tracked_nicknames_without_peer_metadata(self):
        relay = RoomRelay(max_room_players=12, fixed_rooms={"fixed": "Permanent"})
        app = web.Application()
        app.on_shutdown.append(relay.shutdown)
        app.router.add_get("/realtime", relay.handle)
        async with TestClient(TestServer(app)) as client:
            origin = str(client.make_url("/").origin())
            for code, player, name in (
                ("game1", "pid1", "First"),
                ("game1", "pid2", "Second"),
                ("fixed", "pid3", "Unmoderated"),
                ("pending", "pid4", None),
            ):
                socket = await client.ws_connect("/realtime", headers={"Origin": origin})
                topic = TOPIC_PREFIX + code
                await socket.send_json({
                    "topic": topic, "event": "phx_join", "ref": "join",
                    "payload": {"config": {"presence": {"key": player}}},
                })
                reply = await socket.receive_json(timeout=3)
                self.assertEqual(reply["payload"]["status"], "ok")
                if name is not None:
                    await socket.send_json({
                        "topic": topic, "event": "presence", "ref": "presence",
                        "payload": {"event": "track", "payload": {"n": name, "other": "not shown"}},
                    })
                    presence = await socket.receive_json(timeout=3)
                    self.assertEqual(presence["event"], "presence_state")

            relay.open_fixed_room("empty", "Empty")
            await client.ws_connect("/realtime", headers={"Origin": origin})
            self.assertIsNone(relay.admin_moderate("game1", {"pid": "pid1", "action": "mic_off"}))
            self.assertIsNone(relay.admin_moderate("game1", {"pid": "pid2", "action": "mute"}))
            self.assertEqual(relay.dashboard_snapshot(), {
                "rooms": [
                    {"code": "empty", "name": "Empty", "persistent": True, "max_players": 12, "players": []},
                    {"code": "fixed", "name": "Permanent", "persistent": True, "max_players": 12,
                     "players": [{"pid": "pid3", "name": "Unmoderated", "host": False, "muted": False, "mic_locked": False}]},
                    {"code": "game1", "name": "", "persistent": False, "max_players": 12,
                     "players": [
                         {"pid": "pid1", "name": "First", "host": True, "muted": False, "mic_locked": True},
                         {"pid": "pid2", "name": "Second", "host": False, "muted": True, "mic_locked": False},
                     ]},
                    {"code": "pending", "name": "", "persistent": False, "max_players": 12, "players": []},
                ],
                "connections": {"game": 4, "voice": 0, "pending": 1, "max_game": MAX_CONNECTIONS},
            })
