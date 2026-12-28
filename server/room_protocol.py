"""Encode and decode the room protocol independently of session state and transport."""

from dataclasses import dataclass
import json
import math


MAX_CONNECTIONS = 256
MAX_FRAME_BYTES = 8 * 1024
MAX_ACTIONS_PER_BATCH = 16
MAX_BATCH_PAYLOAD_BYTES = 32 * 1024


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


def _json_bytes(data: dict) -> bytes:
    return json.dumps(data, ensure_ascii=True, separators=(",", ":")).encode("ascii")


def _encode(topic: str, event: str, payload: dict, ref: str | None = None) -> bytes:
    return _json_bytes({"topic": topic, "event": event, "payload": payload, "ref": ref})


def _room_frame_prefix(topic: str, event: bytes) -> bytes:
    # Room topics are validated before use, and callers supply fixed event names.
    return b'{"topic":"' + topic.encode("ascii") + b'","event":"' + event + b'"'


def _reply(
    topic: str,
    ref: str,
    reason: str | None = None,
    *,
    max_players: int | None = None,
    capabilities: frozenset[str] = frozenset(),
    voice_ticket: str | None = None,
    persistent: bool = False,
    clock: dict[str, int] | None = None,
) -> bytes:
    if reason is not None:
        payload = {"status": "error", "response": {"reason": reason}}
    else:
        response = {}
        if max_players is not None:
            response["max_players"] = max_players
        if capabilities:
            response["capabilities"] = sorted(capabilities)
        if voice_ticket is not None:
            response["voice_ticket"] = voice_ticket
        if persistent:
            response["persistent"] = True
        if clock is not None:
            response["clock"] = clock
        payload = {"status": "ok", "response": response}
    return _encode(topic, "phx_reply", payload, ref)


@dataclass(frozen=True, slots=True)
class _Action:
    payload: bytes
    single_frame: bytes

    @classmethod
    def encode(cls, topic: str, data: dict) -> "_Action":
        payload = _json_bytes(data)
        # Serialize once per action and reuse it in either wire format.
        prefix = _room_frame_prefix(topic, b"broadcast")
        frame = (
            prefix + b',"payload":{"type":"broadcast","event":"act","payload":'
            + payload + b'},"ref":null}'
        )
        return cls(payload, frame)


@dataclass(slots=True)
class _ActionBatch:
    actions: list[_Action]
    payload_size: int

    def append(self, action: _Action) -> bool:
        size = self.payload_size + 1 + len(action.payload)
        if len(self.actions) == MAX_ACTIONS_PER_BATCH or size > MAX_BATCH_PAYLOAD_BYTES:
            return False
        self.actions.append(action)
        self.payload_size = size
        return True

    def encode(self, prefix: bytes) -> bytes:
        return prefix + b",".join(action.payload for action in self.actions) + b']},"ref":null}'
