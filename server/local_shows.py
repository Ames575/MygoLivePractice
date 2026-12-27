"""Optional, manifest-only access to local concert packages."""

from dataclasses import dataclass
from hashlib import file_digest, sha256
import json
import logging
from pathlib import Path
import re

from aiohttp import web


LOGGER = logging.getLogger(__name__)
ASSET = re.compile(r"(?:data|export)/(?:[\w-][\w.-]*/)*[\w-][\w.-]*\.(?:js|json|bin|glb|webp|mp4|png)")
REQUIRED = {"show.js", "data/show.json", "data/camera.bin",
            "data/meteor/catalog.json", "data/meteor/lighting.json"}


def _check_file(path: Path) -> tuple[int, int, int]:
    # All paths start at the canonical package root. Check intermediate
    # directories too, including on subsequent requests after a rebuild.
    if path.resolve(strict=True) != path or not path.is_file():
        raise ValueError("Invalid package path")
    stat = path.stat()
    if not stat.st_size:
        raise ValueError("Empty show asset")
    return stat.st_ino, stat.st_size, stat.st_mtime_ns


class _ListedFile(web.FileResponse):
    async def prepare(self, request):
        # FileResponse would otherwise implicitly serve .gz/.br sidecars,
        # which are not part of the verified manifest.
        headers = request.headers.copy()
        headers["Accept-Encoding"] = "identity"
        return await super().prepare(request.clone(headers=headers))


@dataclass(frozen=True, slots=True)
class LocalShow:
    root: Path
    version: str
    duration: float
    assets: dict[str, tuple[int, int, int]]
    audio: str

    def register(self, app: web.Application, track_version: str) -> dict:
        base = f"/shows/{self.root.name}/{self.version}/"

        async def serve(request):
            name = request.match_info.get("name")
            if name is None:
                name = self.audio
                immutable = request.query.get("v") == track_version
            elif name == self.audio or name not in self.assets:
                raise web.HTTPNotFound()
            else:
                immutable = True
            path = self.root / name
            try:
                if _check_file(path) != self.assets[name]:
                    raise web.HTTPNotFound()
            except (OSError, ValueError, RuntimeError):
                raise web.HTTPNotFound() from None
            cache = "private, max-age=31536000, immutable" if immutable else "no-cache"
            return _ListedFile(path, headers={"Cache-Control": cache})

        app.router.add_get(base + "{name:.+}", serve)
        app.router.add_get("/music/" + self.audio, serve)
        return {"base": base, "version": self.version, "duration": self.duration}


def optional_show(directory: Path | None, performance: str, title: str) -> LocalShow | None:
    if directory is None:
        return None
    try:
        if directory.is_symlink():
            raise ValueError("Invalid shows directory")
        root = directory.resolve(strict=True) / performance
        manifest = root / "manifest.json"
        _check_file(manifest)
        data = json.loads(manifest.read_text(encoding="utf-8"))
        if not isinstance(data, dict) or data.get("id") != performance:
            raise ValueError("Wrong performance")
        files, duration = data.get("files"), data.get("duration")
        audio = f"{title}.mp3"
        if not isinstance(files, dict) or not REQUIRED.issubset(files) or audio not in files:
            raise ValueError("Incomplete package")
        if type(duration) not in (int, float) or not 0 < duration <= 36000:
            raise ValueError("Invalid duration")
        raw = json.dumps(files, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
        version = sha256(raw.encode("utf-8")).hexdigest()[:16]
        if version != data.get("version"):
            raise ValueError("Wrong package version")
        assets = {}
        for name, digest in files.items():
            if name not in {audio, "show.js"} and not ASSET.fullmatch(name):
                raise ValueError("Unexpected asset path")
            path = root / name
            assets[name] = _check_file(path)
            with path.open("rb") as stream:
                if file_digest(stream, "sha256").hexdigest() != digest:
                    raise ValueError("Changed show asset")
        show = json.loads((root / "data/show.json").read_text(encoding="utf-8"))
        if not isinstance(show, dict) or show.get("end") != duration:
            raise ValueError("Inconsistent timeline")
        return LocalShow(root, version, duration, assets, audio)
    except (OSError, ValueError, RuntimeError) as error:
        LOGGER.warning("Skipping local show %s (%s)", performance, type(error).__name__)
        return None
