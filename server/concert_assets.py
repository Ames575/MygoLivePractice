"""Prepare a browser-cacheable layout for the installed native 489 bundle.

The original self-contained script remains available to old clients, static
previews and offline tools. Only the known loader is adapted. No source asset
is changed and no concert directory is exposed by the web server.
"""

from array import array
import asyncio
import base64
import gzip
from hashlib import sha256
import json
import logging
import mmap
from pathlib import Path
import re
import stat
import sys
from tempfile import TemporaryDirectory
import zlib

from aiohttp import web

from .mobile_textures import resize_webp, shrink_inline_textures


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


def _store(out: Path, data: bytes, suffix: str) -> str:
    name = sha256(data).hexdigest()[:24] + suffix
    (out / name).write_bytes(data)
    if suffix.endswith(".js"):
        # FileResponse negotiates gzip and Vary without per-visit compression.
        (out / (name + ".gz")).write_bytes(gzip.compress(data, compresslevel=1, mtime=0))
    return _PREFIX + name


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
            url = _store(out, data, ".webp")
            textures.append(url)
            script.extend(json.dumps(url).encode())
        else:
            # Keep the native zlib streams intact. The browser can inflate
            # them in parallel before evaluating the smaller stage script.
            script.extend(f"window.mayoDecoded.motion[{len(motion)}]".encode())
            motion.append(_store(out, data, ".bin"))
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
    url = _store(out, script, ".mayoiuta.local.js")
    manifest = {"script": url, "textures": textures, "motion": motion}
    idle = (
        _build_idle_pack(raw_streams, n_frames, lambda data, suffix: _store(out, data, suffix))
        if n_frames
        else None
    )
    if idle:
        manifest["idle"] = idle
    return manifest


def _mobile_layout(out: Path, stage: dict) -> dict:
    # The desktop script already references the shared motion streams. Only
    # rewrite references to generated texture URLs and the embedded prop maps.
    urls = {}
    for url in dict.fromkeys(stage["textures"]):
        data = (out / url.removeprefix(_PREFIX)).read_bytes()
        small = resize_webp(data)
        urls[url] = url if small == data else _store(out, small, ".webp")

    code = (out / stage["script"].removeprefix(_PREFIX)).read_bytes()
    replacements = {key.encode(): value.encode() for key, value in urls.items()}
    code = re.sub(
        re.escape(_PREFIX.encode()) + rb"[0-9a-f]{24}\.webp",
        lambda m: replacements.get(m[0], m[0]), code,
    )
    code = shrink_inline_textures(code)
    # On browsers without DecompressionStream, use the native bundle's decoder
    # on the compressed motion buffers instead of loading the full desktop pack.
    code = code.replace(
        _UNPACK, _UNPACK + b"if(txt instanceof ArrayBuffer)return fflate.unzlibSync(new Uint8Array(txt));",
    )
    return {"script": _store(out, code, ".mayoiuta.local.js"),
            "textures": [urls[url] for url in stage["textures"]]}


def _extract(bundle: Path, out: Path, *, mobile: bool = True) -> dict | None:
    with bundle.open("rb") as file, mmap.mmap(file.fileno(), 0, access=mmap.ACCESS_READ) as source:
        manifest = _build(source, out)
    # Release the source mapping before decoding any of the large WebPs.
    if manifest and mobile:
        try:
            manifest["mobile"] = _mobile_layout(out, manifest)
        except (OSError, ValueError) as error:
            LOGGER.warning("Using original stage textures (%s)", type(error).__name__)
    return manifest


def _published_parts(manifest: dict) -> dict[str, tuple[str, ...]]:
    # Never authorize a URL just because a matching file exists on disk.
    urls = {*manifest["motion"], *manifest["textures"], manifest["script"]}
    if idle := manifest.get("idle"):
        urls.add(idle["url"])
    if mobile := manifest.get("mobile"):
        urls.update(mobile["textures"])
        urls.add(mobile["script"])
    parts = {}
    for url in urls:
        name = url.removeprefix(_PREFIX)
        parts[name] = (name, name + ".gz") if name.endswith(".js") else (name,)
    return parts


def _present(path: Path, size: int) -> bool:
    try:
        info = path.stat(follow_symlinks=False)
    except OSError:
        return False
    return stat.S_ISREG(info.st_mode) and info.st_size == size


def _restore(bundle: Path, out: Path, manifest: dict, sizes: dict[str, int]) -> None:
    # Build privately. Never put new data under content hashes already issued
    # to browsers, even if an operator replaced the installed bundle in place.
    with TemporaryDirectory(dir=out.parent, prefix="mygo-repair-") as tmp:
        staged = Path(tmp)
        rebuilt = _extract(bundle, staged, mobile="mobile" in manifest)
        if rebuilt != manifest or not all(
            _present(staged / name, size) for name, size in sizes.items()
        ):
            raise ValueError("Rebuilt stage does not match the published manifest")
        if not out.exists():
            staged.replace(out)
        else:
            if out.is_symlink():
                raise ValueError("Unexpected stage directory symlink")
            for name, size in sizes.items():
                if not _present(out / name, size):
                    (staged / name).replace(out / name)
    LOGGER.info("Restored missing stage assets")


async def _no_cache_errors(request: web.Request, response: web.StreamResponse):
    # FileResponse can also fail while opening a file after the handler returns.
    if response.status >= 400 and request.path.startswith(_PREFIX):
        response.headers["Cache-Control"] = "no-store"


def register_stage_assets(app: web.Application, bundle: Path) -> dict | None:
    """Build immutable parts at startup and repair them on demand from the original."""
    app.on_response_prepare.append(_no_cache_errors)
    directory = None
    try:
        directory = TemporaryDirectory(prefix="mygo-stage-")
        out = Path(directory.name)
        manifest = _extract(bundle, out)
        if manifest is not None:
            parts = _published_parts(manifest)
            sizes = {name: (out / name).stat().st_size for files in parts.values() for name in files}
    except (OSError, ValueError) as error:
        LOGGER.warning("Using original stage bundle (%s)", type(error).__name__)
        manifest = None
    if manifest is None:
        if directory:
            directory.cleanup()
        return None

    closing = False
    repair = None

    def ready(part):
        return not out.is_symlink() and all(_present(out / name, sizes[name]) for name in parts[part])

    async def restore():
        try:
            await asyncio.to_thread(_restore, bundle, out, manifest, sizes)
        except Exception as error:
            LOGGER.warning("Could not restore stage assets (%s)", type(error).__name__)

    async def download(request):
        nonlocal repair
        part = request.match_info["part"]
        if part not in parts:
            raise web.HTTPNotFound()
        available = await asyncio.to_thread(ready, part)
        if not closing and not available:
            # Share one repair even when many clients miss different parts.
            # Disconnecting the first requester must not cancel the worker.
            if repair is None or repair.done():
                repair = asyncio.create_task(restore())
            await asyncio.shield(repair)
            available = await asyncio.to_thread(ready, part)
        if closing or not available:
            raise web.HTTPServiceUnavailable(headers={"Retry-After": "1"})
        return web.FileResponse(out / part, headers={"Cache-Control": "public, max-age=31536000, immutable"})

    async def cleanup(_app):
        nonlocal closing
        closing = True
        if repair is not None:
            await asyncio.shield(repair)
        await asyncio.to_thread(directory.cleanup)

    app.router.add_get(_PREFIX + "{part:.*}", download)
    app.on_cleanup.append(cleanup)
    return manifest
