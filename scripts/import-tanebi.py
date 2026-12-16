"""Build a local concert add-on from the reviewed, self-contained 7th performance."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory

EXPECTED = "5241a2fa4fb61b980d191dc6673698ad98444b3d96f18d934fffca5484ba06a8"


def between(source, start, end):
    i = source.index(start)
    return source[i:source.index(end, i)]


def make_concert(source):
    page = (source / "焚音打-双吉他与独奏对照.html").read_bytes()
    if sha256(page).hexdigest() != EXPECTED:
        raise ValueError("Unreviewed source. Recheck the runtime, export and timing before importing.")
    scripts = [s.decode() for s in re.findall(rb"<script[^>]*>(.*?)</script>", page, re.S)]
    score = json.loads((source / "score.json").read_text())
    embedded = json.JSONDecoder().raw_decode(scripts[34].split("window.songScore=", 1)[1])[0]
    edit = json.JSONDecoder().raw_decode(scripts[23].split("window.liveEdit=", 1)[1])[0]
    events = [e for track in score["tracks"].values() for e in track]
    if (len(scripts) != 36 or score != embedded or score["samples"] != 13946880
            or len(events) != 5575 or max(e["bar"] for e in events) != 250 or len(edit) != 130):
        raise ValueError("Expected the reviewed 250 bars, 5575 events, 130 cuts and original audio clock")

    # The host supplies its own live multiplayer audience. Keep the new camera
    # path, hall, truss and lighting, but skip all fake crowd meshes and deck.
    rig = scripts[24]
    rig = rig.replace("cast,root,score){", "cast,root,score,stageRoot){")
    rig = rig.replace("const audience=new T.Group();root.add(audience);", "")
    rig = rig.replace(between(rig, " let seed=1122;", " const lamps=[]"), "")
    rig = rig.replace(between(rig, "audience.visible=on&&wide;", "   for(const x of wall)"), "\n")
    rig = rig.replace("root.traverse(", "stageRoot.traverse(")
    if "audience." in rig or "crowd(" in rig:
        raise ValueError("Unexpected offline audience")
    scripts[24] = rig
    scripts[30] = between(scripts[30], "window.createRaanaResponse=", "window.createRunInertia=")
    scripts[34] = "window.songScore=" + json.dumps(score, separators=(",", ":")) + ";"
    # Import the actual code after build-time substitutions, never the baseline
    # player, original chords, alternate take, media elements or inspection UI.
    src = "\n;\n".join(scripts[i] for i in [0, *range(5, 21), *range(23, 33), 34])
    names = sorted(set(re.findall(r"window\.(\w+)", src)) - {"THREE", "originalTake", "castMotion"})
    src = re.sub(r"window\.(?!THREE\b)(\w+)", r"\1", src)
    adapter = Path(__file__).with_name("tanebi-adapter.js").read_text()
    adapter = adapter.replace("// LOAD_POSE", between(scripts[35], " function loadPose(", " const originalScore="))
    adapter = adapter.replace("// GROOVE", between(scripts[35], " function indexOf(", " const aim=V()"))
    return ("(()=>{\n'use strict';\nconst originalTake=false,castMotion=true;\nlet "
            + ",".join(names) + ";\n" + src + "\n;\n" + adapter + "\n})();\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="tanebi-live directory")
    parser.add_argument("output", type=Path, help="Private installation outside the repository")
    parser.add_argument("--reuse-audio", action="store_true", help="Keep the existing 7th MP3")
    args = parser.parse_args()
    song = json.loads((args.source / "study/song.json").read_text())
    if song["masterStart"] != 0 or song["delay"] != .038 or song["take"] != "7th":
        raise ValueError("Unexpected source clock")
    data = make_concert(args.source / "预副歌核对")
    args.output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=args.output) as staging:
        bundle = Path(staging) / "tanebi.local.js"
        bundle.write_text(data)
        subprocess.run(["node", "--check", bundle], check=True)
        audio = Path(staging) / "焚音打.mp3"
        target = args.output / audio.name
        if not args.reuse_audio:
            subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", song["master"],
                            "-vn", "-map", "0:a:0", "-af", "atrim=end_sample=13946880,asetpts=PTS-STARTPTS",
                            "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "224k", audio], check=True)
            audio.replace(target)
        if not target.is_file():
            raise ValueError("Missing 7th recording")
        bundle.replace(args.output / bundle.name)
    print("Tanebi 7th installed locally, 250 bars, 5575 events, 130 shots")


if __name__ == "__main__":
    main()
