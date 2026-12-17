"""Prepare a browser-cacheable layout for the installed native 489 bundle.

The original self-contained script remains available to old clients, static
previews and offline tools. Only the known loader is adapted. No source asset
is changed and no concert directory is exposed by the web server.
"""

from array import array
import base64
import gzip
from hashlib import sha256
import json
import logging
import mmap
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory
import zlib

from aiohttp import web


LOGGER = logging.getLogger(__name__)
_PREFIX = "/assets/concert/"
_TEXTURE = b"'data:image/webp;base64,'+assets.tex[key]"
_LOADER = b"const maps={},loader=new T.TextureLoader();"
_UNPACK = b"const unpack=txt=>{"
# Match only the top-level nativeSource data line, not the code, kit or lights.
_PART = re.compile(rb'"(?P<key>pose|off|goals|[^"\r\n]{1,150}\.webp)":"(?P<data>[^"\r\n]*)"')
_ACTORS = ("Anon", "Soyo", "Tomori", "Taki", "Raana")
_ACTOR_RIG = re.compile(rb'"(Anon|Soyo|Tomori|Taki|Raana)":\{"rig":')
_META_N = re.compile(rb'"N":(\d+)')
# Frames sampled by idle breathing (191..224), intro blend (108..224),
# opening shoe calibration (0..2), and generic BPM groove (886..907).
_IDLE_FRAMES = frozenset({0, 1, 2, *range(108, 226), *range(885, 909)})
_IDLE_MAX_FRAME = max(_IDLE_FRAMES)


def _sparse_pose_stream(raw: bytes, n_frames: int) -> bytes | None:
    if n_frames <= _IDLE_MAX_FRAME or len(raw) % (n_frames * 2) != 0:
        return None
    stride = len(raw) // (n_frames * 2)
    if stride <= 0:
        return None
    src = array("h")
    src.frombytes(raw[: (_IDLE_MAX_FRAME + 1) * stride * 2])
    if sys.byteorder != "little":
        src.byteswap()
    out = array("h", [0] * (n_frames * stride))
    acc = list(src[:stride])
    prev = acc[:]
    out[:stride] = src[:stride]
    for frame in range(1, _IDLE_MAX_FRAME + 1):
        base = frame * stride
        row = src[base : base + stride]
        acc = [((a + d + 32768) & 65535) - 32768 for a, d in zip(acc, row)]
        if frame in _IDLE_FRAMES:
            out[base : base + stride] = array(
                "h", (((a - p + 32768) & 65535) - 32768 for a, p in zip(acc, prev))
            )
            prev = acc[:]
    if sys.byteorder != "little":
        out.byteswap()
    return out.tobytes()


def _sparse_goals_stream(raw: bytes, n_frames: int) -> bytes | None:
    if n_frames <= _IDLE_MAX_FRAME or len(raw) != n_frames * 64:
        return None
    cur = raw[:64]
    out = [cur]
    for frame in range(1, _IDLE_MAX_FRAME + 1):
        if frame in _IDLE_FRAMES:
            cur = raw[frame * 64 : (frame + 1) * 64]
        out.append(cur)
    out.append(cur * (n_frames - _IDLE_MAX_FRAME - 1))
    return b"".join(out)


def _build_idle_pack(raw_streams: list[tuple[str, str, bytes]], n_frames: int, store) -> dict | None:
    if len(raw_streams) != 15:
        return None
    expected = {(actor, key) for actor in _ACTORS for key in ("pose", "off", "goals")}
    if {(actor, key) for actor, key, _ in raw_streams} != expected:
        return None
    chunks: list[bytes] = []
    sizes: list[int] = []
    targets: list[list[str]] = []
    for actor, key, compressed in raw_streams:
        try:
            raw = zlib.decompress(compressed)
        except zlib.error:
            return None
        if key == "pose":
            sparse = _sparse_pose_stream(raw, n_frames)
        elif key == "off":
            if len(raw) % (n_frames * 2) != 0:
                return None
            sparse = b"\x00" * len(raw)
        elif key == "goals":
            sparse = _sparse_goals_stream(raw, n_frames)
        else:
            return None
        if sparse is None or len(sparse) != len(raw):
            return None
        chunks.append(sparse)
        sizes.append(len(sparse))
        targets.append([actor, key])
    url = store(zlib.compress(b"".join(chunks), level=6), ".bin")
    return {"url": url, "sizes": sizes, "targets": targets}


