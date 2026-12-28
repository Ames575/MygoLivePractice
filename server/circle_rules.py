"""Validate circle, motion and presence payloads and evaluate shared dance timing."""

import json
import math

from .room_protocol import MAX_CONNECTIONS


MAX_PRESENCE_BYTES = 1024
CIRCLE_CAPABILITY = "circle_v1"
CIRCLE_AUTH_CAPABILITY = "circle_v2"
CIRCLE_CAPABILITIES = frozenset({CIRCLE_CAPABILITY, CIRCLE_AUTH_CAPABILITY})
CIRCLE_MAX = 19
CIRCLE_ACK_LIMIT = 32
CIRCLE_REQUEST_MEMORY = 128
WALL_MIN_SCATTER_MS = 1700
WALL_SCATTER_MS = 3000
CIRCLE_OPS = frozenset({"open", "join", "arrived", "leave", "add", "dissolve", "swayStart", "swayTap", "swayJoin", "swayLeave", "swayStop", "wallStart", "wallStop", "wallJoin", "wallLeave"})
SWAY_BASE_SPEED = 5.2
SWAY_MIN_SPEED = 4.6
SWAY_MAX_SPEED = 14.5
SWAY_SLOW_AFTER = .68
SWAY_MAX_QUEUE = math.tau * 3


def _sway_segment(speed, seconds, drag):
    braking = min(seconds, max(0, math.log(speed / SWAY_MIN_SPEED) / drag))
    return (speed * -math.expm1(-drag * braking) / drag + SWAY_MIN_SPEED * (seconds - braking),
            max(SWAY_MIN_SPEED, speed * math.exp(-drag * braking)))


def _sway_sample(sway, now):
    dt = max(0, (now - sway["tick"]) / 1000)
    p1, v1 = _sway_segment(sway["speed"], min(dt, SWAY_SLOW_AFTER), .42)
    p2, v2 = _sway_segment(v1, max(0, dt - SWAY_SLOW_AFTER), 2.2)
    return sway["phase"] + p1 + p2, v2


def sway_tap(sway, pid, now):
    if not sway:
        at = now + 100
        out = {"owner": pid, "at": at, "tick": at, "lastTap": now, "phase": 0,
               "speed": SWAY_BASE_SPEED, "end": math.tau, "yes": [pid], "arrivals": []}
    else:
        phase, speed = _sway_sample(sway, now)
        dt = (now - sway["lastTap"]) / 1000
        target = min(SWAY_MAX_SPEED, max(SWAY_MIN_SPEED, 1.85 / max(.13, dt) + 1.2)) if dt < 1.3 else 5.6
        speed = min(SWAY_MAX_SPEED, speed * .5 + target * .5 + .45)
        end = min(phase + SWAY_MAX_QUEUE, max(sway["end"], math.ceil((phase + math.tau * 1.1) / math.tau) * math.tau))
        out = {**sway, "tick": max(now,sway["at"]), "lastTap": now, "phase": phase,
               "speed": speed, "end": end}
    lo, hi = 0, (out["end"] - out["phase"]) / SWAY_MIN_SPEED + .01
    for _ in range(24):
        mid = (lo + hi) / 2
        if _sway_sample(out, out["tick"] + mid * 1000)[0] < out["end"]:
            lo = mid
        else:
            hi = mid
    out["until"] = out["tick"] + hi * 1000
    return out


CIRCLE_DENY_REASONS = frozenset({
    "circle_exists", "stale_circle", "not_owner", "not_member", "circle_full", "invalid_intent",
})
ARRIVAL_KEYS = frozenset({"at", "angle", "x", "z", "distance", "finish"})


def number(value):
    return type(value) in (int, float) and abs(value) < 2**53


def identifier(value):
    return isinstance(value, str) and 0 < len(value) <= 80


def arrival(value):
    return isinstance(value, dict) and set(value) == ARRIVAL_KEYS and all(number(v) for v in value.values())


def motion(value):
    if value is None:
        return True
    if not isinstance(value, dict) or set(value) - {
        "at", "start", "bpm", "id", "next", "circleId", "releasedAfter", "clock"
    }:
        return False
    if "clock" in value and value["clock"] != "room":
        return False
    if "releasedAfter" in value:
        released_after = value["releasedAfter"]
        if not identifier(value.get("id")) or not number(released_after) or released_after < 0:
            return False
    return (
        all(number(value.get(key)) for key in ("at", "start", "bpm"))
        and 45 <= value["bpm"] <= 300
        and all(value.get(key) is None or identifier(value[key]) for key in ("id", "next", "circleId"))
    )


def _circle_sway(value):
    if value is None:
        return True
    if not isinstance(value, dict) or set(value) != {"owner", "at", "until", "tick", "lastTap", "phase", "speed", "end", "yes", "arrivals"}:
        return False
    return (
        identifier(value["owner"])
        and all(number(value[key]) for key in ("at", "until", "tick", "lastTap", "phase", "speed", "end"))
        and value["at"] <= value["tick"] < value["until"] <= value["tick"] + 4500
        and SWAY_MIN_SPEED <= value["speed"] <= SWAY_MAX_SPEED
        and 0 <= value["phase"] < value["end"]
        and all(isinstance(value[key], list) and len(value[key]) <= MAX_CONNECTIONS
                and all(map(identifier, value[key])) for key in ("yes", "arrivals"))
    )


