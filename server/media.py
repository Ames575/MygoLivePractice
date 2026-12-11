"""Validated playback state shared by members of one room."""

import re
import time
from dataclasses import dataclass


MEDIA_CAPABILITY = "room_media"
DOUYU_CAPABILITY = "douyu_live"
BVID = re.compile(r"BV[A-Za-z0-9]{10}")
LIVE_ROOM_ID = re.compile(r"[1-9][0-9]{0,11}")


def now_ms() -> int:
    return time.time_ns() // 1_000_000


def _number(value: object, maximum: int) -> int | float:
    if type(value) not in (int, float) or not 0 <= value <= maximum:
        raise ValueError("number outside room media bounds")
    return value


def _song(media: dict, song_files: frozenset[str]) -> dict:
    file = media.get("file")
    playing = media.get("playing")
    loop = media.get("loop")
    if not isinstance(file, str) or file not in song_files or type(playing) is not bool or type(loop) is not bool:
        raise ValueError("invalid room song")
    return {"file": file, "position": _number(media.get("position"), 36000), "playing": playing, "loop": loop}


def _video(media: dict) -> dict:
    mode = media.get("type")
    if mode == "live":
        room_id = media.get("room_id")
        provider = media.get("provider", "bilibili")
        if provider not in ("bilibili", "douyu"):
            raise ValueError("unknown live provider")
        if not isinstance(room_id, str) or not LIVE_ROOM_ID.fullmatch(room_id):
            raise ValueError("invalid live room ID")
        if provider == "douyu":
            return {"type": "live", "room_id": room_id, "provider": provider}
        return {"type": "live", "room_id": room_id}

    bv = media.get("bv")
    page = media.get("p")
    danmaku = media.get("dm")
    if (
        mode != "vod"
        or not isinstance(bv, str)
        or not BVID.fullmatch(bv)
        or type(page) is not int
        or not 1 <= page <= 9999
        or type(danmaku) is not bool
    ):
        raise ValueError("invalid Bilibili video")
    return {"type": "vod", "bv": bv, "p": page, "sec": _number(media.get("sec"), 36000), "dm": danmaku}


@dataclass(slots=True)
class RoomMedia:
    song: dict | None = None
    video: dict | None = None
    revision: int = 0

    @classmethod
    def from_live_source(cls, media: dict | None) -> "RoomMedia":
        if media is None:
            return cls()
        if media.get("type") != "live":
            raise ValueError("invalid stored live source")
        video = _video(media)
        # A restored source is immediately playable and has no saved countdown.
        video["at"] = 0
        return cls(video=video)

    @staticmethod
    def prepare(kind: object, media: object, song_files: frozenset[str]) -> dict | None:
        if kind not in ("song", "video"):
            raise ValueError("invalid room media kind")
        if media is None:
            return None
        if not isinstance(media, dict):
            raise ValueError("invalid room media payload")
        delay = _number(media.get("delay", 0), 5000)
        selected = _song(media, song_files) if kind == "song" else _video(media)
        selected["at"] = now_ms() + round(delay)
        return selected

    def apply(self, kind: str, selected: dict | None) -> None:
        if kind == "song":
            self.song = selected
        else:
            self.video = selected
        self.revision += 1

    def snapshot(self, host_id: str | None) -> dict:
        return {
            "host_id": host_id,
            "song": self.song,
            "video": self.video,
            "revision": self.revision,
            "now": now_ms(),
        }

    def legacy_vod(self) -> dict | None:
        if self.video is None or self.video["type"] != "vod":
            return None
        return {key: self.video[key] for key in ("bv", "p", "dm", "sec", "at")}
