"""Relay the room protocol used by the browser's multiplayer mode."""

import asyncio
import logging
import math
import re
import sqlite3
from collections import deque
from collections.abc import Mapping
from dataclasses import dataclass, field
from unicodedata import category
from urllib.parse import urlsplit
from uuid import uuid4

from aiohttp import WSCloseCode, WSMsgType, web

from . import circle_rules as rules
from .admin import ROOM_CODE, AdminAccess
from .chat_store import ChatStore
from .media import DOUYU_CAPABILITY, MEDIA_CAPABILITY, YOUTUBE_CAPABILITY, RoomMedia, now_ms
from .circle_rules import (
    CIRCLE_ACK_LIMIT, CIRCLE_AUTH_CAPABILITY, CIRCLE_CAPABILITIES, CIRCLE_CAPABILITY,
    CIRCLE_MAX, CIRCLE_OPS, CIRCLE_REQUEST_MEMORY,
)
from .room_protocol import (
    MAX_ACTIONS_PER_BATCH, MAX_BATCH_PAYLOAD_BYTES, MAX_CONNECTIONS, MAX_FRAME_BYTES,
    _Action, _ActionBatch, _decode, _encode, _reply, _room_frame_prefix,
)
from .voice import KICKED_CODE, VOICE_CAPABILITY, VoiceRelay

LOGGER = logging.getLogger(__name__)
ROOM_CLOSED = 4410
ADMIN_SESSION_ENDED = 4411
PLAYER_ID = re.compile(r"[A-Za-z0-9_-]{1,48}")
TOPIC_PREFIX = "realtime:live_room_"
DEFAULT_MAX_ROOM_PLAYERS = 20
MAX_ANNOUNCEMENT_LENGTH = 200
JOIN_TIMEOUT = 10
MAX_OUTGOING_FRAMES = 32
ACTION_BATCH_MIN_PLAYERS = 32
ACTION_BATCH_WINDOW = 0.004
READ_BURST = 16
WRITE_BURST = 8
CLOCK_CAPABILITY = "room_clock"
CAPABILITIES = frozenset(
    {
        "action_batch", "roster_delta", MEDIA_CAPABILITY, DOUYU_CAPABILITY, YOUTUBE_CAPABILITY, VOICE_CAPABILITY,
        CIRCLE_CAPABILITY, CIRCLE_AUTH_CAPABILITY, "circle_wall_consent", "chat_ack", CLOCK_CAPABILITY,
    }
)


def _same_origin(request: web.Request) -> bool:
    origins = request.headers.getall("Origin", [])
    if len(origins) != 1:
        return False

    try:
        origin = urlsplit(origins[0])
        return (
            origin.scheme in {"http", "https"}
            and origin.netloc.lower() == request.host.lower()
            and origin.hostname is not None
            and origin.username is None
            and not (origin.path or origin.query or origin.fragment)
        )
    except ValueError:
        return False


@dataclass(slots=True)
class _ClockReply:
    topic: str
    ref: str
    received: int
    options: dict

    def encode(self) -> bytes:
        # Stamp at dequeue so the client can subtract time in the writer queue.
        clock = {"received": self.received, "sent": now_ms()}
        return _reply(self.topic, self.ref, clock=clock, **self.options)


@dataclass(slots=True)
class _Peer:
    socket: web.WebSocketResponse
    transport: asyncio.Transport | None
    capabilities: frozenset[str] = frozenset()
    batch_prefix: bytes | None = None
    last_photo_flash: float = -math.inf
    last_motion_source_at: float = -math.inf
    last_motion_at: float = -math.inf
    outgoing: deque[bytes | _Action | _ActionBatch | _ClockReply] = field(default_factory=deque)
    ready: asyncio.Event = field(default_factory=asyncio.Event)
    presence: dict | None = None
    admin_session: str | None = None

    def abort(self) -> None:
        if self.transport is not None:
            self.transport.abort()

    def send(self, message: bytes) -> None:
        self._enqueue(message, defer=False)

    def normalize_motion(self, motion: dict, received: int) -> dict | None:
        """Reuse the same phase for live delivery, presence and circle snapshots."""
        source = motion["at"]
        if source <= self.last_motion_source_at:
            return (self.presence or {}).get("motion")
        at = max(received, self.last_motion_at + 1)
        start = motion["start"]
        if CLOCK_CAPABILITY in self.capabilities and motion.get("clock") == "room":
            # A late snapshot may describe a call held for many seconds.
            # Preserve its age, but don't let a client schedule a future pose.
            start = min(received, start)
        else:
            # Old clients send local wall time. Only the interval is portable.
            start += at - source
        if not rules.number(start):
            return None
        self.last_motion_source_at = source
        self.last_motion_at = at
        return {**motion, "clock": "room", "at": at, "start": start}

    def clock_reply(self, topic: str, ref: str, received: int, **options) -> None:
        if CLOCK_CAPABILITY in self.capabilities:
            self._enqueue(_ClockReply(topic, ref, received, options), defer=False)
        else:
            self.send(_reply(topic, ref, **options))

    def _enqueue(self, message: bytes | _Action | _ClockReply, *, defer: bool) -> None:
        if len(self.outgoing) >= MAX_OUTGOING_FRAMES:
            self.abort()
            return
        self.outgoing.append(message)
        if not defer:
            self.ready.set()

    def send_action(self, action: _Action, *, defer: bool = False) -> None:
        if self.batch_prefix is None:
            self.send(action.single_frame)
            return
        # A control frame is an ordering barrier. Only extend the queued tail.
        tail = self.outgoing[-1] if self.outgoing else None
        if isinstance(tail, _ActionBatch) and tail.append(action):
            return
        if isinstance(tail, _Action):
            size = len(tail.payload) + 1 + len(action.payload)
            if size <= MAX_BATCH_PAYLOAD_BYTES:
                self.outgoing[-1] = _ActionBatch([tail, action], size)
                return
        self._enqueue(action, defer=defer)

    async def write_messages(self) -> None:
        try:
            while True:
                await self.ready.wait()
                while self.outgoing:
                    for _ in range(min(WRITE_BURST, len(self.outgoing))):
                        item = self.outgoing.popleft()
                        if isinstance(item, _ActionBatch):
                            assert self.batch_prefix is not None
                            item = item.encode(self.batch_prefix)
                        elif isinstance(item, _Action):
                            item = item.single_frame
                        elif isinstance(item, _ClockReply):
                            item = item.encode()
                        await self.socket.send_frame(item, WSMsgType.TEXT)
                    if self.outgoing:
                        await asyncio.sleep(0)
                self.ready.clear()
        except OSError:
            self.abort()


