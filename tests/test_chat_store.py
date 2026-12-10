import asyncio
import sqlite3
import stat
import unittest
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event

from server.chat_store import ChatStore


class ChatStoreTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "chat.sqlite3"

    def open_store(self, path=None, fixed=()):
        store = ChatStore(path, fixed)
        self.addAsyncCleanup(store.close)
        return store

    async def test_indexed_cursor_pages_are_chronological_and_room_scoped(self):
        store = self.open_store()
        for index in range(205):
            await store.append("generation-a", "room", False, "甲", f"消息 {index}", index)
            if index % 2 == 0:
                await store.append("generation-b", "other", False, "乙", "别的房间", index)

        latest = await store.page("generation-a")
        self.assertEqual(latest["messages"], [
            {"name": "甲", "text": f"消息 {index}", "at": index} for index in range(105, 205)
        ])
        self.assertIsInstance(latest["before"], int)

        await store.append("generation-a", "room", False, "甲", "分页期间的新消息", 205)
        older = await store.page("generation-a", latest["before"])
        self.assertEqual([message["at"] for message in older["messages"]], list(range(5, 105)))
        oldest = await store.page("generation-a", older["before"])
        self.assertEqual([message["at"] for message in oldest["messages"]], list(range(5)))
        self.assertIsNone(oldest["before"])
        self.assertEqual(await store.page("missing"), {"messages": [], "before": None})

    async def test_global_pages_include_active_and_archived_history_across_reused_room_codes(self):
        store = self.open_store()
        expected = []
        for index in range(205):
            if index == 150:
                await store.archive("old-generation")
            if index % 2 == 0:
                room_key = "old-generation" if index < 150 else "new-generation"
                code = "reuse"
            else:
                room_key = "another-room"
                code = "other"
            text = f"消息 {index}"
            await store.append(room_key, code, False, "甲", text, index)
            expected.append({
                "name": "甲", "text": text, "at": index, "room_code": code, "archived": room_key == "old-generation",
            })

        latest = await store.global_page()
        self.assertEqual(latest["messages"], expected[105:])
        self.assertIsInstance(latest["before"], int)
        await store.append("new-generation", "reuse", False, "甲", "分页期间的新消息", 205)
        older = await store.global_page(latest["before"])
        self.assertEqual(older["messages"], expected[5:105])
        oldest = await store.global_page(older["before"])
        self.assertEqual(oldest, {"messages": expected[:5], "before": None})
        self.assertEqual(await store.global_page(1), {"messages": [], "before": None})

    async def test_startup_archives_ended_generations_and_preserves_configured_fixed_room(self):
        self.path.touch(mode=0o644)
        store = self.open_store(self.path, fixed={"keep", "remove"})
        self.assertEqual(stat.S_IMODE(self.path.stat().st_mode), 0o600)
        keep = store.fixed_keys["keep"]
        removed = store.fixed_keys["remove"]
        await store.append(keep, "keep", True, "甲", "固定房", 1)
        await store.append(removed, "remove", True, "乙", "将关闭的固定房", 2)
        await store.append("old", "temp", False, "丁", "旧临时房", 3)
        with closing(sqlite3.connect(self.path)) as reader:
            self.assertEqual(reader.execute("PRAGMA journal_mode").fetchone(), ("wal",))
            self.assertEqual(reader.execute("SELECT COUNT(*) FROM chat_messages").fetchone(), (3,))
        await store.close()

        reopened = self.open_store(self.path, fixed={"keep"})
        self.assertEqual(reopened.fixed_keys, {"keep": keep})
        self.assertEqual((await reopened.page(keep))["messages"][0]["text"], "固定房")
        self.assertEqual((await reopened.page(removed))["messages"][0]["text"], "将关闭的固定房")
        self.assertEqual((await reopened.page("old"))["messages"][0]["text"], "旧临时房")
        with self.assertRaisesRegex(ValueError, "archived"):
            await reopened.append("old", "temp", False, "丁", "不应加入归档", 4)
        await reopened.close()

        recreated = self.open_store(self.path, fixed={"keep", "remove"})
        self.assertNotEqual(recreated.fixed_keys["remove"], removed)
        self.assertEqual(await recreated.page(recreated.fixed_keys["remove"]), {"messages": [], "before": None})
        await recreated.append("new", "temp", False, "丁", "新临时房", 5)
        await recreated.archive("new")
        await recreated.archive("new")
        self.assertEqual((await recreated.page("new"))["messages"][0]["text"], "新临时房")
        with closing(sqlite3.connect(self.path)) as reader:
            room_states = dict(reader.execute("SELECT room_key, archived FROM chat_rooms"))
            self.assertEqual({key: room_states[key] for key in (keep, removed, "old", "new")}, {
                keep: 0, removed: 1, "old": 1, "new": 1,
            })

    async def test_append_rolls_back_the_room_row_if_its_message_cannot_be_written(self):
        store = self.open_store(self.path)
        with self.assertRaises(sqlite3.IntegrityError):
            await store.append("generation", "temp", False, "甲", None, 1)
        with closing(sqlite3.connect(self.path)) as reader:
            self.assertEqual(reader.execute("SELECT COUNT(*) FROM chat_rooms").fetchone(), (0,))
            self.assertEqual(reader.execute("SELECT COUNT(*) FROM chat_messages").fetchone(), (0,))
        await store.append("generation", "temp", False, "甲", "有效消息", 2)
        self.assertEqual((await store.page("generation"))["messages"][0]["text"], "有效消息")

    async def test_new_fixed_generation_recovers_from_an_unarchived_old_generation(self):
        store = self.open_store(self.path, fixed={"fixed", "other"})
        old_key = store.fixed_keys["fixed"]
        other_key = store.fixed_keys["other"]
        await store.append(old_key, "fixed", True, "甲", "旧房的消息", 1)
        with self.assertRaises(sqlite3.IntegrityError):
            await store.append("new", "fixed", True, "乙", None, 2)
        await store.append(old_key, "fixed", True, "甲", "旧房仍可写入", 3)

        await store.append("new", "fixed", True, "乙", "新房的消息", 4)
        with self.assertRaisesRegex(ValueError, "archived"):
            await store.append(old_key, "fixed", True, "甲", "过期会话", 5)
        with self.assertRaisesRegex(ValueError, "belongs to another room"):
            await store.append(other_key, "fixed", True, "丙", "房间键不同", 6)

        await store.append("new", "fixed", True, "乙", "新房仍可写入", 7)
        self.assertEqual([m["at"] for m in (await store.page(old_key))["messages"]], [1, 3])
        self.assertEqual([m["at"] for m in (await store.page("new"))["messages"]], [4, 7])
        await store.close()

        reopened = self.open_store(self.path, fixed={"fixed", "other"})
        self.assertEqual(reopened.fixed_keys, {"fixed": "new", "other": other_key})

    async def test_cancelled_client_and_concurrent_close_preserve_queued_write(self):
        store = self.open_store(self.path)
        loop = asyncio.get_running_loop()
        started = asyncio.Event()
        release = Event()
        existing_append = store._append

        def wait_then_append(*args):
            loop.call_soon_threadsafe(started.set)
            if not release.wait(3):
                raise TimeoutError("Test write timed out")
            existing_append(*args)

        store._append = wait_then_append
        write = asyncio.create_task(store.append("generation", "temp", False, "甲", "客户端退出后完成", 1))
        try:
            await asyncio.wait_for(started.wait(), timeout=2)
            write.cancel()
            with self.assertRaises(asyncio.CancelledError):
                await write
            shutdown = asyncio.create_task(store.close())
            await asyncio.sleep(0)
            self.assertFalse(shutdown.done())
        finally:
            release.set()
        await shutdown
        with self.assertRaisesRegex(RuntimeError, "closed"):
            await store.page("generation")
        reopened = self.open_store(self.path)
        self.assertEqual((await reopened.page("generation"))["messages"][0]["text"], "客户端退出后完成")

    async def test_database_path_does_not_follow_a_symlink(self):
        destination = self.path.with_name("destination")
        destination.write_text("preserve", encoding="utf-8")
        self.path.symlink_to(destination)
        with self.assertRaises(OSError):
            ChatStore(self.path, ())
        self.assertEqual(destination.read_text(encoding="utf-8"), "preserve")
