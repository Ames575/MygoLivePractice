"""Derive the shared idle and practice poses without retaining all 15 streams."""

from array import array
import sys
import zlib

_ACTORS = ("Anon", "Soyo", "Tomori", "Taki", "Raana")
# Frames sampled by idle breathing (191..224), intro blend (108..224),
# opening shoe calibration (0..2), and generic BPM groove (886..907).
_IDLE_FRAMES = frozenset({0, 1, 2, *range(108, 226), *range(885, 909)})
_IDLE_MAX_FRAME = max(_IDLE_FRAMES)


# The Tanebi adapter uses the native take as a pose library even when the
# viewer has never played Mayoiuta. Keep these samples with the shared rig,
# so opening Tanebi first never needs the entire Mayoiuta motion download.
# Source: captureFretting, captureStrokes, drum torso, vocal poses and hands.
_INSTRUMENT_CLIPS = {
    "Anon": ((3685, 3696), (1271, 1283), (1578, 1588), (4328, 4338),
             (4575, 4583), (2890, 2900), (3003, 3023), (2456, 2466)),
    "Raana": ((4007, 4018), (2994, 3004), (2909, 2917), (4918, 4927),
              (2898, 2907), (3778, 3784), (3155, 3174), (2321, 2339)),
    "Soyo": ((2644, 2664), (3137, 3153), (4430, 4436), (3357, 3371), (1977, 1996)),
    "Taki": ((773, 791),),
}
_VOCAL_POSES = {1402, 1548, 1610, 1700, 2190, 2278, 2660, 3095, 3360, 3446,
                3740, 3761, 4468, 4550, 4614, 4676, 4830, 4940, 4960, 5360}


def _sample_frames(actor: str, n_frames: int) -> list[int]:
    keep = set(_IDLE_FRAMES)
    keep.update((3761, 4940))  # open and closed fingers during the outro
    if actor == "Tomori":
        keep.update(_VOCAL_POSES)
    for first, last in _INSTRUMENT_CLIPS.get(actor, ()):
        # applyLivePose interpolates two adjacent rows at f/60 seconds.
        keep.update(range(first - 1, last + 2))
    return sorted(f for f in keep if f < n_frames)


def _sparse_pose_stream(raw: bytes, n_frames: int, frames: list[int]) -> bytes | None:
    if len(raw) % (n_frames * 2) != 0:
        return None
    stride = len(raw) // (n_frames * 2)
    if stride <= 0:
        return None
    src = array("h")
    src.frombytes(raw[: (frames[-1] + 1) * stride * 2])
    if sys.byteorder != "little":
        src.byteswap()
    out = array("h", [0]) * (n_frames * stride)
    start = 0
    for frame in frames:
        base = frame * stride
        end = base + stride
        if start == base:
            out[base:end] = src[base:end]
        else:
            # Collapse each skipped run into one signed 16-bit delta. The
            # decoder replays zeros between samples, keeping offsets stable.
            out[base:end] = array("h", (
                ((sum(src[start + i:end:stride]) + 32768) & 65535) - 32768
                for i in range(stride)
            ))
        start = end
    if sys.byteorder != "little":
        out.byteswap()
    return out.tobytes()


def _sparse_goals_stream(raw: bytes, n_frames: int, frames: list[int]) -> bytes | None:
    if len(raw) != n_frames * 64:
        return None
    return b"".join(
        raw[f * 64:(f + 1) * 64] * (next_frame - f)
        for f, next_frame in zip(frames, frames[1:] + [n_frames])
    )


def build_idle_pack(raw_streams: list[tuple[str, str, bytes]], n_frames: int, store) -> dict | None:
    if len(raw_streams) != 15 or n_frames <= _IDLE_MAX_FRAME:
        return None
    expected = {(actor, key) for actor in _ACTORS for key in ("pose", "off", "goals")}
    if {(actor, key) for actor, key, _ in raw_streams} != expected:
        return None
    compressor = zlib.compressobj(level=6)
    output = bytearray()
    sizes: list[int] = []
    targets: list[list[str]] = []
    for actor, key, compressed in raw_streams:
        try:
            raw = zlib.decompress(compressed)
        except zlib.error:
            return None
        if key == "pose":
            sparse = _sparse_pose_stream(raw, n_frames, _sample_frames(actor, n_frames))
        elif key == "off":
            if len(raw) % (n_frames * 2) != 0:
                return None
            sparse = b"\x00" * len(raw)
        elif key == "goals":
            sparse = _sparse_goals_stream(raw, n_frames, _sample_frames(actor, n_frames))
        else:
            return None
        if sparse is None or len(sparse) != len(raw):
            return None
        output.extend(compressor.compress(sparse))
        sizes.append(len(sparse))
        targets.append([actor, key])
    output.extend(compressor.flush())
    url = store(output, ".bin")
    return {"url": url, "sizes": sizes, "targets": targets}
