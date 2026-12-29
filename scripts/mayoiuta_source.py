"""Reassemble the native 489 loader without running JS or reading a recording."""

from base64 import b64encode
import json
from pathlib import Path
import zlib


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Unexpected native runtime near {old[:55]}")
    return text.replace(old, new)


def adapt_rig(script):
    script = replace_once(
        script, "document.getElementById('gear').getAttribute('aria-pressed')!=='false'", "true"
    )
    # The same color map supplies opaque surfaces and hair / clothing cutouts.
    # r128 passes through its alpha even on opaque meshes. A define keeps
    # the corrected shader variant distinct in Three's program cache.
    script = replace_once(script, "mat.onBeforeCompile=(program)=>{", """
      if(part.alpha==='OPAQUE')mat.defines={...mat.defines,MAYO_OPAQUE:1};
      mat.onBeforeCompile=(program)=>{""")
    script = replace_once(script, "vec3 src=diffuseColor.rgb;", """#ifdef MAYO_OPAQUE
            diffuseColor.a=1.0;
          #endif
          vec3 src=diffuseColor.rgb;""")
    return script


def compact(data):
    return json.dumps(data, separators=(",", ":"), allow_nan=False)


def metadata(path):
    return json.loads(path.read_text(encoding="utf-8"))


def binary(path, size=None):
    data = path.read_bytes()
    if path.suffix == ".webp" and (data[:4] != b"RIFF" or data[8:12] != b"WEBP"):
        raise ValueError(f"Expected a WebP texture: {path}")
    # Preserve the compressed stream. Recompressing changes the browser cache key.
    raw = zlib.decompress(data) if path.suffix == ".zlib" else data
    if not raw or (size is not None and len(raw) != size):
        raise ValueError(f"Invalid data size in {path}")
    return b64encode(data).decode("ascii")


def component(name):
    if not name.isidentifier():
        raise ValueError(f"Invalid model component: {name!r}")
    return name


def textures(folder, keys, suffix=""):
    result = {}
    for key in keys:
        path = folder / (key + suffix)
        if path.suffix != ".webp" or not path.resolve().is_relative_to(folder.resolve()):
            raise ValueError(f"Invalid texture name: {key!r}")
        result[key] = binary(path)
    return result


def actor(folder, motion, frames):
    model = metadata(folder / "model.json")
    rig = model["rig"]
    for mesh, skin in zip(model["meshes"], rig["skins"], strict=True):
        source = folder / component(mesh["name"])
        for key in ("xyz", "normal", "uv", "joints", "weights", "idx"):
            mesh[key] = binary(source / (key + ".zlib"))
        mesh["bind"] = binary(source / "bind.zlib", len(skin) * 64)
        if "active" in mesh:
            mesh["delta"] = binary(source / "delta.zlib")
            mesh["active"] = mesh.pop("active")

    # Match the native loader's field order as well as its 60 Hz frame strides.
    return {
        "meshes": model["meshes"], "rig": rig, "targets": model["targets"],
        "pose": binary(motion / "pose.zlib", frames * (3 + 4 * len(model["targets"])) * 2),
        "alt": model["alt"], "off": binary(motion / "off.zlib", frames * len(model["alt"]) * 8),
        "facial": binary(motion / "facial.zlib", frames * 32 * 2),
        "high": model["high"], "channels": model["channels"],
        "goals": binary(motion / "goals.zlib", frames * 16 * 4),
    }


def instruments(models):
    data = metadata(models / "instruments.json")
    for name, parts in data["parts"].items():
        for part in parts:
            path = models / "instruments" / component(name) / (component(part["name"]) + ".zlib")
            part["geometry"] = binary(path, 32 * part["n"] + 2 * part["k"])
            if part["texture"] not in data["textures"]:
                raise ValueError(f"Missing texture for {name}/{part['name']}")
    data["textures"] = textures(models / "textures", data["textures"], ".webp")
    return data


def drums(models, song, frames):
    skin = metadata(models / "drums.json")
    for name, part in skin.items():
        component(name)
        part["vertices"] = binary(models / "instruments" / "Taki" / (name + ".vertices.zlib"))
        part["delta"] = binary(song / "Taki" / (name + ".delta.zlib"), frames * part["n"] * 12 * 2)
    return {"n": frames, "skin": skin, "chair": binary(song / "Taki/chair.zlib", frames * 12)}


def picks(models, song, frames):
    result = {}
    for name, part in metadata(models / "picks.json").items():
        path = models / "instruments" / component(name) / "pick.bin"
        result[name] = {
            "geometry": binary(path, 32 * part["n"] + 2 * part["k"]), **part,
            "clip": binary(song / name / "pick.zlib", frames * 7 * 2),
        }
    return result


def build_mayoiuta(root: Path) -> bytes:
    """Build the same script as import-mayoiuta.py from the tracked components."""
    models, song = root / "models", root / "mayoiuta"
    meta = metadata(song / "timeline.json")
    frames = meta["N"]
    actors = {name: actor(models / "actors" / component(name), song / name, frames) for name in meta["names"]}
    maps = textures(models / "textures", metadata(models / "textures.json"))
    for model in actors.values():
        for mesh in model["meshes"]:
            for part in mesh["parts"]:
                if part["texture"] not in maps or part["shade"] not in maps:
                    raise ValueError(f"Missing texture for {part['material']}")
    source = {"actors": actors, "tex": maps, "meta": meta,
              "track": binary(song / "track.zlib", frames * 10 * 8 * 4)}
    scene = {"logo": binary(models / "logo.webp"), "lights": metadata(song / "lights.json")}

    def module(name, payload):
        template = (models / (name + ".js")).read_text(encoding="utf-8")
        return replace_once(template, "})(DATA);", "})(" + compact(payload) + ");")

    parts = [
        (root / "vendor/fflate-0.6.9.min.js").read_text(encoding="utf-8") + "\n",
        "window.nativeSource=" + compact(source) + ";\n\n",
        adapt_rig((song / "performance.js").read_text(encoding="utf-8")) + "\n\n",
        (models / "straps.js").read_text(encoding="utf-8") + "\n\n",
        module("instruments", instruments(models)) + "\n",
        module("drums", drums(models, song, frames)) + "\n",
        module("picks", picks(models, song, frames)) + "\n",
    ]
    # These boundaries are also consumed by the server's stage splitter.
    return ("; \n".join(parts) + ";window.mayoSet=" + json.dumps(scene) + ";\n").encode("utf-8")
