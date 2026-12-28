"""Validate published stage parts without hashing each request's response."""

from dataclasses import dataclass
from hashlib import file_digest
from pathlib import Path
import stat
from time import monotonic, time_ns


def _stamp(path: Path) -> tuple[int, ...]:
    info = path.stat(follow_symlinks=False)
    if not stat.S_ISREG(info.st_mode):
        raise ValueError("Expected a regular stage file")
    return info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns, info.st_ctime_ns


def _digest(path: Path) -> bytes:
    with path.open("rb") as data:
        return file_digest(data, "sha256").digest()


def _cache_entry(stamp: tuple[int, ...]) -> tuple[tuple[int, ...], float] | None:
    # Two same-size writes within a filesystem clock tick can share both
    # timestamps. Check age before hashing, not when a later request arrives.
    if time_ns() - max(stamp[3], stamp[4]) < 1_000_000_000:
        return None
    return stamp, monotonic()


@dataclass(slots=True)
class PublishedPart:
    size: int
    digest: bytes
    verified: tuple[tuple[int, ...], float] | None

    @classmethod
    def capture(cls, path: Path) -> "PublishedPart":
        stamp = _stamp(path)
        entry = _cache_entry(stamp)
        digest = _digest(path)
        # A gzip sidecar shares the original script's URL, but has its own digest.
        if not path.name.endswith(".gz") and not path.name.startswith(digest.hex()[:24] + "."):
            raise ValueError("Stage content differs from its published URL")
        return cls(stamp[2], digest, entry)

    def matches(self, path: Path) -> bool:
        try:
            stamp = _stamp(path)
            if stamp[2] != self.size:
                return False
            cached = self.verified
            if cached and stamp == cached[0] and monotonic() - cached[1] < 300:
                return True
            entry = _cache_entry(stamp)
            if _digest(path) != self.digest or _stamp(path) != stamp:
                return False
            self.verified = entry
            return True
        except (OSError, ValueError):
            return False
