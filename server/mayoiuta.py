"""Serve an installed concert from a read-only directory outside code releases."""

from hashlib import file_digest
import json
from pathlib import Path

from aiohttp import web


SONG = "迷星叫.mp3"
BUNDLE = "mayoiuta.local.js"


def _version(path: Path) -> str:
    if path.is_symlink() or not path.is_file() or not path.stat().st_size:
        raise ValueError(f"Missing or invalid concert file: {path.name}")
    with path.open("rb") as source:
        return file_digest(source, "sha256").hexdigest()[:12]


def register_concert(app: web.Application, directory: Path, playlist: Path) -> str:
    """Check both files before advertising them or allowing room playback."""
    bundle, song = directory / BUNDLE, directory / SONG
    version = f"{_version(bundle)}-{_version(song)}"
    entry = json.dumps({"file": SONG, "title": "迷星叫", "bpm": 190,
                        "performance": "mayoiuta", "version": version}, ensure_ascii=False)
    source = playlist.read_text(encoding="utf-8") + f"""
(() => {{
  const entry = {entry};
  window.BGM_LIST = [entry, ...window.BGM_LIST.filter(
    item => (typeof item === 'string' ? item : item.file) !== entry.file
  )];
}})();
"""

    async def list_tracks(request):
        return web.Response(text=source, content_type="text/javascript",
                            headers={"Cache-Control": "no-store"})

    def asset(path):
        async def download(request):
            cache = ("public, max-age=31536000, immutable" if request.query.get("v") == version
                     else "no-cache")
            return web.FileResponse(path, headers={"Cache-Control": cache})
        return download

    # FileResponse supports conditional requests and audio byte ranges. Do
    # not serve the directory itself or copy files into a release checkout.
    app.router.add_get("/music/playlist.js", list_tracks)
    app.router.add_get("/assets/" + BUNDLE, asset(bundle))
    app.router.add_get("/music/" + SONG, asset(song))
    return SONG