def _wall_member(member, opened_at):
    if not isinstance(member, dict) or set(member) != {"pid", "at", "slotAt", "leftAt", "returnMs"}:
        return False
    return (
        identifier(member["pid"])
        and number(member["at"]) and number(member["slotAt"])
        and opened_at <= member["slotAt"] <= member["at"]
        and (
            (member["leftAt"] is None and member["returnMs"] is None)
            or (number(member["leftAt"]) and member["leftAt"] >= member["at"] and
                type(member["returnMs"]) is int and WALL_MIN_SCATTER_MS <= member["returnMs"] <= WALL_SCATTER_MS)
        )
    )


def wall_scatter_ms(round_state, now):
    seats = sum(pid not in round_state.get("walking", []) for pid in round_state["members"])
    size = seats + sum(at <= now for at in round_state["spawns"])
    radius = max(1.6, min(4, (size + 2) * .23) * .9)
    scale = (radius - 1.6) / 2
    return round(WALL_MIN_SCATTER_MS + (WALL_SCATTER_MS - WALL_MIN_SCATTER_MS) * scale)


def _circle_wall(value):
    if value is None:
        return True
    if not isinstance(value, dict) or set(value) != {"id", "at", "members", "stopAt", "scatterMs"}:
        return False
    return (
        identifier(value["id"])
        and number(value["at"])
        and isinstance(value["members"], list) and 1 <= len(value["members"]) <= MAX_CONNECTIONS
        and all(_wall_member(member, value["at"]) for member in value["members"])
        and len({member["pid"] for member in value["members"]}) == len(value["members"])
        and (
            (value["stopAt"] is None and value["scatterMs"] is None)
            or (number(value["stopAt"]) and value["stopAt"] >= value["at"] and
                type(value["scatterMs"]) is int and WALL_MIN_SCATTER_MS <= value["scatterMs"] <= WALL_SCATTER_MS)
        )
    )


def _circle_round(value):
    if value is None:
        return True
    if not isinstance(value, dict) or type(value.get("rev")) is not int or not number(value["rev"]):
        return False
    if not identifier(value.get("by")):
        return False
    fields = {"id", "rev", "by", "acks"}
    acks = value.get("acks", [])
    if not isinstance(acks, list) or len(acks) > CIRCLE_ACK_LIMIT or not all(map(identifier, acks)):
        return False
    if value.get("id") is None:
        return set(value) <= fields

    fields |= {"owner", "name", "members", "count", "spawns", "arrivals", "run", "runOwner", "baseline", "walking", "sway", "wall"}
    if set(value) - fields or not all(identifier(value.get(key)) for key in ("id", "owner", "name", "runOwner")):
        return False
    for key in ("members", "walking"):
        members = value.get(key, [])
        if not isinstance(members, list) or len(members) > MAX_CONNECTIONS or not all(map(identifier, members)):
            return False
    if not _circle_sway(value.get("sway")) or not _circle_wall(value.get("wall")):
        return False
    count, spawns, arrivals = value.get("count"), value.get("spawns"), value.get("arrivals", [])
    if type(count) is not int or not 0 <= count <= CIRCLE_MAX or not isinstance(spawns, list):
        return False
    if len(spawns) != count or not all(map(number, spawns)) or not isinstance(arrivals, list) or len(arrivals) > count:
        return False
    return (
        all(plan is None or arrival(plan) for plan in arrivals)
        and motion(value.get("run"))
        and number(value.get("baseline"))
    )


def valid_action(data, capabilities):
    slots = {"wmotion": ("motion", motion), "cstate": ("round", _circle_round), "crecover": ("round", _circle_round)}
    if not (capabilities & CIRCLE_CAPABILITIES) or data.get("k") not in slots:
        return _scalar_fields(data)
    key, validate = slots[data["k"]]
    return key in data and validate(data[key]) and _scalar_fields({k: v for k, v in data.items() if k != key})


def _scalar_fields(data: dict) -> bool:
    return all(
        value is None
        or isinstance(value, (str, bool))
        or (isinstance(value, (int, float)) and abs(value) < 2**53)
        for value in data.values()
    )


def valid_presence(data: dict, capabilities: frozenset[str]) -> bool:
    if not (capabilities & CIRCLE_CAPABILITIES):
        return _scalar_fields(data) and len(json.dumps(data)) <= MAX_PRESENCE_BYTES
    metadata = {k: v for k, v in data.items() if k not in {"round", "motion"}}
    return (
        _scalar_fields(metadata)
        and len(json.dumps(metadata)) <= MAX_PRESENCE_BYTES
        and _circle_round(data.get("round"))
        and motion(data.get("motion"))
    )
