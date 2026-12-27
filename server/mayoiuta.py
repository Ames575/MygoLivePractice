"""Serve installed concerts from read-only directories outside code releases."""

from hashlib import file_digest
import json
import logging
from pathlib import Path

from aiohttp import web

from .concert_assets import register_stage_assets
from .local_shows import LocalShow, optional_show


LOGGER = logging.getLogger(__name__)


def _version(path: Path) -> str:
    if path.is_symlink() or not path.is_file() or not path.stat().st_size:
        raise ValueError(f"Missing or invalid concert file: {path.name}")
    with path.open("rb") as source:
        return file_digest(source, "sha256").hexdigest()[:12]


def _register_track(
    app: web.Application, directory: Path, performance: str, title: str, bpm: int,
    show: LocalShow | None = None,
) -> dict:
    """Validate both files before registering either route."""
    bundle = directory / f"{performance}.local.js"
    song = show.root / show.audio if show else directory / f"{title}.mp3"
    version = f"{_version(bundle)}-{_version(song)}"

    def asset(path):
        async def download(request):
            cache = ("public, max-age=31536000, immutable" if request.query.get("v") == version
                     else "no-cache")
            return web.FileResponse(path, headers={"Cache-Control": cache})
        return download

    # FileResponse supports conditional requests and audio byte ranges. Do
    # not serve the directory itself or copy files into a release checkout.
    app.router.add_get("/assets/" + bundle.name, asset(bundle))
    track = {"file": song.name, "title": title, "bpm": bpm, "performance": performance, "version": version}
    if show:
        track["show"] = show.register(app, version)
    else:
        app.router.add_get("/music/" + song.name, asset(song))
    return track


def register_concerts(
    app: web.Application, playlist: Path, mayoiuta_dir: Path, tanebi_dir: Path | None = None,
    shows_dir: Path | None = None,
) -> frozenset[str]:
    """The optional second performance shares Mayoiuta's stage and character assets."""
    stage_489 = optional_show(shows_dir, "mayoiuta", "迷星叫")
    tracks = [_register_track(app, mayoiuta_dir, "mayoiuta", "迷星叫", 190, stage_489)]
    # Keep this requirement outside the optional stage object. Even if packing
    # fails, a phone must never silently decode the full desktop installation.
    tracks[0]["requireMobileStage"] = True
    stage = register_stage_assets(app, mayoiuta_dir / "mayoiuta.local.js")
    if stage:
        tracks[0]["stage"] = stage
    if tanebi_dir:
        try:
            tracks.append(_register_track(app, tanebi_dir, "tanebi", "焚音打", 190))
        except (OSError, ValueError) as error:
            LOGGER.warning("Skipping incomplete Tanebi performance: %s", error)

    firebird = optional_show(shows_dir, "firebird", "FIRE BIRD")
    if firebird:
        tracks.append({
            "file": firebird.audio, "title": "FIRE BIRD", "performance": "firebird",
            "bpm": 75, "version": firebird.version, "show": firebird.register(app, firebird.version),
        })

    source = playlist.read_text(encoding="utf-8") + f"""
(() => {{
  const tracks = {json.dumps(tracks, ensure_ascii=False)};
  const installed = new Set(tracks.map(track => track.file));
  window.BGM_LIST = tracks.concat(window.BGM_LIST.filter(
    item => !installed.has(typeof item === 'string' ? item : item.file)
  ));
}})();
"""

    async def list_tracks(request):
        return web.Response(text=source, content_type="text/javascript",
                            headers={"Cache-Control": "no-store"})

    app.router.add_get("/music/playlist.js", list_tracks)
    return frozenset(track["file"] for track in tracks)