@dataclass(slots=True)
class _Circle:
    """Authoritative 開圈 session for one room.

    ``round`` uses the same JSON shape the client already renders. ``rev`` is
    monotonic across the whole room so a stale snapshot can never win, and
    ``requests`` remembers committed intent ids for idempotent retries.
    """

    round: dict | None = None
    rev: int = 0
    requests: dict[str, int] = field(default_factory=dict)
    last_motion_src_at: float = -math.inf


@dataclass(slots=True)
class _Room:
    peers: dict[str, _Peer] = field(default_factory=dict)
    media: RoomMedia = field(default_factory=RoomMedia)
    announcement: str = ""
    circle: _Circle = field(default_factory=_Circle)
    chat_key: str = field(default_factory=lambda: uuid4().hex)
    seq: dict[str, int] = field(default_factory=dict)
    next_seq: int = 0
    last_action: float = -math.inf
    action_flush: asyncio.TimerHandle | None = None
    fixed_name: str | None = None
    closing: bool = False
    close_committed: bool = False
    fixed_write_lock: asyncio.Lock | None = field(init=False, default=None)

    def __post_init__(self) -> None:
        if self.fixed_name is not None:
            self.fixed_write_lock = asyncio.Lock()

    @property
    def player_count(self) -> int:
        return sum(peer.presence is not None for peer in self.peers.values())

    def broadcast_action(self, sender: _Peer, action: _Action) -> None:
        if len(self.peers) >= ACTION_BATCH_MIN_PLAYERS:
            loop = asyncio.get_running_loop()
            now = loop.time()
            if self.action_flush is None and now - self.last_action <= ACTION_BATCH_WINDOW:
                self.action_flush = loop.call_later(ACTION_BATCH_WINDOW, self.flush_actions)
            self.last_action = now
        defer = self.action_flush is not None
        for peer in self.peers.values():
            if peer is not sender:
                peer.send_action(action, defer=defer)

    def flush_actions(self) -> None:
        self.action_flush = None
        for peer in self.peers.values():
            if peer.batch_prefix is not None and peer.outgoing:
                peer.ready.set()


