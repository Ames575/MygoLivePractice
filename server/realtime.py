"""Relay the room protocol used by the browser's multiplayer mode."""

import asyncio
import json
import math
import re
from dataclasses import dataclass, field
from urllib.parse import urlsplit

from aiohttp import WSCloseCode, WSMsgType, web

ROOM_CODE = re.compile(r"[a-z0-9]{4,12}")
PLAYER_ID = re.compile(r"[A-Za-z0-9_-]{1,48}")
TOPIC_PREFIX = "realtime:live_room_"
DEFAULT_MAX_ROOM_PLAYERS = 20
MAX_CONNECTIONS = 256
MAX_FRAME_BYTES = 8 * 1024
MAX_PRESENCE_BYTES = 1024
JOIN_TIMEOUT = 10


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


def _finite_float(value: str) -> float:
    number = float(value)
    if not math.isfinite(number):
        raise ValueError("expected a finite JSON number")
    return number


def _decode(message: str) -> dict | None:
    try:
        data = json.loads(message, parse_float=_finite_float, parse_constant=_finite_float)
    except (ValueError, RecursionError):
        return None
    return data if isinstance(data, dict) else None


def _encode(topic: str, event: str, payload: dict, ref: str | None = None) -> str:
    return json.dumps(
        {"topic": topic, "event": event, "payload": payload, "ref": ref},
        separators=(",", ":"),
    )


def _scalar_fields(data: dict) -> bool:
    return all(
        value is None
        or isinstance(value, (str, bool))
        or (isinstance(value, (int, float)) and abs(value) < 2**53)
        for value in data.values()
    )


def _valid_presence(data: dict) -> bool:
    video = data.get("rv")
    return (
        (video is None or (isinstance(video, dict) and _scalar_fields(video)))
        and _scalar_fields({key: value for key, value in data.items() if key != "rv"})
        and len(json.dumps(data)) <= MAX_PRESENCE_BYTES
    )


def _reply(
    topic: str,
    ref: str,
    reason: str | None = None,
    *,
    max_players: int | None = None,
) -> str:
    if reason is not None:
        payload = {"status": "error", "response": {"reason": reason}}
    else:
        response = {"max_players": max_players} if max_players is not None else {}
        payload = {"status": "ok", "response": response}
    return _encode(topic, "phx_reply", payload, ref)


@dataclass(slots=True)
class _Peer:
    socket: web.WebSocketResponse
    transport: asyncio.Transport | None
    outgoing: asyncio.Queue[str] = field(default_factory=lambda: asyncio.Queue(maxsize=32))
    presence: dict | None = None

    def abort(self) -> None:
        if self.transport is not None:
            self.transport.abort()

    def send(self, message: str) -> None:
        try:
            self.outgoing.put_nowait(message)
        except asyncio.QueueFull:
            self.abort()

    async def write_messages(self) -> None:
        try:
            while True:
                await self.socket.send_str(await self.outgoing.get())
        except OSError:
            self.abort()


class RoomRelay:
    def __init__(self, max_room_players: int = DEFAULT_MAX_ROOM_PLAYERS) -> None:
        if not 1 <= max_room_players <= MAX_CONNECTIONS:
            raise ValueError(f"Room capacity must be between 1 and {MAX_CONNECTIONS}")
        self._max_room_players = max_room_players
        self._rooms: dict[str, dict[str, _Peer]] = {}
        self._sockets: set[web.WebSocketResponse] = set()

    async def shutdown(self, _app: web.Application) -> None:
        await asyncio.gather(
            *(socket.close(code=WSCloseCode.GOING_AWAY) for socket in self._sockets),
            return_exceptions=True,
        )

    def _publish_presence(self, topic: str, room: dict[str, _Peer]) -> None:
        snapshot = {
            pid: {"metas": [peer.presence]}
            for pid, peer in room.items()
            if peer.presence is not None
        }
        message = _encode(topic, "presence_state", snapshot)
        for peer in room.values():
            peer.send(message)

    def _dispatch(self, topic: str, pid: str, peer: _Peer, packet: dict) -> bool:
        ref = packet.get("ref")
        if packet.get("topic") == "phoenix" and packet.get("event") == "heartbeat":
            if isinstance(ref, str):
                peer.send(_reply("phoenix", ref))
            return True
        if packet.get("topic") != topic:
            return True

        event = packet.get("event")
        if event == "phx_leave":
            return False

        payload = packet.get("payload")
        if not isinstance(payload, dict):
            return True
        data = payload.get("payload")
        if not isinstance(data, dict):
            return True

        room = self._rooms[topic]
        if event == "presence" and payload.get("event") == "track":
            presence = {**data, "pid": pid}
            if _valid_presence(presence) and peer.presence != presence:
                peer.presence = presence
                self._publish_presence(topic, room)
        elif event == "broadcast" and payload.get("event") == "act" and peer.presence is not None:
            action = data.get("k")
            if isinstance(action, str) and 0 < len(action) <= 16 and _scalar_fields(data):
                message = _encode(topic, "broadcast", {
                    "type": "broadcast",
                    "event": "act",
                    "payload": {**data, "f": pid},
                })
                for other in room.values():
                    if other is not peer:
                        other.send(message)
        return True

    def _leave(self, topic: str, pid: str) -> None:
        room = self._rooms[topic]
        peer = room.pop(pid)
        if not room:
            del self._rooms[topic]
        elif peer.presence is not None:
            self._publish_presence(topic, room)

    async def handle(self, request: web.Request) -> web.WebSocketResponse:
        if not _same_origin(request):
            raise web.HTTPForbidden()
        if len(self._sockets) >= MAX_CONNECTIONS:
            raise web.HTTPServiceUnavailable()

        socket = web.WebSocketResponse(
            heartbeat=20, receive_timeout=60, timeout=3, max_msg_size=MAX_FRAME_BYTES, compress=False
        )
        self._sockets.add(socket)
        try:
            await socket.prepare(request)
            hello = await asyncio.wait_for(socket.receive(), JOIN_TIMEOUT)
            if hello.type != WSMsgType.TEXT:
                return socket

            join = _decode(hello.data)
            if not join or join.get("event") != "phx_join":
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
                or not PLAYER_ID.fullmatch(pid)
            ):
                reply_topic = topic if isinstance(topic, str) and len(topic) <= 64 else ""
                await socket.send_str(_reply(reply_topic, ref, "invalid_join"))
                return socket

            room = self._rooms.setdefault(topic, {})
            if pid in room:
                await socket.send_str(_reply(topic, ref, "player_in_use"))
                return socket
            if len(room) >= self._max_room_players:
                await socket.send_str(_reply(topic, ref, "room_full"))
                return socket

            peer = _Peer(socket, request.transport)
            room[pid] = peer
            writer = asyncio.create_task(peer.write_messages())
            try:
                peer.send(_reply(topic, ref, max_players=self._max_room_players))
                loop = asyncio.get_running_loop()
                track_deadline = loop.time() + JOIN_TIMEOUT
                while not socket.closed:
                    if peer.presence is None:
                        message = await asyncio.wait_for(socket.receive(), track_deadline - loop.time())
                    else:
                        message = await socket.receive()
                    if message.type != WSMsgType.TEXT:
                        break
                    packet = _decode(message.data)
                    if packet is not None and not self._dispatch(topic, pid, peer, packet):
                        break
            finally:
                self._leave(topic, pid)
                writer.cancel()
                await asyncio.gather(writer, return_exceptions=True)
        except (OSError, TimeoutError):
            pass
        finally:
            self._sockets.discard(socket)
            if socket.prepared and not socket.closed:
                await socket.close()
        return socket
