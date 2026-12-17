"""Prepare a browser-cacheable layout for the installed native 489 bundle.

The original self-contained script remains available to old clients, static
previews and offline tools. Only the known loader is adapted. No source asset
is changed and no concert directory is exposed by the web server.
"""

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
from tempfile import TemporaryDirectory

from aiohttp import web

from .mobile_textures import resize_webp, shrink_inline_textures


LOGGER = logging.getLogger(__name__)
_PREFIX = "/assets/concert/"
_TEXTURE = b"'data:image/webp;base64,'+assets.tex[key]"
_LOADER = b"const maps={},loader=new T.TextureLoader();"
_UNPACK = b"const unpack=txt=>{"
# Match only the top-level nativeSource data line, not the code, kit or lights.
_PART = re.compile(rb'"(?P<key>pose|off|goals|[^"\r\n]{1,150}\.webp)":"(?P<data>[^"\r\n]*)"')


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
        cursor = part.end()
    if not textures or not motion:
        return None
    script.extend(source[cursor:end])
    runtime = runtime.replace(_TEXTURE, b"assets.tex[key]")
    runtime = runtime.replace(_LOADER, b"const maps={},loader=window.mayoDecoded.loader;")
    script.extend(runtime.replace(_UNPACK, _UNPACK + b"if(txt instanceof Uint8Array)return txt;"))
    url = _store(out, script, ".mayoiuta.local.js")
    return {"script": url, "textures": textures, "motion": motion}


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