def _build(source: mmap.mmap, out: Path) -> dict | None:
    start = source.find(b"\nwindow.nativeSource=")
    if start < 0:
        return None
    end = source.find(b"\n", start + 1)
    if end < 0:
        return None
    runtime = source[end:]
    if any(runtime.count(marker) != 1 for marker in (_TEXTURE, _UNPACK, _LOADER)):
        return None

    def store(data, suffix):
        name = sha256(data).hexdigest()[:24] + suffix
        (out / name).write_bytes(data)
        return _PREFIX + name

    textures, motion = [], []
    raw_streams: list[tuple[str, str, bytes]] = []
    actor_spans = [(m.start(), m.group(1).decode("ascii")) for m in _ACTOR_RIG.finditer(source, start, end)]
    meta_n = _META_N.search(source, start, end)
    n_frames = int(meta_n.group(1)) if meta_n else 0
    script = bytearray()
    cursor = 0
    for part in _PART.finditer(source, start, end):
        data = base64.b64decode(part["data"], validate=True)
        script.extend(source[cursor:part.start("data") - 1])
        if part["key"].endswith(b".webp"):
            if not data.startswith(b"RIFF") or data[8:12] != b"WEBP":
                return None
            url = store(data, ".webp")
            textures.append(url)
            script.extend(json.dumps(url).encode())
        else:
            # Keep the native zlib streams intact. The browser can inflate
            # them in parallel before evaluating the smaller stage script.
            script.extend(f"window.mayoDecoded.motion[{len(motion)}]".encode())
            motion.append(store(data, ".bin"))
            actor = ""
            for pos, name in actor_spans:
                if pos < part.start():
                    actor = name
                else:
                    break
            if actor:
                raw_streams.append((actor, part["key"].decode("ascii"), data))
        cursor = part.end()
    if not textures or not motion:
        return None
    script.extend(source[cursor:end])
    runtime = runtime.replace(_TEXTURE, b"assets.tex[key]")
    runtime = runtime.replace(_LOADER, b"const maps={},loader=window.mayoDecoded.loader;")
    script.extend(runtime.replace(_UNPACK, _UNPACK + b"if(txt instanceof Uint8Array)return txt;"))
    url = store(script, ".mayoiuta.local.js")
    # aiohttp FileResponse negotiates gzip and Vary without compressing per visit.
    (out / (url.split("/")[-1] + ".gz")).write_bytes(gzip.compress(script, compresslevel=1, mtime=0))
    manifest = {"script": url, "textures": textures, "motion": motion}
    idle = _build_idle_pack(raw_streams, n_frames, store) if n_frames else None
    if idle:
        manifest["idle"] = idle
    return manifest


def register_stage_assets(app: web.Application, bundle: Path) -> dict | None:
    """Generate immutable parts once per process, with an original-bundle fallback."""
    directory = None
    try:
        directory = TemporaryDirectory(prefix="mygo-stage-")
        out = Path(directory.name)
        with bundle.open("rb") as file, mmap.mmap(file.fileno(), 0, access=mmap.ACCESS_READ) as source:
            manifest = _build(source, out)
    except (OSError, ValueError) as error:
        LOGGER.warning("Using original stage bundle (%s)", type(error).__name__)
        manifest = None
    if manifest is None:
        if directory:
            directory.cleanup()
        return None

    async def download(request):
        path = out / request.match_info["part"]
        if not path.is_file():
            raise web.HTTPNotFound()
        return web.FileResponse(path, headers={"Cache-Control": "public, max-age=31536000, immutable"})

    async def cleanup(_app):
        directory.cleanup()

    app.router.add_get(_PREFIX + r"{part:[a-f0-9]{24}\.(?:bin|webp|mayoiuta\.local\.js)}", download)
    app.on_cleanup.append(cleanup)
    return manifest
