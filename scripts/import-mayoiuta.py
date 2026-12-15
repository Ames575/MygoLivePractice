"""Install the supplied local performance in the simulator's existing music library."""
import argparse
import base64
import json
from pathlib import Path
import re
import subprocess

root = Path(__file__).resolve().parents[1]


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Unexpected native runtime near {old[:55]}")
    return text.replace(old, new)


def lights(tracks):
    for track in tracks:
        if track["type"] == "LightAnimationTrack":
            yield track["name"], [
                [round(c["m_Start"], 6), round(c["m_Duration"], 6), c["m_DisplayName"].lower()]
                for c in track["clips"]
            ]
        yield from lights(track.get("children", []))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Native 489 preview HTML")
    parser.add_argument("logo", type=Path, help="MyGO WebP logo")
    parser.add_argument("fflate", type=Path, help="Directory containing fflate.min.js and fflate-LICENSE")
    parser.add_argument("--timeline", type=Path)
    parser.add_argument("--output-dir", type=Path,
                        help="Build a server installation outside the checkout, without editing the playlist")
    args = parser.parse_args()
    timeline = args.timeline or args.source.parent.parent / "work/timeline/timelines.json"
    cues = dict(lights(json.loads(timeline.read_text())["mv_scene_489"]["tracks"]))
    native = re.findall(r"<script>(.*?)</script>", args.source.read_text(), re.S)
    if len(native) != 10 or len(cues) != 6:
        raise ValueError("Expected the native 489 performance and its six light tracks")
    for i, token in {1:"window.nativeSource=", 2:"window.applyLivePose=", 3:"window.updateStrap=",
                     5:"window.gameProp=", 6:"window.animateKit=", 7:"window.animatePick=",
                     8:"window.bgm489="}.items():
        if token not in native[i]:
            raise ValueError(f"Missing native module {token}")

    native[2] = replace_once(native[2],
        "document.getElementById('gear').getAttribute('aria-pressed')!=='false'", "true")
    # The same color map supplies opaque surfaces and hair / clothing cutouts.
    # r128 passes through its alpha even on opaque meshes. A define keeps
    # the corrected shader variant distinct in Three's program cache.
    native[2] = replace_once(native[2], "mat.onBeforeCompile=(program)=>{", """
      if(part.alpha==='OPAQUE')mat.defines={...mat.defines,MAYO_OPAQUE:1};
      mat.onBeforeCompile=(program)=>{""")
    native[2] = replace_once(native[2], "vec3 src=diffuseColor.rgb;", """#ifdef MAYO_OPAQUE
            diffuseColor.a=1.0;
          #endif
          vec3 src=diffuseColor.rgb;""")
    data = {"logo": base64.b64encode(args.logo.read_bytes()).decode("ascii"), "lights": cues}
    if args.output_dir:
        args.output_dir.mkdir(parents=True, exist_ok=False)
    js = (args.output_dir or root / "assets") / "mayoiuta.local.js"
    mp3 = (args.output_dir or root / "music") / "迷星叫.mp3"
    if not args.output_dir:
        manifest = root / "music/playlist.js"
        current = manifest.read_text()
        entry = {"file": mp3.name, "title": "迷星叫", "bpm": 190, "performance": "mayoiuta"}
        header, sep, tracks = current.partition("window.BGM_LIST = ")
        if not sep:
            raise ValueError("Missing BGM_LIST")
        playlist = [entry] + [s for s in json.loads(tracks.strip().rstrip(";"))
                              if (s.get("file") if isinstance(s, dict) else s) != mp3.name]

    # The MP3 ends early. Keep the last 5.92 seconds of movement, including
    # on guests and when looping, using the existing shared media clock.
    song = base64.b64decode(json.loads(native[8].split("window.bgm489=")[1].strip().rstrip(";")))
    length = 6229 / 60
    subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-i", "pipe:0",
                    "-af", f"apad=whole_dur={length}", "-t", str(length),
                    "-c:a", "libmp3lame", "-b:a", "320k", "-f", "mp3", str(mp3.with_suffix(".tmp"))],
                   input=song, check=True)
    with js.with_suffix(".tmp").open("w") as output:
        print("/*", (args.fflate / "fflate-LICENSE").read_text(), "*/", file=output)
        print((args.fflate / "fflate.min.js").read_text(), file=output)
        for i in (1, 2, 3, 5, 6, 7):
            print(";", native[i], file=output)
        print(";window.mayoSet=" + json.dumps(data) + ";", file=output)
    js.with_suffix(".tmp").replace(js)
    mp3.with_suffix(".tmp").replace(mp3)
    if not args.output_dir:
        manifest.write_text(header + sep + json.dumps(playlist, indent=2, ensure_ascii=False) + ";\n")
    print(f"Installed {mp3.name} ({js.stat().st_size:,} bytes of performance data)")


if __name__ == "__main__":
    main()
