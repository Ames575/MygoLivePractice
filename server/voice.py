"""Room-owned moderation and bounded live voice forwarding."""

import asyncio
import json
import secrets
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field

from aiohttp import WSCloseCode, WSMsgType, web


VOICE_CAPABILITY = "voice_v1"
KICKED_CODE = 4003
VOICE_FRAME_BYTES = 324  # 640 mono samples at 16 kHz (40 ms), with an IMA ADPCM header.
MAX_ACTIVE_SPEAKERS = 8
SPEAKER_IDLE_SECONDS = 0.25
MAX_MODERATION_RECORDS = 256
MEDIA_RATE = 35
MEDIA_BURST = 16


@dataclass(slots=True)
class _Restriction:
    muted: bool = False
    mic_locked: bool = False
    kicked: bool = False


@dataclass(slots=True)
class _Room:
    members: dict[str, "_Member"] = field(default_factory=dict)
    players: dict[str, "_Member"] = field(default_factory=dict)
    restrictions: dict[str, _Restriction] = field(default_factory=dict)
    listeners: dict[str, "_VoiceConnection"] = field(default_factory=dict)
    speakers: dict[str, float] = field(default_factory=dict)

    @property
    def host_id(self) -> str | None:
        return next(iter(self.players), None)


@dataclass(slots=True)
class _Member:
    room: _Room
    pid: str
    prefix: bytes
    notify: Callable[[str, dict], None]
    close_game: Callable[[], Awaitable[bool]]
    ticket: str | None = None
    voice: "_VoiceConnection | None" = None


@dataclass(slots=True)
class _VoiceConnection:
    member: _Member
    socket: web.WebSocketResponse
    last_packet: float
    outgoing: asyncio.Queue[tuple["_VoiceConnection", bytes]] = field(
        default_factory=lambda: asyncio.Queue(maxsize=8)
    )
    mic: bool = False
    listening: bool = False
    tokens: float = MEDIA_BURST
    next_busy_notice: float = 0

    def admit(self, now: float) -> bool:
        self.tokens = min(MEDIA_BURST, self.tokens + (now - self.last_packet) * MEDIA_RATE)
        self.last_packet = now
        if self.tokens < 1:
            return False
        self.tokens -= 1
        return True

    def clear_queue(self) -> None:
        while not self.outgoing.empty():
            self.outgoing.get_nowait()

    def send(self, source: "_VoiceConnection", packet: bytes) -> None:
        if self.outgoing.full():
            self.outgoing.get_nowait()
        self.outgoing.put_nowait((source, packet))

    async def write_messages(self) -> None:
        try:
            while True:
                source, packet = await self.outgoing.get()
                if self.listening and source.mic and source.member.voice is source:
                    async with asyncio.timeout(2):
                        await self.socket.send_bytes(packet)
        except (OSError, TimeoutError):
            await self.socket.close(code=WSCloseCode.GOING_AWAY, drain=False)


