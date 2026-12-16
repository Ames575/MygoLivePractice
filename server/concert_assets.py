"""Prepare a browser-cacheable layout for the installed native 489 bundle.

The original self-contained script remains available to old clients, static
previews and offline tools. Only the known loader is adapted. No source asset
is changed and no concert directory is exposed by the web server.
"""

import base64
import gzip
from hashlib import sha256
import json
import logging
import mmap
from pathlib import Path
import re
from tempfile import TemporaryDirectory

from aiohttp import web


LOGGER = logging.getLogger(__name__)
_PREFIX = "/assets/concert/"
_TEXTURE = b"'data:image/webp;base64,'+assets.tex[key]"
_LOADER = b"const maps={},loader=new T.TextureLoader();"
_UNPACK = b"const unpack=txt=>{"
# Match only the top-level nativeSource data line, not the code, kit or lights.
_PART = re.compile(rb'"(?P<key>pose|off|goals|[^"\r\n]{1,150}\.webp)":"(?P<data>[^"\r\n]*)"')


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
    return {"script": url, "textures": textures, "motion": motion}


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
