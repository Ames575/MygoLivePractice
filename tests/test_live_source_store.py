import sqlite3
import unittest
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

from server.chat_store import ChatStore


class LiveSourceStoreTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        directory = self.enterContext(TemporaryDirectory())
        self.path = Path(directory) / "rooms.sqlite3"

    def open_store(self, fixed=(), path=True):
        store = ChatStore(self.path if path else None, fixed)
        self.addAsyncCleanup(store.close)
        return store

    async def test_migrates_existing_chat_db_and_restores_source_without_chat(self):
        original = self.open_store({"oldroom"})
        old_key = original.fixed_keys["oldroom"]
        await original.append(old_key, "oldroom", True, "甲", "旧记录", 1)
        await original.close()
        with closing(sqlite3.connect(self.path)) as legacy:
            with legacy:
                legacy.execute("DROP TABLE fixed_room_live_events")

        store = self.open_store({"oldroom"})
        self.assertEqual((await store.page(old_key))["messages"], [{"name": "甲", "text": "旧记录", "at": 1}])
        self.assertEqual(store.fixed_live_sources, {})
        await store.set_live_source("new-key", "newroom", "douyu", "18392", "乙", 2, "set")
        await store.close()

        restarted = self.open_store({"oldroom", "newroom"})
        self.assertEqual(restarted.fixed_keys, {"newroom": "new-key", "oldroom": old_key})
        self.assertEqual(restarted.fixed_live_sources, {
            "new-key": {"type": "live", "provider": "douyu", "room_id": "18392"},
        })
        with closing(sqlite3.connect(self.path)) as reader:
            self.assertEqual(reader.execute("SELECT source_url FROM fixed_room_live_events").fetchone(),
                             ("https://www.douyu.com/18392",))
        self.assertEqual(await restarted.live_source_history(), {
            "events": [{
                "room_code": "newroom", "archived": False, "action": "set", "provider": "douyu",
                "source_room_id": "18392", "url": "https://www.douyu.com/18392", "actor": "乙", "at": 2,
            }],
            "before": None,
        })

    async def test_stop_and_replace_remain_cleared_across_restart(self):
        store = self.open_store({"live"})
        room_key = store.fixed_keys["live"]
        await store.set_live_source(room_key, "live", "bilibili", "34", "甲", 1, "set")
        await store.set_live_source(room_key, "live", None, None, "甲", 2, "stop")
        await store.set_live_source(room_key, "live", None, None, "甲", 3, "stop")
        await store.set_live_source(room_key, "live", "bilibili", "35", "乙", 4, "set")
        await store.set_live_source(room_key, "live", None, None, "乙", 5, "replace")
        await store.close()

        restarted = self.open_store({"live"})
        self.assertEqual(restarted.fixed_live_sources, {})
        events = (await restarted.live_source_history())["events"]
        self.assertEqual([event["action"] for event in events], ["replace", "set", "stop", "set"])
        self.assertEqual([event["at"] for event in events], [5, 4, 2, 1])
        self.assertEqual([event["url"] for event in events], [
            "https://live.bilibili.com/35", "https://live.bilibili.com/35",
            "https://live.bilibili.com/34", "https://live.bilibili.com/34",
        ])

    async def test_archive_closes_active_source_once_and_never_leaks_to_reused_code(self):
        store = self.open_store({"live"})
        old_key = store.fixed_keys["live"]
        await store.set_live_source(old_key, "live", "bilibili", "35", "甲", 1, "set")
        await store.archive(old_key, actor="管理员", at=2)
        await store.archive(old_key, at=3)
        with self.assertRaisesRegex(ValueError, "archived"):
            await store.set_live_source(old_key, "live", "douyu", "2", "甲", 3, "set")
        await store.close()

        restarted = self.open_store({"live"})
        self.assertNotEqual(restarted.fixed_keys["live"], old_key)
        self.assertFalse(restarted.fixed_live_sources)
        events = (await restarted.live_source_history())["events"]
        self.assertEqual([event["action"] for event in events], ["close", "set"])
        self.assertTrue(all(event["archived"] for event in events))
        self.assertEqual(events[0], {
            "room_code": "live", "archived": True, "action": "close", "provider": "bilibili",
            "source_room_id": "35", "url": "https://live.bilibili.com/35", "actor": "管理员", "at": 2,
        })

    async def test_recovery_of_active_orphan_generations_closes_previous_source(self):
        store = self.open_store({"live", "deleted"})
        old_key = store.fixed_keys["live"]
        await store.set_live_source(old_key, "live", "bilibili", "35", "甲", 1, "set")
        await store.set_live_source(store.fixed_keys["deleted"], "deleted", "douyu", "12", None, 2, "set")
        await store.set_live_source("new", "live", "douyu", "345", "乙\x00", 3, "set")
        await store.close()

        restarted = self.open_store({"live"})
        self.assertEqual(restarted.fixed_live_sources, {"new": {"type": "live", "provider": "douyu", "room_id": "345"}})
        self.assertEqual(restarted.fixed_keys["live"], "new")
        events = (await restarted.live_source_history())["events"]
        self.assertEqual([(event["room_code"], event["action"], event["archived"]) for event in events], [
            ("deleted", "close", True), ("live", "set", False), ("live", "close", True),
            ("deleted", "set", True), ("live", "set", True),
        ])
        self.assertEqual(events[1]["actor"], "乙")

    async def test_rejects_raw_urls_and_non_fixed_generations(self):
        store = self.open_store(path=False)
        await store.append("temp-key", "temp", False, "甲", "临时房", 1)
        with self.assertRaisesRegex(ValueError, "belongs to another room"):
            await store.set_live_source("temp-key", "temp", "bilibili", "34", "甲", 2, "set")
        for provider, room_id in (
            ("example", "34"),
            ("bilibili", "https://example.org/live"),
            ("douyu", "00"),
            ("youtube", "too_short"),
            ("youtube", "https://www.youtube.com/live/jfKfPfyJRdk"),
            ("youtube", "bad/id12345"),
        ):
            with self.subTest(provider=provider, room_id=room_id):
                with self.assertRaisesRegex(ValueError, "Invalid live source"):
                    await store.set_live_source("different", "live", provider, room_id, "甲", 2, "set")
        self.assertEqual(await store.live_source_history(), {"events": [], "before": None})

    async def test_migrates_pre_youtube_live_events_schema_and_stores_youtube_live(self):
        with closing(sqlite3.connect(self.path)) as legacy:
            legacy.execute("PRAGMA journal_mode = WAL")
            with legacy:
                legacy.execute("""
                    CREATE TABLE chat_rooms (
                        room_key TEXT PRIMARY KEY NOT NULL,
                        code TEXT NOT NULL,
                        fixed INTEGER NOT NULL CHECK (fixed IN (0, 1)),
                        archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1))
                    )
                """)
                legacy.execute("""
                    CREATE TABLE fixed_room_live_events (
                        id INTEGER PRIMARY KEY,
                        room_key TEXT NOT NULL REFERENCES chat_rooms (room_key),
                        action TEXT NOT NULL CHECK (action IN ('set', 'stop', 'replace', 'close')),
                        provider TEXT NOT NULL CHECK (provider IN ('bilibili', 'douyu')),
                        source_room_id TEXT NOT NULL CHECK (
                            source_room_id GLOB '[1-9]*' AND source_room_id NOT GLOB '*[^0-9]*'
                            AND length(source_room_id) <= 12
                        ),
                        source_url TEXT NOT NULL,
                        actor TEXT,
                        at INTEGER NOT NULL
                    )
                """)
                legacy.execute(
                    "INSERT INTO chat_rooms (room_key, code, fixed, archived) VALUES ('legacy-key', 'oldroom', 1, 0)"
                )
                legacy.execute("""
                    INSERT INTO fixed_room_live_events (room_key, action, provider, source_room_id, source_url, actor, at)
                    VALUES ('legacy-key', 'set', 'douyu', '288016', 'https://www.douyu.com/288016', '旧房主', 10)
                """)

        migrated = self.open_store({"oldroom", "ytroom"})
        self.assertEqual(
            migrated.fixed_live_sources["legacy-key"],
            {"type": "live", "provider": "douyu", "room_id": "288016"},
        )
        yt_key = migrated.fixed_keys["ytroom"]
        await migrated.set_live_source(yt_key, "ytroom", "youtube", "jfKfPfyJRdk", "新房主", 20, "set")
        await migrated.close()

        restarted = self.open_store({"oldroom", "ytroom"})
        self.assertEqual(restarted.fixed_live_sources, {
            "legacy-key": {"type": "live", "provider": "douyu", "room_id": "288016"},
            yt_key: {"type": "live", "provider": "youtube", "room_id": "jfKfPfyJRdk"},
        })
        events = (await restarted.live_source_history())["events"]
        self.assertEqual(events[0], {
            "room_code": "ytroom", "archived": False, "action": "set", "provider": "youtube",
            "source_room_id": "jfKfPfyJRdk", "url": "https://www.youtube.com/live/jfKfPfyJRdk",
            "actor": "新房主", "at": 20,
        })

    async def test_history_cursor_follows_insertion_order_when_new_events_arrive(self):
        store = self.open_store(path=False)
        for index in range(103):
            await store.set_live_source("key", "live", "bilibili", str(index + 1), None, 103 - index, "set")
        latest = await store.live_source_history()
        self.assertEqual([int(event["source_room_id"]) for event in latest["events"]], list(range(103, 3, -1)))
        self.assertIsInstance(latest["before"], int)

        await store.set_live_source("key", "live", "bilibili", "104", None, 0, "set")
        older = await store.live_source_history(latest["before"])
        self.assertEqual([event["source_room_id"] for event in older["events"]], ["3", "2", "1"])
        self.assertIsNone(older["before"])