class VoiceRelay:
    def __init__(self) -> None:
        self._rooms: dict[str, _Room] = {}
        self._tickets: dict[str, _Member] = {}
        self._closing: set[asyncio.Task] = set()

    def register(
        self,
        topic: str,
        pid: str,
        *,
        notify: Callable[[str, dict], None],
        close_game: Callable[[], Awaitable[bool]],
        voice_enabled: bool,
    ) -> str | None:
        room = self._rooms.setdefault(topic, _Room())
        encoded_id = pid.encode("ascii")
        member = _Member(room, pid, bytes([len(encoded_id)]) + encoded_id, notify, close_game)
        room.members[pid] = member
        if voice_enabled:
            member.ticket = secrets.token_hex(24)
            self._tickets[member.ticket] = member
        return member.ticket

    def player_joined(self, topic: str, pid: str) -> None:
        room = self._rooms[topic]
        member = room.members[pid]
        room.players[pid] = member
        if room.host_id == pid:
            room.restrictions.pop(pid, None)
            self._publish(room)
        elif pid in room.restrictions:
            self._publish(room)
        elif member.ticket is not None:
            member.notify("room_moderation", self._state(room))

    def player_left(self, topic: str, pid: str) -> None:
        room = self._rooms[topic]
        was_host = room.host_id == pid
        member = room.members.pop(pid)
        tracked = room.players.pop(pid, None) is not None
        if member.ticket is not None:
            self._tickets.pop(member.ticket, None)
        self._disconnect_voice(member)
        if not room.members:
            del self._rooms[topic]
        elif was_host:
            if room.host_id is not None:
                room.restrictions.pop(room.host_id, None)
            self._publish(room)
        elif tracked and pid in room.restrictions:
            self._publish(room)

    def host_id(self, topic: str) -> str | None:
        room = self._rooms.get(topic)
        return room.host_id if room else None

    def is_kicked(self, topic: str, pid: str) -> bool:
        room = self._rooms.get(topic)
        restriction = room.restrictions.get(pid) if room else None
        return restriction is not None and restriction.kicked

    def chat_muted(self, topic: str, pid: str) -> bool:
        restriction = self._rooms[topic].restrictions.get(pid)
        return restriction is not None and restriction.muted

    def moderate(self, topic: str, actor: str, payload: dict) -> str | None:
        room = self._rooms[topic]
        if room.host_id != actor:
            return "host_only"
        pid = payload.get("pid")
        action = payload.get("action")
        if (
            not isinstance(pid, str)
            or pid == actor
            or pid not in room.players
            or action not in ("kick", "mute", "unmute", "mic_off", "mic_allow")
            or self.is_kicked(topic, pid)
        ):
            return "invalid_moderation"

        restriction = room.restrictions.get(pid)
        if restriction is None:
            if action in ("unmute", "mic_allow"):
                return None
            if len(room.restrictions) >= MAX_MODERATION_RECORDS:
                return "moderation_limit"
            restriction = room.restrictions[pid] = _Restriction()

        member = room.players[pid]
        if action == "kick":
            restriction.kicked = True
            self._disconnect_voice(member)
            if member.ticket is not None:
                member.notify("room_kicked", {})
            self._schedule_close(member.close_game())
        elif action in ("mute", "unmute"):
            restriction.muted = action == "mute"
        else:
            restriction.mic_locked = action == "mic_off"
            if restriction.mic_locked and member.voice is not None:
                self._stop_mic(member.voice)

        if not (restriction.muted or restriction.mic_locked or restriction.kicked):
            del room.restrictions[pid]
        self._publish(room)
        return None

    async def shutdown(self) -> None:
        await asyncio.gather(*tuple(self._closing), return_exceptions=True)

    @staticmethod
    def _state(room: _Room) -> dict:
        restrictions = {
            pid: {"muted": restriction.muted, "mic_locked": restriction.mic_locked}
            for pid, restriction in room.restrictions.items()
            if pid in room.players and (restriction.muted or restriction.mic_locked)
        }
        return {"host_id": room.host_id, "members": restrictions}

    def _publish(self, room: _Room) -> None:
        state = self._state(room)
        for pid, member in room.players.items():
            restriction = room.restrictions.get(pid)
            if member.ticket is not None and not (restriction and restriction.kicked):
                member.notify("room_moderation", state)

    def _schedule_close(self, close: Awaitable[bool]) -> None:
        async def close_safely() -> None:
            try:
                await close
            except (OSError, TimeoutError):
                pass

        task = asyncio.create_task(close_safely())
        self._closing.add(task)
        task.add_done_callback(self._closing.discard)

    @staticmethod
    def _stop_mic(connection: _VoiceConnection) -> None:
        connection.mic = False
        connection.member.room.speakers.pop(connection.member.pid, None)

    def _detach(self, connection: _VoiceConnection) -> None:
        member = connection.member
        if member.voice is connection:
            member.voice = None
            member.room.listeners.pop(member.pid, None)
            self._stop_mic(connection)
            connection.listening = False
            connection.clear_queue()

    def _disconnect_voice(self, member: _Member) -> None:
        connection = member.voice
        if connection is not None:
            self._detach(connection)
            self._schedule_close(connection.socket.close(code=WSCloseCode.GOING_AWAY, drain=False))

    def _set_controls(self, connection: _VoiceConnection, message: str) -> None:
        try:
            data = json.loads(message)
        except (ValueError, RecursionError):
            return
        if not isinstance(data, dict) or data.get("event") != "voice_settings":
            return
        payload = data.get("payload")
        if not isinstance(payload, dict):
            return
        mic = payload.get("mic")
        listening = payload.get("listening")
        if not isinstance(mic, bool) or not isinstance(listening, bool):
            return

        member = connection.member
        room = member.room
        restriction = room.restrictions.get(member.pid)
        if mic and not (restriction and restriction.mic_locked):
            connection.mic = True
        else:
            self._stop_mic(connection)
        connection.listening = listening
        if listening:
            room.listeners[member.pid] = connection
        else:
            room.listeners.pop(member.pid, None)
            connection.clear_queue()

    async def _relay_frame(self, connection: _VoiceConnection, audio: bytes, now: float) -> None:
        if not connection.mic or len(audio) != VOICE_FRAME_BYTES or audio[2] > 88 or audio[3] != 0:
            return
        member = connection.member
        room = member.room
        if not room.listeners or (len(room.listeners) == 1 and connection.listening):
            return
        speakers = room.speakers
        for pid, last_frame in tuple(speakers.items()):
            if now - last_frame > SPEAKER_IDLE_SECONDS:
                del speakers[pid]
        if member.pid not in speakers and len(speakers) >= MAX_ACTIVE_SPEAKERS:
            if now >= connection.next_busy_notice:
                connection.next_busy_notice = now + 2
                async with asyncio.timeout(2):
                    await connection.socket.send_json({"event": "voice_error", "reason": "voice_busy"})
            return

        speakers[member.pid] = now
        packet = member.prefix + audio
        for pid, target in room.listeners.items():
            if pid != member.pid:
                target.send(connection, packet)

    async def handle(self, socket: web.WebSocketResponse, join: dict) -> None:
        payload = join.get("payload")
        ticket = payload.get("ticket") if isinstance(payload, dict) else None
        member = self._tickets.get(ticket) if isinstance(ticket, str) else None
        if member is None or member.pid not in member.room.players:
            await socket.send_json({"event": "voice_error", "reason": "invalid_voice_ticket"})
            return
        restriction = member.room.restrictions.get(member.pid)
        if restriction is not None and restriction.kicked:
            await socket.send_json({"event": "voice_error", "reason": "invalid_voice_ticket"})
            return
        if member.voice is not None:
            await socket.send_json({"event": "voice_error", "reason": "voice_in_use"})
            return

        loop = asyncio.get_running_loop()
        connection = _VoiceConnection(member, socket, loop.time())
        member.voice = connection
        writer = asyncio.create_task(connection.write_messages())
        try:
            await socket.send_json({"event": "voice_ready"})
            async for message in socket:
                if member.voice is not connection:
                    break
                now = loop.time()
                if not connection.admit(now):
                    await socket.close(code=WSCloseCode.POLICY_VIOLATION, drain=False)
                    break
                if message.type == WSMsgType.TEXT:
                    self._set_controls(connection, message.data)
                elif message.type == WSMsgType.BINARY:
                    await self._relay_frame(connection, message.data, now)
        finally:
            self._detach(connection)
            writer.cancel()
            await asyncio.gather(writer, return_exceptions=True)