class RoomRelay:
    def __init__(
        self,
        max_room_players: int = DEFAULT_MAX_ROOM_PLAYERS,
        *,
        song_files: frozenset[str] = frozenset(),
        fixed_rooms: Mapping[str, str] | None = None,
        admin: AdminAccess | None = None,
        chat_store: ChatStore | None = None,
    ) -> None:
        if not 1 <= max_room_players <= MAX_CONNECTIONS:
            raise ValueError(f"Room capacity must be between 1 and {MAX_CONNECTIONS}")
        self._max_room_players = max_room_players
        self._song_files = song_files
        self._chat_store = chat_store
        fixed_chat_keys = chat_store.fixed_keys if chat_store is not None else {}
        fixed_live_sources = chat_store.fixed_live_sources if chat_store is not None else {}
        fixed_announcements = chat_store.fixed_announcements if chat_store is not None else {}
        self._rooms: dict[str, _Room] = {}
        for code, name in (fixed_rooms or {}).items():
            room_key = fixed_chat_keys.get(code) or uuid4().hex
            self._rooms[f"{TOPIC_PREFIX}{code}"] = _Room(
                fixed_name=name, chat_key=room_key, media=RoomMedia.from_live_source(fixed_live_sources.get(room_key)),
                announcement=fixed_announcements.get(room_key, ""),
            )
        self._fixed_room_writes: set[asyncio.Task] = set()
        self._admin = admin
        self._pending_sockets: set[web.WebSocketResponse] = set()
        self._game_sockets: set[web.WebSocketResponse] = set()
        self._voice_sockets: set[web.WebSocketResponse] = set()
        self.voice = VoiceRelay()

    def active_rooms(self) -> list[dict[str, str | int | bool]]:
        rooms = []
        for topic, room in sorted(self._rooms.items()):
            players = room.player_count
            if not room.closing and (players or room.fixed_name is not None):
                rooms.append({
                    "code": topic.removeprefix(TOPIC_PREFIX),
                    "players": players,
                    "max_players": self._max_room_players,
                })
                if room.fixed_name is not None:
                    rooms[-1].update(persistent=True, name=room.fixed_name)
        return rooms

    def dashboard_snapshot(self) -> dict:
        """Expose only the live room information needed by the private dashboard."""
        rooms = []
        for topic, room in sorted(self._rooms.items()):
            if room.closing:
                continue
            host = self.voice.host_id(topic)
            players = []
            for pid, peer in room.peers.items():
                if peer.presence is None or self.voice.is_kicked(topic, pid):
                    continue
                name = peer.presence.get("n")
                players.append({
                    "pid": pid,
                    "name": name if isinstance(name, str) else "",
                    "host": pid == host,
                    **self.voice.player_restrictions(topic, pid),
                })
            circle = room.circle.round
            rooms.append({
                "code": topic.removeprefix(TOPIC_PREFIX),
                "generation": room.chat_key,
                "name": room.fixed_name or "",
                "persistent": room.fixed_name is not None,
                "max_players": self._max_room_players,
                "players": players,
                "circle": {
                    "id": circle["id"],
                    "name": circle["name"],
                    "participants": len(circle["members"]),
                } if circle and circle["id"] is not None else None,
            })
        return {
            "rooms": rooms,
            "connections": {
                "game": len(self._game_sockets),
                "voice": len(self._voice_sockets),
                "pending": len(self._pending_sockets),
                "max_game": MAX_CONNECTIONS,
            },
        }

    def dashboard_generation(self, code: str) -> str | None:
        room = self._rooms.get(f"{TOPIC_PREFIX}{code}")
        return room.chat_key if room is not None and not room.closing else None

    def room_exists(self, code: str) -> bool:
        return f"{TOPIC_PREFIX}{code}" in self._rooms

    def open_fixed_room(self, code: str, name: str) -> None:
        self._rooms[f"{TOPIC_PREFIX}{code}"] = _Room(fixed_name=name)

    async def close_room(self, code: str) -> bool:
        topic = f"{TOPIC_PREFIX}{code}"
        room = self._rooms.get(topic)
        if room is None or room.closing:
            return False
        room.closing = True
        if room.fixed_write_lock is not None:
            await self._finish_fixed_room_write(self._archive_and_close_fixed(topic, room))
        else:
            await self._archive_chat(room)
            await self._disconnect_room(topic, room)
        return True

    async def _finish_fixed_room_write(self, operation):
        # Disk work and its corresponding relay update must finish together,
        # even if the requesting WebSocket or HTTP client disappears.
        task = asyncio.create_task(operation)
        self._fixed_room_writes.add(task)
        task.add_done_callback(self._fixed_room_write_done)
        return await asyncio.shield(task)

    def _fixed_room_write_done(self, task: asyncio.Task) -> None:
        self._fixed_room_writes.discard(task)
        if not task.cancelled():
            task.exception()

    async def _archive_and_close_fixed(self, topic: str, room: _Room) -> None:
        async with room.fixed_write_lock:
            try:
                if self._chat_store is not None:
                    await self._chat_store.archive(room.chat_key)
            except sqlite3.Error:
                # Keep this generation reserved so a new room cannot inherit
                # the old source after a failed archive.
                room.closing = False
                self._publish_media(topic, room)
                raise
        await self._disconnect_room(topic, room)

    async def _disconnect_room(self, topic: str, room: _Room) -> None:
        room.close_committed = True
        if not room.peers:
            if self._rooms.get(topic) is room:
                del self._rooms[topic]
        else:
            await asyncio.gather(*(
                peer.socket.close(code=ROOM_CLOSED, message=b"room_closed", drain=False)
                for peer in room.peers.values()
            ), return_exceptions=True)

    async def _archive_chat(self, room: _Room) -> None:
        if self._chat_store is not None:
            try:
                await self._chat_store.archive(room.chat_key)
            except sqlite3.Error as error:
                LOGGER.error("Could not archive room chat (%s)", type(error).__name__)

    def admin_moderate(self, code: str, payload: dict) -> str | None:
        topic = f"{TOPIC_PREFIX}{code}"
        room = self._rooms.get(topic)
        if room is None or room.closing:
            return "room_missing"
        return self.voice.moderate_as_admin(topic, payload)

    async def dashboard_chat(self, code: str, before: int | None = None) -> dict | None:
        topic = f"{TOPIC_PREFIX}{code}"
        room = self._rooms.get(topic)
        if room is None or room.closing:
            return None
        if self._chat_store is None:
            return {"messages": [], "before": None}
        page = await self._chat_store.page(room.chat_key, before)
        return page if self._rooms.get(topic) is room and not room.closing else None

    async def dashboard_global_chat(self, before: int | None = None) -> dict:
        if self._chat_store is None:
            return {"messages": [], "before": None}
        return await self._chat_store.global_page(before)

    async def dashboard_live_sources(self, before: int | None = None) -> dict:
        if self._chat_store is None:
            return {"events": [], "before": None}
        return await self._chat_store.live_source_history(before)

    def dashboard_stop_circle(self, code: str, circle_id: str) -> str | None:
        topic = f"{TOPIC_PREFIX}{code}"
        room = self._rooms.get(topic)
        if room is None or room.closing:
            return "room_missing"
        circle = room.circle.round
        if circle is None or circle["id"] != circle_id:
            return "stale_circle"
        self._circle_close(topic, room)
        return None

    async def revoke_admin(self, session: str) -> None:
        await asyncio.gather(*(
            peer.socket.close(code=ADMIN_SESSION_ENDED, message=b"admin_session_ended", drain=False)
            for room in self._rooms.values() for peer in room.peers.values()
            if peer.admin_session == session
        ), return_exceptions=True)

    def room_video_state(self, code: str) -> dict | None:
        room = self._rooms.get(f"{TOPIC_PREFIX}{code}")
        if room is None or room.closing:
            return None
        return {"video": room.media.video, "now": now_ms()}

    async def shutdown(self, _app: web.Application) -> None:
        sockets = self._pending_sockets | self._game_sockets | self._voice_sockets
        await asyncio.gather(
            *(socket.close(code=WSCloseCode.GOING_AWAY) for socket in sockets),
            return_exceptions=True,
        )
        await asyncio.gather(*tuple(self._fixed_room_writes), return_exceptions=True)
        await self.voice.shutdown()

    def _publish_presence(
        self,
        topic: str,
        room: _Room,
        *,
        upsert: dict | None = None,
        remove: str | None = None,
        snapshot_for: _Peer | None = None,
    ) -> None:
        snapshot = delta = None
        peers = room.peers
        for peer in peers.values():
            if "roster_delta" not in peer.capabilities or peer is snapshot_for:
                if snapshot is None:
                    presences = {
                        pid: {"metas": [member.presence]}
                        for pid, member in peers.items()
                        if member.presence is not None
                    }
                    host = presences.get(self.voice.host_id(topic))
                    video = room.media.legacy_vod()
                    if host is not None and video is not None:
                        # The older protocol used the host's presence for late VOD joins.
                        host["metas"] = [{**host["metas"][0], "rv": video}]
                    snapshot = _encode(topic, "presence_state", presences)
                peer.send(snapshot)
            elif peer.presence is not None:
                if delta is None:
                    delta = _encode(topic, "players_delta", {
                        "upserts": [] if upsert is None else [upsert],
                        "removes": [] if remove is None else [remove],
                        "host_id": self.voice.host_id(topic),
                        "count": room.player_count,
                        "max_players": self._max_room_players,
                    })
                peer.send(delta)

    def _can_control_room(self, peer: _Peer, host_id: str | None) -> bool:
        # Presence is established by the relay after joining. A logged-in
        # socket must still have a live session, even if it was elected host.
        if peer.presence is None:
            return False
        if peer.admin_session is not None:
            return self._admin is not None and self._admin.is_active(peer.admin_session)
        return host_id is not None and peer.presence["pid"] == host_id

    def _publish_media(self, topic: str, room: _Room, *, new_peer: _Peer | None = None) -> None:
        peers = (new_peer,) if new_peer is not None else room.peers.values()
        host_id = self.voice.host_id(topic)
        messages = {}
        provider = room.media.video.get("provider") if room.media.video is not None else None
        for peer in peers:
            if peer.presence is None or MEDIA_CAPABILITY not in peer.capabilities:
                continue
            show_video = (
                (provider != "douyu" or DOUYU_CAPABILITY in peer.capabilities)
                and (provider != "youtube" or YOUTUBE_CAPABILITY in peer.capabilities)
            )
            can_control = self._can_control_room(peer, host_id)
            key = (show_video, can_control)
            if key not in messages:
                snapshot = room.media.snapshot(host_id)
                snapshot["can_control"] = can_control
                snapshot["announcement"] = room.announcement
                if not show_video:
                    # Prior clients route all live IDs to Bilibili.
                    snapshot["video"] = None
                messages[key] = _encode(topic, "room_media_state", snapshot)
            peer.send(messages[key])

    async def _set_announcement(self, topic: str, pid: str, peer: _Peer, payload: dict) -> str | None:
        if not self._can_control_room(peer, self.voice.host_id(topic)):
            return "host_only"
        text = payload.get("text")
        previous = payload.get("previous")
        if (
            not isinstance(text, str) or len(text) > MAX_ANNOUNCEMENT_LENGTH
            or any(category(char) in {"Cc", "Cs"} and char not in "\n\r\t" for char in text)
            or ("previous" in payload and not isinstance(previous, str))
        ):
            return "invalid_announcement"
        text = text.replace("\r\n", "\n").replace("\r", "\n").strip()
        room = self._rooms[topic]
        if room.fixed_write_lock is not None:
            return await self._finish_fixed_room_write(self._update_fixed(
                topic, room, pid, peer, announcement=text, previous=previous,
            ))
        return await self._apply_announcement(topic, room, text, previous)

    async def _apply_announcement(self, topic: str, room: _Room, text: str, previous: str | None) -> str | None:
        # Compare against the current value inside the fixed-room write lock.
        if previous is not None and previous != room.announcement:
            return "announcement_changed"
        if text == room.announcement:
            return None
        if room.fixed_name is not None and self._chat_store is not None:
            try:
                await self._chat_store.set_announcement(room.chat_key, topic.removeprefix(TOPIC_PREFIX), text)
            except (sqlite3.Error, ValueError, RuntimeError) as error:
                LOGGER.error("Could not save fixed-room announcement (%s)", type(error).__name__)
                return "announcement_storage_unavailable"
        room.announcement = text
        if not room.closing:
            self._publish_media(topic, room)
        return None

    async def _set_media(self, topic: str, pid: str, peer: _Peer, payload: dict) -> str | None:
        if not self._can_control_room(peer, self.voice.host_id(topic)):
            return "host_only"
        kind = payload.get("kind")
        media = payload.get("media")
        if (
            kind == "video"
            and isinstance(media, dict)
            and (
                (media.get("type") == "live" and media.get("provider") == "douyu" and DOUYU_CAPABILITY not in peer.capabilities)
                or (media.get("provider") == "youtube" and YOUTUBE_CAPABILITY not in peer.capabilities)
            )
        ):
            return "invalid_media"
        room = self._rooms[topic]
        if "media" not in payload:
            return "invalid_media"
        try:
            selected = RoomMedia.prepare(kind, media, self._song_files)
        except ValueError:
            return "invalid_media"
        if kind == "video" and room.fixed_write_lock is not None:
            return await self._finish_fixed_room_write(self._update_fixed(topic, room, pid, peer, selected=selected))
        self._apply_media(topic, room, pid, peer, kind, selected)
        return None

    async def _update_fixed(
        self, topic: str, room: _Room, pid: str, peer: _Peer, *,
        selected: dict | None = None, announcement: str | None = None, previous: str | None = None,
    ) -> str | None:
        async with room.fixed_write_lock:
            if room.closing or self._rooms.get(topic) is not room:
                return "room_closed"
            # Waiting for a previous fixed-room write can outlast the session.
            if (room.peers.get(pid) is not peer or self.voice.is_kicked(topic, pid)
                    or not self._can_control_room(peer, self.voice.host_id(topic))):
                return "host_only"
            if announcement is not None:
                return await self._apply_announcement(topic, room, announcement, previous)
            previous_video = room.media.video
            old_live = previous_video is not None and previous_video["type"] == "live"
            new_live = selected is not None and selected["type"] == "live"
            if (old_live or new_live) and self._chat_store is not None:
                name = peer.presence.get("n")
                actor = name.strip()[:12] if isinstance(name, str) else None
                try:
                    await self._chat_store.set_live_source(
                        room.chat_key, topic.removeprefix(TOPIC_PREFIX),
                        selected.get("provider", "bilibili") if new_live else None,
                        selected["room_id"] if new_live else None,
                        actor or None, now_ms(),
                        "set" if new_live else ("stop" if selected is None else "replace"),
                    )
                except (sqlite3.Error, ValueError, RuntimeError) as error:
                    LOGGER.error("Could not save fixed-room live source (%s)", type(error).__name__)
                    return "live_source_storage_unavailable"
            self._apply_media(topic, room, pid, peer, "video", selected)
        return None

    def _apply_media(
        self, topic: str, room: _Room, pid: str, peer: _Peer, kind: str, selected: dict | None,
    ) -> None:
        room.media.apply(kind, selected)
        if room.closing:
            return
        self._publish_media(topic, room)

        video = room.media.legacy_vod() if kind == "video" else None
        if video is not None:
            action = None
            for other in room.peers.values():
                if other is not peer and MEDIA_CAPABILITY not in other.capabilities:
                    if action is None:
                        action = _Action.encode(topic, {
                            **video, "dm": int(video["dm"]), "k": "vs", "f": pid,
                            "by": peer.presence.get("n", ""), "cd": max(1, video["at"] - now_ms()),
                        })
                    other.send_action(action)

    # --- 開圈 (circle) authoritative state ---------------------------------
    # The browser keeps rendering the ring, NPCs and seats; this process keeps
    # the single copy of the session so two openers can never fork a circle and
    # late joiners or reconnects get one snapshot instead of a client race.

    def _circle_send(self, topic: str, room: _Room, payload: dict, *, only: _Peer | None = None) -> None:
        action = _Action.encode(topic, payload)
        peers = (only,) if only is not None else room.peers.values()
        for peer in peers:
            if peer is not None and peer.presence is not None:
                peer.send_action(action)

    def _circle_publish(self, topic: str, room: _Room, *, only: _Peer | None = None) -> None:
        round_state = room.circle.round
        if round_state is not None:
            self._circle_send(
                topic, room, {"f": "server", "k": "cstate", "round": round_state, "now": now_ms()}, only=only,
            )

    def _circle_deny(self, topic: str, room: _Room, peer: _Peer, reason: str, request) -> None:
        self._circle_send(
            topic, room,
            {"f": "server", "k": "cdeny", "reason": reason, "request": request if isinstance(request, str) else ""},
            only=peer,
        )

    def _circle_commit(self, topic: str, room: _Room, round_state: dict, request: str | None) -> None:
        circle = room.circle
        circle.rev += 1
        round_state["rev"] = circle.rev
        round_state["by"] = "server"
        if request is not None:
            acks = [ack for ack in (round_state.get("acks") or []) if ack != request]
            round_state["acks"] = (acks + [request])[-CIRCLE_ACK_LIMIT:]
            circle.requests[request] = circle.rev
            while len(circle.requests) > CIRCLE_REQUEST_MEMORY:
                circle.requests.pop(next(iter(circle.requests)))
        circle.round = round_state
        self._circle_publish(topic, room)

    def _circle_close(self, topic: str, room: _Room, request: str | None = None) -> None:
        # A closed round keeps only the fields the browser protocol allows
        # without an id, so it also survives the presence schema check.
        room.circle.last_motion_src_at = -math.inf
        self._circle_commit(
            topic, room, {"id": None, "rev": room.circle.rev, "by": "server", "acks": list(room.circle.round.get("acks") or []) if room.circle.round else []}, request
        )

    def _circle_next_owner(self, room: _Room, members: list[str]) -> str:
        # Peer order is join order, the same order the client uses for seats
        # and for circle ownership handoff.
        for pid in room.peers:
            if pid in members:
                return pid
        return members[0] if members else ""

    def _circle_replace_members(
        self, topic: str, room: _Room, round_state: dict, members: list[str], walking: list[str], request: str | None,
    ) -> None:
        if not members:
            self._circle_close(topic, room, request)
            return
        updated = {**round_state, "members": members, "walking": walking}
        wall = round_state.get("wall")
        if wall is not None:
            now = now_ms()
            duration = rules.wall_scatter_ms(round_state, now)
            updated["wall"] = {**wall, "members": [
                {**member, "leftAt": max(now, member["at"]), "returnMs": duration}
                if member["pid"] not in members and member["leftAt"] is None else member
                for member in wall["members"]
            ]}
        sway = round_state.get("sway")
        if sway is not None:
            updated["sway"] = (
                {**sway, **{key: [m for m in sway[key] if m in members] for key in ("yes", "arrivals")}}
                if sway["owner"] in members else None
            )
        if round_state.get("owner") not in members:
            owner = self._circle_next_owner(room, members)
            room.circle.last_motion_src_at = -math.inf
            updated.update({
                "owner": owner,
                "walking": [member for member in walking if member != owner],
                "runOwner": owner,
                "run": None,
                "baseline": 0,
            })
        self._circle_commit(topic, room, updated, request)

    def _circle_drop(self, topic: str, room: _Room, pid: str) -> None:
        round_state = room.circle.round
        if not round_state or round_state.get("id") is None or pid not in (round_state.get("members") or []):
            return
        members = [member for member in round_state["members"] if member != pid]
        walking = [member for member in (round_state.get("walking") or []) if member != pid]
        self._circle_replace_members(topic, room, round_state, members, walking, None)

    def _circle_observe_motion(self, topic: str, room: _Room, pid: str, motion: dict, src_at: float) -> None:
        round_state = room.circle.round
        if not round_state or round_state.get("owner") != pid:
            return
        if motion.get("circleId") != round_state.get("id") or not rules.motion(motion):
            return
        if src_at <= room.circle.last_motion_src_at:
            return
        room.circle.last_motion_src_at = src_at
        round_state["run"] = motion.copy()
        round_state["runOwner"] = pid
        round_state["baseline"] = motion["at"]

    def _circle_intent(self, topic: str, room: _Room, peer: _Peer, pid: str, act: dict) -> None:
        request = act.get("request")
        op = act.get("op")
        if not rules.identifier(request) or not isinstance(op, str) or op not in CIRCLE_OPS:
            self._circle_deny(topic, room, peer, "invalid_intent", request)
            return
        if request in room.circle.requests:
            # Same intent retried after a lost frame: answer without committing.
            self._circle_publish(topic, room, only=peer)
            return
        round_state = room.circle.round
        if op == "open":
            if round_state is not None and round_state.get("id"):
                if round_state.get("owner") == pid:
                    self._circle_publish(topic, room, only=peer)
                else:
                    self._circle_deny(topic, room, peer, "circle_exists", request)
                return
            name = act.get("name")
            clean_name = name.strip()[:24] if isinstance(name, str) else ""
            room.circle.last_motion_src_at = -math.inf
            self._circle_commit(topic, room, {
                "id": request,
                "owner": pid,
                "name": clean_name or pid[:24],
                "members": [pid],
                "walking": [],
                "count": 0,
                "spawns": [],
                "arrivals": [],
                "run": None,
                "runOwner": pid,
                "baseline": 0,
                "acks": [],
            }, request)
            return
        if round_state is None or round_state.get("id") is None or round_state.get("id") != act.get("id"):
            self._circle_deny(topic, room, peer, "stale_circle", request)
            return
        members = list(round_state.get("members") or [])
        if op in {"wallStart", "wallStop", "wallJoin", "wallLeave"}:
            seated = [member for member in members if member not in round_state["walking"]]
            if pid not in seated:
                self._circle_deny(topic, room, peer, "not_member", request)
                return
            if op in {"wallStart", "wallStop"} and pid != round_state["owner"]:
                self._circle_deny(topic, room, peer, "not_owner", request)
                return
            wall = round_state.get("wall")
            now = now_ms()
            active = wall is not None and (wall["stopAt"] is None or now < wall["stopAt"] + wall["scatterMs"])
            if op == "wallStart":
                if len(seated) + round_state["count"] < 2:
                    self._circle_deny(topic, room, peer, "wall_empty", request)
                    return
                if not active:
                    wall = {"id": request, "at": now, "stopAt": None, "scatterMs": None,
                            "members": [{"pid": pid, "at": now, "slotAt": now, "leftAt": None, "returnMs": None}]}
            elif active and wall["id"] == act.get("wallId"):
                now = max(now, wall["at"])
                if op == "wallStop" and wall["stopAt"] is None:
                    wall = {**wall, "stopAt": now, "scatterMs": rules.wall_scatter_ms(round_state, now)}
                elif op in {"wallJoin", "wallLeave"}:
                    roster = list(wall["members"])
                    index = next((i for i, member in enumerate(roster) if member["pid"] == pid), None)
                    entry = roster[index] if index is not None else None
                    if op == "wallJoin" and wall["stopAt"] is None and (entry is None or entry["leftAt"] is not None):
                        if index is None:
                            index = next((i for i, member in enumerate(roster) if member["pid"] not in members), None)
                        slot_at = roster[index]["slotAt"] if index is not None else now
                        new_entry = {"pid": pid, "at": max(now, slot_at), "slotAt": slot_at,
                                     "leftAt": None, "returnMs": None}
                        if index is None:
                            roster.append(new_entry)
                        else:
                            roster[index] = new_entry
                        wall = {**wall, "members": roster}
                    elif op == "wallLeave" and entry is not None and entry["leftAt"] is None:
                        roster[index] = {**entry, "leftAt": max(now, entry["at"]),
                                         "returnMs": rules.wall_scatter_ms(round_state, now)}
                        wall = {**wall, "members": roster}
            self._circle_commit(topic, room, {**round_state, "wall": wall}, request)
            return
        if op.startswith("sway"):
            if pid not in members or pid in (round_state.get("walking") or []):
                self._circle_deny(topic, room, peer, "not_member", request)
                return
            sway = round_state.get("sway")
            now = now_ms()
            if sway and sway["until"] <= now:
                sway = None
            if op in {"swayStart","swayTap"} and (not sway or sway["owner"] == pid):
                sway = rules.sway_tap(sway, pid, now)
            elif sway:
                if op == "swayStop" and sway["owner"] == pid:
                    sway = None
                elif op == "swayJoin" and pid not in sway["yes"]:
                    sway = {**sway, "yes": [*sway["yes"], pid]}
                elif op == "swayLeave" and sway["owner"] != pid:
                    sway = {**sway, "yes": [m for m in sway["yes"] if m != pid]}
            self._circle_commit(topic, room, {**round_state, "sway": sway}, request)
            return
        if op == "add":
            if round_state.get("owner") != pid:
                self._circle_deny(topic, room, peer, "not_owner", request)
                return
            if round_state.get("count", 0) >= CIRCLE_MAX:
                self._circle_deny(topic, room, peer, "circle_full", request)
                return
            arrival = act.get("arrival")
            if arrival is not None and not rules.arrival(arrival):
                self._circle_deny(topic, room, peer, "invalid_intent", request)
                return
            spawns = list(round_state.get("spawns") or [])
            at = max(now_ms() + 115, (spawns[-1] + 240) if spawns else 0)
            arrivals = list(round_state.get("arrivals") or [])
            if arrival is not None:
                duration = max(1, arrival["finish"] - arrival["at"])
                finish = at + duration
                if not rules.number(finish):
                    self._circle_deny(topic, room, peer, "invalid_intent", request)
                    return
                arrivals.append({
                    "at": at,
                    "angle": arrival["angle"],
                    "x": arrival["x"],
                    "z": arrival["z"],
                    "distance": arrival["distance"],
                    "finish": finish,
                })
            else:
                arrivals.append(None)
            self._circle_commit(topic, room, {
                **round_state, "count": round_state.get("count", 0) + 1,
                "spawns": [*spawns, at], "arrivals": arrivals,
            }, request)
            return
        if op == "join":
            if pid in members:
                self._circle_publish(topic, room, only=peer)
                return
            walking = list(round_state.get("walking") or [])
            if act.get("walk") is True and pid not in walking:
                walking.append(pid)
            sway = round_state.get("sway")
            if sway and sway["until"] > now_ms():
                sway = {**sway, "yes": [*sway["yes"], pid], "arrivals": [*sway["arrivals"], pid]}
            self._circle_commit(topic, room, {
                **round_state, "members": [*members, pid], "walking": walking, "sway": sway,
            }, request)
            return
        if op == "arrived":
            if pid not in members:
                self._circle_deny(topic, room, peer, "not_member", request)
                return
            walking = list(round_state.get("walking") or [])
            if pid not in walking:
                self._circle_publish(topic, room, only=peer)
                return
            self._circle_commit(topic, room, {**round_state, "walking": [member for member in walking if member != pid]}, request)
            return
        if op == "leave":
            if pid not in members:
                self._circle_publish(topic, room, only=peer)
                return
            walking = [member for member in (round_state.get("walking") or []) if member != pid]
            self._circle_replace_members(topic, room, round_state, [m for m in members if m != pid], walking, request)
            return
        if op == "dissolve":
            if round_state.get("owner") != pid:
                self._circle_deny(topic, room, peer, "not_owner", request)
                return
            self._circle_close(topic, room, request)

    async def _dispatch(self, topic: str, pid: str, peer: _Peer, packet: dict, received: int) -> bool:
        ref = packet.get("ref")
        if packet.get("topic") == "phoenix" and packet.get("event") == "heartbeat":
            if isinstance(ref, str) and len(ref) <= 32:
                peer.clock_reply("phoenix", ref, received)
                # A missed stop must also converge when there are no more media changes.
                payload = packet.get("payload")
                revision = payload.get("media_revision") if isinstance(payload, dict) else None
                if (type(revision) is int and revision >= 0
                        and peer.presence is not None and MEDIA_CAPABILITY in peer.capabilities):
                    room = self._rooms.get(topic)
                    if (room is not None and not room.closing and room.peers.get(pid) is peer
                            and revision < room.media.revision and not self.voice.is_kicked(topic, pid)):
                        self._publish_media(topic, room, new_peer=peer)
            return True
        if packet.get("topic") != topic or self.voice.is_kicked(topic, pid):
            return True

        event = packet.get("event")
        if event == "phx_leave":
            return False

        payload = packet.get("payload")
        if not isinstance(payload, dict):
            return True
        if event == "moderate" and VOICE_CAPABILITY in peer.capabilities:
            reason = self.voice.moderate(topic, pid, payload)
            if isinstance(ref, str) and len(ref) <= 32:
                peer.send(_reply(topic, ref, reason))
            return True
        if event in ("room_media", "room_announcement") and MEDIA_CAPABILITY in peer.capabilities:
            update = self._set_announcement if event == "room_announcement" else self._set_media
            reason = await update(topic, pid, peer, payload)
            if isinstance(ref, str) and len(ref) <= 32:
                peer.send(_reply(topic, ref, reason))
            return True
        data = payload.get("payload")
        if not isinstance(data, dict):
            return True

        room = self._rooms[topic]
        if event == "presence" and payload.get("event") == "track":
            presence = {key: value for key, value in data.items() if key != "rv"}
            presence["pid"] = pid
            if pid not in room.seq:
                room.seq[pid] = room.next_seq
                room.next_seq += 1
            presence["seq"] = room.seq[pid]
            if not rules.valid_presence(presence, peer.capabilities):
                return True
            if isinstance(presence.get("motion"), dict):
                presence["motion"] = peer.normalize_motion(presence["motion"], received)
            if peer.presence != presence:
                first_track = peer.presence is None
                peer.presence = presence
                if first_track:
                    self.voice.player_joined(topic, pid)
                self._publish_presence(
                    topic, room, upsert=presence, snapshot_for=peer if first_track else None,
                )
                if first_track:
                    new_peer = None if self.voice.host_id(topic) == pid else peer
                    self._publish_media(topic, room, new_peer=new_peer)
                    self._circle_publish(topic, room, only=peer)
        elif event == "broadcast" and payload.get("event") == "act" and peer.presence is not None:
            action = data.get("k")
            if action == "cdeny":
                # Denials are server-only; never relay spoofed cdeny frames.
                return True
            if CIRCLE_AUTH_CAPABILITY in peer.capabilities and action == "cintent":
                self._circle_intent(topic, room, peer, pid, data)
                return True
            if action == "cstate" and (
                CIRCLE_AUTH_CAPABILITY in peer.capabilities
                or any(CIRCLE_AUTH_CAPABILITY in member.capabilities for member in room.peers.values())
            ):
                # Authoritative rooms trust the relay; ignore client snapshots
                # so a stale or forged round can never overwrite the room.
                return True
            if action == "wmotion":
                if not (peer.capabilities & CIRCLE_CAPABILITIES):
                    return True
                motion = data.get("motion")
                if not isinstance(motion, dict) or not rules.motion(motion):
                    return True
                src_at = motion["at"]
                if src_at <= peer.last_motion_source_at:
                    return True
                if not rules.valid_action(data, peer.capabilities):
                    return True
                rebased_motion = peer.normalize_motion(motion, received)
                if rebased_motion is None:
                    return True
                # Late joiners can arrive before the sender's debounced presence update.
                peer.presence["motion"] = rebased_motion
                self._circle_observe_motion(topic, room, pid, rebased_motion, src_at)
                data = {**data, "snow": received, "sourceAt": src_at, "motion": rebased_motion}
            if isinstance(action, str) and 0 < len(action) <= 16 and rules.valid_action(data, peer.capabilities):
                if "at" in data and action not in ("wmotion", "cstate", "crecover", "cintent"):
                    at = data["at"]
                    data["at"] = at if (CLOCK_CAPABILITY in peer.capabilities and rules.number(at)
                                        and received - 1000 <= at <= received) else received
                if action == "vs":
                    reason = await self._set_media(topic, pid, peer, {"kind": "video", "media": {
                        "type": "vod", "bv": data.get("bv"), "p": data.get("p", 1),
                        "sec": data.get("sec", 0), "dm": data.get("dm") in (True, 1),
                        "delay": data.get("cd", 3000),
                    }})
                    if reason is not None and isinstance(ref, str) and len(ref) <= 32:
                        peer.send(_reply(topic, ref, reason))
                    return True
                if action == "vcd" and not self._can_control_room(peer, self.voice.host_id(topic)):
                    if isinstance(ref, str) and len(ref) <= 32:
                        peer.send(_reply(topic, ref, "host_only"))
                    return True
                if action == "ph":
                    flash = data.get("v")
                    if type(flash) is not int or flash not in (0, 1):
                        return True
                    if flash:
                        now = asyncio.get_running_loop().time()
                        if now - peer.last_photo_flash < 1:
                            return True
                        peer.last_photo_flash = now
                if action == "msg":
                    if self.voice.chat_muted(topic, pid):
                        if isinstance(ref, str) and len(ref) <= 32:
                            peer.send(_reply(topic, ref, "chat_muted"))
                        return True
                    text = data.get("m")
                    if not isinstance(text, str) or not text.strip():
                        return True
                    text = text.strip()[:100]
                    name = str(peer.presence.get("n") or "")[:12]
                    if self._chat_store is not None:
                        try:
                            await self._chat_store.append(
                                room.chat_key, topic.removeprefix(TOPIC_PREFIX),
                                room.fixed_name is not None, name, text, now_ms(),
                            )
                        except (sqlite3.Error, ValueError) as error:
                            LOGGER.error("Could not save room chat (%s)", type(error).__name__)
                            if isinstance(ref, str) and len(ref) <= 32:
                                peer.send(_reply(topic, ref, "chat_storage_unavailable"))
                            return True
                    if room.closing:
                        return True
                    data = {**data, "m": text, "n": name}
                message = _Action.encode(topic, {**data, "f": pid})
                room.broadcast_action(peer, message)
                # Acknowledge acceptance after persistence and broadcast enqueue.
                # Older clients expect no reply for successful chat messages.
                if action == "msg" and "chat_ack" in peer.capabilities and isinstance(ref, str) and len(ref) <= 32:
                    peer.send(_reply(topic, ref))
        return True

    async def _leave(self, topic: str, pid: str) -> None:
        room = self._rooms[topic]
        peer = room.peers.pop(pid)
        room.seq.pop(pid, None)
        was_host = self.voice.host_id(topic) == pid
        self.voice.player_left(topic, pid)
        self._circle_drop(topic, room, pid)
        if not room.peers:
            if room.action_flush is not None:
                room.action_flush.cancel()
            room.action_flush = None
            if room.fixed_name is None or room.close_committed:
                del self._rooms[topic]
                if not room.closing:
                    await self._archive_chat(room)
        elif peer.presence is not None:
            self._publish_presence(topic, room, remove=pid)
            if was_host and not room.closing:
                self._publish_media(topic, room)

    async def handle(self, request: web.Request) -> web.WebSocketResponse:
        if not _same_origin(request):
            raise web.HTTPForbidden()
        active_connections = len(self._pending_sockets) + len(self._game_sockets) + len(self._voice_sockets)
        if active_connections >= 2 * MAX_CONNECTIONS or len(self._pending_sockets) >= MAX_CONNECTIONS:
            raise web.HTTPServiceUnavailable()

        socket = web.WebSocketResponse(
            heartbeat=20, receive_timeout=60, timeout=3, max_msg_size=MAX_FRAME_BYTES, compress=False
        )
        pool = self._pending_sockets
        pool.add(socket)
        try:
            await socket.prepare(request)
            hello = await asyncio.wait_for(socket.receive(), JOIN_TIMEOUT)
            joined_at = now_ms()
            if hello.type != WSMsgType.TEXT:
                return socket

            join = _decode(hello.data)
            if not join:
                return socket
            if join.get("event") == "voice_join":
                if len(self._voice_sockets) >= MAX_CONNECTIONS:
                    return socket
                pool.remove(socket)
                pool = self._voice_sockets
                pool.add(socket)
                await self.voice.handle(socket, join)
                return socket
            if join.get("event") != "phx_join":
                return socket
            topic = join.get("topic")
            ref = join.get("ref")
            payload = join.get("payload")
            config = payload.get("config") if isinstance(payload, dict) else None
            presence = config.get("presence") if isinstance(config, dict) else None
            pid = presence.get("key") if isinstance(presence, dict) else None
            if not isinstance(ref, str) or len(ref) > 32:
                return socket
            if (
                not isinstance(topic, str)
                or not topic.startswith(TOPIC_PREFIX)
                or not ROOM_CODE.fullmatch(topic[len(TOPIC_PREFIX):])
                or not isinstance(pid, str)
                or pid == "server"
                or not PLAYER_ID.fullmatch(pid)
            ):
                reply_topic = topic if isinstance(topic, str) and len(topic) <= 64 else ""
                await socket.send_frame(_reply(reply_topic, ref, "invalid_join"), WSMsgType.TEXT)
                return socket

            if len(self._game_sockets) >= MAX_CONNECTIONS:
                await socket.send_frame(_reply(topic, ref, "server_full"), WSMsgType.TEXT)
                return socket
            if self.voice.is_kicked(topic, pid):
                await socket.send_frame(_reply(topic, ref, "room_kicked"), WSMsgType.TEXT)
                return socket

            room = self._rooms.get(topic)
            persistent = room is not None and room.fixed_name is not None
            empty_ephemeral = not persistent and (room is None or not room.player_count)
            if (room is not None and room.closing) or (payload.get("join_existing") is True and empty_ephemeral):
                await socket.send_frame(_reply(topic, ref, "room_closed"), WSMsgType.TEXT)
                return socket
            if room is None:
                room = self._rooms[topic] = _Room()
            if pid in room.peers:
                await socket.send_frame(_reply(topic, ref, "player_in_use"), WSMsgType.TEXT)
                return socket
            if len(room.peers) >= self._max_room_players:
                await socket.send_frame(_reply(topic, ref, "room_full"), WSMsgType.TEXT)
                return socket

            requested = payload.get("capabilities")
            capabilities = frozenset(
                value for value in requested if isinstance(value, str) and value in CAPABILITIES
            ) if isinstance(requested, list) else frozenset()
            batch_prefix = None
            if "action_batch" in capabilities:
                batch_prefix = _room_frame_prefix(topic, b"player_actions") + b',"payload":{"actions":['

            pool.remove(socket)
            pool = self._game_sockets
            pool.add(socket)
            admin_session = self._admin.session(request) if self._admin is not None else None
            peer = _Peer(
                socket, request.transport, capabilities=capabilities, batch_prefix=batch_prefix,
                admin_session=admin_session,
            )
            room.peers[pid] = peer
            voice_ticket = self.voice.register(
                topic, pid,
                notify=lambda event, data: peer.send(_encode(topic, event, data)),
                close_game=lambda: socket.close(code=KICKED_CODE, message=b"kicked"),
                voice_enabled=VOICE_CAPABILITY in capabilities,
                fixed=persistent,
                admin=admin_session is not None,
            )
            writer = asyncio.create_task(peer.write_messages())
            try:
                peer.clock_reply(
                    topic, ref, joined_at, max_players=self._max_room_players,
                    capabilities=capabilities, voice_ticket=voice_ticket, persistent=persistent,
                )
                loop = asyncio.get_running_loop()
                track_deadline = loop.time() + JOIN_TIMEOUT
                batch_reads = 0
                while not socket.closed:
                    if peer.presence is None:
                        message = await asyncio.wait_for(socket.receive(), track_deadline - loop.time())
                    else:
                        message = await socket.receive()
                    received = now_ms()
                    if message.type != WSMsgType.TEXT:
                        break
                    if room.closing:
                        await socket.close(code=ROOM_CLOSED, message=b"room_closed", drain=False)
                        break
                    if admin_session is not None and not self._admin.is_active(admin_session):
                        await socket.close(code=ADMIN_SESSION_ENDED, message=b"admin_session_ended", drain=False)
                        break
                    packet = _decode(message.data)
                    if packet is not None and not await self._dispatch(topic, pid, peer, packet, received):
                        break
                    batch_reads += 1
                    if batch_reads == READ_BURST:
                        batch_reads = 0
                        await asyncio.sleep(0)
            finally:
                writer.cancel()
                try:
                    await self._leave(topic, pid)
                finally:
                    await asyncio.gather(writer, return_exceptions=True)
        except (OSError, TimeoutError):
            pass
        finally:
            pool.discard(socket)
            if socket.prepared and not socket.closed:
                await socket.close()
        return socket
