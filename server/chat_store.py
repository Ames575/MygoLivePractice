"""SQLite chat history for each lifetime of a multiplayer room."""

import asyncio
import os
import secrets
import sqlite3
import stat
from collections.abc import Collection
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


PAGE_SIZE = 100


class ChatStore:
    def __init__(self, path: Path | str | None, fixed_codes: Collection[str]):
        self._executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="mygo-chat-sqlite")
        self._closing = None
        try:
            self._connection, self.fixed_keys = self._executor.submit(
                self._open, path, frozenset(fixed_codes),
            ).result()
        except BaseException:
            self._executor.shutdown(wait=True)
            raise

    @staticmethod
    def _open(path: Path | str | None, fixed_codes: frozenset[str]):
        target = ":memory:"
        if path is not None:
            target = os.path.abspath(path)
            flags = os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW | os.O_NONBLOCK
            fd = os.open(target, flags, 0o600)
            try:
                if not stat.S_ISREG(os.fstat(fd).st_mode):
                    raise ValueError("Chat database must be a regular file")
                os.fchmod(fd, 0o600)
            finally:
                os.close(fd)

        connection = sqlite3.connect(target)
        try:
            connection.execute("PRAGMA foreign_keys = ON")
            if path is not None:
                journal, = connection.execute("PRAGMA journal_mode = WAL").fetchone()
                if journal != "wal":
                    raise RuntimeError("Chat database requires WAL journaling")
                connection.execute("PRAGMA synchronous = FULL")
            with connection:
                connection.execute("BEGIN IMMEDIATE")
                connection.execute("""
                    CREATE TABLE IF NOT EXISTS chat_rooms (
                        room_key TEXT PRIMARY KEY NOT NULL,
                        code TEXT NOT NULL,
                        fixed INTEGER NOT NULL CHECK (fixed IN (0, 1)),
                        archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1))
                    )
                """)
                connection.execute("""
                    CREATE UNIQUE INDEX IF NOT EXISTS chat_active_fixed_code
                    ON chat_rooms (code) WHERE fixed = 1 AND archived = 0
                """)
                connection.execute("""
                    CREATE TABLE IF NOT EXISTS chat_messages (
                        id INTEGER PRIMARY KEY,
                        room_key TEXT NOT NULL REFERENCES chat_rooms (room_key),
                        name TEXT NOT NULL,
                        text TEXT NOT NULL,
                        at INTEGER NOT NULL
                    )
                """)
                connection.execute("""
                    CREATE INDEX IF NOT EXISTS chat_message_room_id
                    ON chat_messages (room_key, id)
                """)
                connection.execute("UPDATE chat_rooms SET archived = 1 WHERE fixed = 0 AND archived = 0")
                fixed_keys = dict(connection.execute("""
                    SELECT code, room_key FROM chat_rooms WHERE fixed = 1 AND archived = 0
                """))
                for code in fixed_keys.keys() - fixed_codes:
                    connection.execute(
                        "UPDATE chat_rooms SET archived = 1 WHERE room_key = ?", (fixed_keys.pop(code),),
                    )
                for code in fixed_codes - fixed_keys.keys():
                    room_key = secrets.token_hex(16)
                    connection.execute(
                        "INSERT INTO chat_rooms (room_key, code, fixed) VALUES (?, ?, 1)", (room_key, code),
                    )
                    fixed_keys[code] = room_key
            return connection, fixed_keys
        except BaseException:
            connection.close()
            raise

    @staticmethod
    async def _finish(future):
        try:
            return await asyncio.shield(future)
        except asyncio.CancelledError:
            # Let the queued transaction finish even if the requester disconnects.
            future.add_done_callback(lambda completed: completed.exception() if not completed.cancelled() else None)
            raise

    async def _submit(self, operation, *args):
        if self._closing is not None:
            raise RuntimeError("Chat database is closed")
        pending = asyncio.get_running_loop().run_in_executor(self._executor, operation, *args)
        return await self._finish(pending)

    async def append(self, room_key: str, code: str, fixed: bool, name: str, text: str, at: int) -> None:
        await self._submit(self._append, room_key, code, fixed, name, text, at)

    def _append(self, room_key: str, code: str, fixed: bool, name: str, text: str, at: int) -> None:
        connection = self._connection
        with connection:
            if fixed:
                connection.execute("""
                    UPDATE chat_rooms SET archived = 1
                    WHERE code = ? AND fixed = 1 AND archived = 0
                    AND NOT EXISTS (SELECT 1 FROM chat_rooms WHERE room_key = ?)
                """, (code, room_key))
            connection.execute("""
                INSERT INTO chat_rooms (room_key, code, fixed) VALUES (?, ?, ?)
                ON CONFLICT (room_key) DO NOTHING
            """, (room_key, code, fixed))
            insert = connection.execute("""
                INSERT INTO chat_messages (room_key, name, text, at)
                SELECT room_key, ?, ?, ? FROM chat_rooms WHERE room_key = ? AND code = ? AND fixed = ? AND archived = 0
            """, (name, text, at, room_key, code, fixed))
            if insert.rowcount != 1:
                raise ValueError("Chat room key is archived or belongs to another room")

    async def page(self, room_key: str, before: int | None = None) -> dict:
        return await self._submit(self._page, room_key, before)

    async def global_page(self, before: int | None = None) -> dict:
        return await self._submit(self._page, None, before)

    def _page(self, room_key: str | None, before: int | None) -> dict:
        if room_key is None:
            query = """
                SELECT m.id, m.name, m.text, m.at, r.code AS room_code, r.archived
                FROM chat_messages AS m JOIN chat_rooms AS r ON r.room_key = m.room_key
            """
            cursor_filter = " WHERE m.id < ?"
            params = ()
        else:
            query = "SELECT id, name, text, at FROM chat_messages WHERE room_key = ?"
            cursor_filter = " AND id < ?"
            params = (room_key,)
        if before is not None:
            query += cursor_filter
            params += (before,)
        cursor = self._connection.cursor()
        cursor.row_factory = sqlite3.Row
        rows = cursor.execute(query + " ORDER BY id DESC LIMIT ?", (*params, PAGE_SIZE + 1)).fetchall()
        visible = rows[:PAGE_SIZE]
        messages = []
        for row in reversed(visible):
            message = {"name": row["name"], "text": row["text"], "at": row["at"]}
            if room_key is None:
                message.update(room_code=row["room_code"], archived=bool(row["archived"]))
            messages.append(message)
        return {
            "messages": messages,
            "before": visible[-1]["id"] if len(rows) > PAGE_SIZE else None,
        }

    async def archive(self, room_key: str) -> None:
        await self._submit(self._archive, room_key)

    def _archive(self, room_key: str) -> None:
        with self._connection:
            self._connection.execute("UPDATE chat_rooms SET archived = 1 WHERE room_key = ?", (room_key,))

    async def close(self) -> None:
        if self._closing is None:
            self._closing = asyncio.get_running_loop().run_in_executor(self._executor, self._connection.close)
            self._executor.shutdown(wait=False)
        await self._finish(self._closing)
