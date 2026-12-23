"""SQLite chat, fixed-room announcements and live source history."""

import asyncio
import os
import secrets
import sqlite3
import stat
from collections.abc import Collection
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unicodedata import category

from .media import LIVE_ROOM_ID, YOUTUBE_ID, now_ms


PAGE_SIZE = 100
_LIVE_ORIGINS = {
    "bilibili": "https://live.bilibili.com",
    "douyu": "https://www.douyu.com",
    "youtube": "https://www.youtube.com/live",
}


class ChatStore:
    def __init__(self, path: Path | str | None, fixed_codes: Collection[str]):
        self._executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="mygo-chat-sqlite")
        self._closing = None
        try:
            self._connection, self.fixed_keys, self.fixed_live_sources, self.fixed_announcements = self._executor.submit(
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
                connection.execute("""
                    CREATE TABLE IF NOT EXISTS fixed_room_announcements (
                        room_key TEXT PRIMARY KEY NOT NULL REFERENCES chat_rooms (room_key),
                        text TEXT NOT NULL CHECK (length(text) BETWEEN 1 AND 200)
                    )
                """)
                existing_events_sql = connection.execute(
                    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'fixed_room_live_events'"
                ).fetchone()
                if existing_events_sql is not None and "'youtube'" not in existing_events_sql[0]:
                    connection.execute("DROP INDEX IF EXISTS fixed_room_live_event_room_id")
                    connection.execute("ALTER TABLE fixed_room_live_events RENAME TO fixed_room_live_events_legacy")
                    ChatStore._create_live_events_table(connection)
                    connection.execute("""
                        INSERT INTO fixed_room_live_events (
                            id, room_key, action, provider, source_room_id, source_url, actor, at
                        )
                        SELECT id, room_key, action, provider, source_room_id, source_url, actor, at
                        FROM fixed_room_live_events_legacy
                    """)
                    connection.execute("DROP TABLE fixed_room_live_events_legacy")
                else:
                    ChatStore._create_live_events_table(connection)
                connection.execute("""
                    CREATE INDEX IF NOT EXISTS fixed_room_live_event_room_id
                    ON fixed_room_live_events (room_key, id)
                """)
                connection.execute("UPDATE chat_rooms SET archived = 1 WHERE fixed = 0 AND archived = 0")
                fixed_keys = dict(connection.execute("""
                    SELECT code, room_key FROM chat_rooms WHERE fixed = 1 AND archived = 0
                """))
                for code in fixed_keys.keys() - fixed_codes:
                    ChatStore._mark_archived(connection, fixed_keys.pop(code), None, now_ms())
                for code in fixed_codes - fixed_keys.keys():
                    room_key = secrets.token_hex(16)
                    connection.execute(
                        "INSERT INTO chat_rooms (room_key, code, fixed) VALUES (?, ?, 1)", (room_key, code),
                    )
                    fixed_keys[code] = room_key
                fixed_live_sources = {}
                for room_key in fixed_keys.values():
                    source = ChatStore._active_live_source(connection, room_key)
                    if source:
                        provider, source_room_id = source
                        fixed_live_sources[room_key] = {
                            "type": "live", "provider": provider, "room_id": source_room_id,
                        }
                fixed_announcements = dict(connection.execute("""
                    SELECT a.room_key, a.text FROM fixed_room_announcements AS a
                    JOIN chat_rooms AS r ON r.room_key = a.room_key WHERE r.fixed = 1 AND r.archived = 0
                """))
            return connection, fixed_keys, fixed_live_sources, fixed_announcements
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

    @staticmethod
    def _ensure_fixed_generation(connection, room_key, code):
        existing = connection.execute(
            "SELECT code, fixed, archived FROM chat_rooms WHERE room_key = ?", (room_key,),
        ).fetchone()
        if existing is not None:
            if existing != (code, 1, 0):
                raise ValueError("Chat room key is archived or belongs to another room")
            return
        previous = connection.execute(
            "SELECT room_key FROM chat_rooms WHERE code = ? AND fixed = 1 AND archived = 0", (code,),
        ).fetchone()
        if previous:
            ChatStore._mark_archived(connection, previous[0], None, now_ms())
        connection.execute(
            "INSERT INTO chat_rooms (room_key, code, fixed) VALUES (?, ?, 1)", (room_key, code),
        )

    def _append(self, room_key: str, code: str, fixed: bool, name: str, text: str, at: int) -> None:
        connection = self._connection
        with connection:
            if fixed:
                connection.execute("BEGIN IMMEDIATE")
                self._ensure_fixed_generation(connection, room_key, code)
            else:
                connection.execute("""
                    INSERT INTO chat_rooms (room_key, code, fixed) VALUES (?, ?, 0)
                    ON CONFLICT (room_key) DO NOTHING
                """, (room_key, code))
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

    @staticmethod
    def _create_live_events_table(connection):
        connection.execute("""
            CREATE TABLE IF NOT EXISTS fixed_room_live_events (
                id INTEGER PRIMARY KEY,
                room_key TEXT NOT NULL REFERENCES chat_rooms (room_key),
                action TEXT NOT NULL CHECK (action IN ('set', 'stop', 'replace', 'close')),
                provider TEXT NOT NULL CHECK (provider IN ('bilibili', 'douyu', 'youtube')),
                source_room_id TEXT NOT NULL,
                source_url TEXT NOT NULL,
                actor TEXT,
                at INTEGER NOT NULL,
                CHECK (
                    (
                        provider IN ('bilibili', 'douyu')
                        AND source_room_id GLOB '[1-9]*'
                        AND source_room_id NOT GLOB '*[^0-9]*'
                        AND length(source_room_id) <= 12
                    )
                    OR (
                        provider = 'youtube'
                        AND length(source_room_id) = 11
                        AND source_room_id NOT GLOB '*[^-0-9A-Za-z_]*'
                    )
                )
            )
        """)

    @staticmethod
    def _active_live_source(connection, room_key):
        row = connection.execute("""
            SELECT action, provider, source_room_id
            FROM fixed_room_live_events WHERE room_key = ? ORDER BY id DESC LIMIT 1
        """, (room_key,)).fetchone()
        return (row[1], row[2]) if row is not None and row[0] == "set" else None

    @staticmethod
    def _insert_live_event(connection, room_key, action, provider, source_room_id, actor, at):
        url = f"{_LIVE_ORIGINS[provider]}/{source_room_id}"
        connection.execute("""
            INSERT INTO fixed_room_live_events (room_key, action, provider, source_room_id, source_url, actor, at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (room_key, action, provider, source_room_id, url, actor, at))

    @staticmethod
    def _event_actor(actor):
        if actor is None:
            return None
        if not isinstance(actor, str):
            raise ValueError("Invalid live-source event actor")
        return "".join(char for char in actor[:32] if category(char) not in {"Cc", "Cs"}).strip() or None

    async def set_announcement(self, room_key: str, code: str, text: str) -> None:
        await self._submit(self._set_announcement, room_key, code, text)

    def _set_announcement(self, room_key, code, text):
        connection = self._connection
        with connection:
            connection.execute("BEGIN IMMEDIATE")
            self._ensure_fixed_generation(connection, room_key, code)
            if text:
                connection.execute("""
                    INSERT INTO fixed_room_announcements (room_key, text) VALUES (?, ?)
                    ON CONFLICT (room_key) DO UPDATE SET text = excluded.text
                """, (room_key, text))
            else:
                connection.execute("DELETE FROM fixed_room_announcements WHERE room_key = ?", (room_key,))

    async def set_live_source(
        self, room_key: str, code: str, provider: str | None, source_room_id: str | None,
        actor: str | None, at: int, action: str,
    ) -> None:
        """Commit a live selection or clear any live source for an active fixed generation."""
        if action == "set":
            valid_id = YOUTUBE_ID if provider == "youtube" else LIVE_ROOM_ID
            if (
                not isinstance(provider, str) or provider not in _LIVE_ORIGINS
                or not isinstance(source_room_id, str) or valid_id.fullmatch(source_room_id) is None
            ):
                raise ValueError("Invalid live source")
        elif action not in ("stop", "replace") or provider is not None or source_room_id is not None:
            raise ValueError("Invalid live source action")
        if type(at) is not int or not 0 <= at <= 2**63 - 1:
            raise ValueError("Invalid live-source event time")
        await self._submit(
            self._set_live_source, room_key, code, provider, source_room_id, self._event_actor(actor), at, action,
        )

    def _set_live_source(self, room_key, code, provider, source_room_id, actor, at, action):
        connection = self._connection
        with connection:
            connection.execute("BEGIN IMMEDIATE")
            self._ensure_fixed_generation(connection, room_key, code)
            source = (provider, source_room_id) if action == "set" else self._active_live_source(connection, room_key)
            if source:
                self._insert_live_event(connection, room_key, action, *source, actor, at)

    async def live_source_history(self, before: int | None = None) -> dict:
        return await self._submit(self._live_source_history, before)

    def _live_source_history(self, before):
        query = """
            SELECT e.id, r.code, r.archived, e.action, e.provider, e.source_room_id, e.source_url, e.actor, e.at
            FROM fixed_room_live_events AS e JOIN chat_rooms AS r ON r.room_key = e.room_key
        """
        params = ()
        if before is not None:
            query += " WHERE e.id < ?"
            params = (before,)
        rows = self._connection.execute(query + " ORDER BY e.id DESC LIMIT ?", (*params, PAGE_SIZE + 1)).fetchall()
        visible = rows[:PAGE_SIZE]
        events = []
        for _, code, archived, action, provider, source_room_id, url, actor, at in visible:
            events.append({
                "room_code": code,
                "archived": bool(archived),
                "action": action,
                "provider": provider,
                "source_room_id": source_room_id,
                "url": url,
                "actor": actor,
                "at": at,
            })
        return {"events": events, "before": visible[-1][0] if len(rows) > PAGE_SIZE else None}

    @staticmethod
    def _mark_archived(connection, room_key, actor, at):
        changed = connection.execute(
            "UPDATE chat_rooms SET archived = 1 WHERE room_key = ? AND archived = 0", (room_key,),
        )
        if changed.rowcount:
            connection.execute("DELETE FROM fixed_room_announcements WHERE room_key = ?", (room_key,))
            source = ChatStore._active_live_source(connection, room_key)
            if source:
                provider, source_room_id = source
                ChatStore._insert_live_event(connection, room_key, "close", provider, source_room_id, actor, at)

    async def archive(self, room_key: str, *, actor: str | None = None, at: int | None = None) -> None:
        await self._submit(self._archive, room_key, self._event_actor(actor), now_ms() if at is None else at)

    def _archive(self, room_key, actor, at):
        with self._connection:
            self._mark_archived(self._connection, room_key, actor, at)

    async def close(self) -> None:
        if self._closing is None:
            self._closing = asyncio.get_running_loop().run_in_executor(self._executor, self._connection.close)
            self._executor.shutdown(wait=False)
        await self._finish(self._closing)
