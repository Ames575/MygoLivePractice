"""Validate the configured live performances over a loopback HTTP connection."""

import argparse
import gzip
from hashlib import file_digest, sha256
from http.client import HTTPConnection, HTTPException
import json
import os
from pathlib import Path
import re
import sys
from urllib.parse import quote


SONGS = {"mayoiuta": "迷星叫.mp3", "tanebi": "焚音打.mp3"}
VERSION = re.compile(r"[a-f0-9]{12}-[a-f0-9]{12}")
PREFIX = "/assets/concert/"
ACTORS = ("Anon", "Soyo", "Tomori", "Taki", "Raana")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def expected_tracks(env):
    """Derive the same version as the server, independently of the manifest."""
    result = {}
    for name, song in SONGS.items():
        directory = env.get(f"MYGO_{name.upper()}_DIR")
        pin = env.get(f"MYGO_LIVE_{name.upper()}_VERSION")
        if not directory:
            require(not pin, f"{name} version set without a directory")
            continue
        root = Path(directory)
        require(root.is_absolute() and root.is_dir(), f"Missing {name} directory")
        digests = []
        for path in (root / f"{name}.local.js", root / song):
            require(not path.is_symlink() and path.is_file() and path.stat().st_size, f"Invalid {path.name}")
            with path.open("rb") as source:
                digests.append(file_digest(source, "sha256").hexdigest()[:12])
        version = "-".join(digests)
        if VERSION.fullmatch(root.name):
            require(root.name == version, f"{name} data differs from versioned directory")
        require(not pin or pin == version, f"{name} version mismatch")
        result[name] = (version, root / song)
    require("mayoiuta" in result, "The base performance is required")
    return result


def stage_parts(stage):
    """Validate URL types, deduplicate shared textures and check the idle layout."""
    urls = set()

    def add(url, suffix):
        require(isinstance(url, str) and re.fullmatch(PREFIX + "[a-f0-9]{24}" + re.escape(suffix), url),
                f"Malformed stage URL for {suffix}")
        urls.add(url)

    for layout in (stage, stage["mobile"]):
        add(layout["script"], ".mayoiuta.local.js")
        require(isinstance(layout["textures"], list) and layout["textures"], "Missing textures")
        for url in layout["textures"]:
            add(url, ".webp")
    require(len(stage["mobile"]["textures"]) == len(stage["textures"]), "Incomplete mobile textures")
    idle = stage["idle"]
    add(idle["url"], ".bin")
    targets = {(actor, key) for actor in ACTORS for key in ("pose", "off", "goals")}
    require(len(idle["targets"]) == len(idle["sizes"]) == len(stage["motion"]) == len(targets)
            and {tuple(pair) for pair in idle["targets"]} == targets
            and all(type(size) is int and size > 0 for size in idle["sizes"]), "Invalid idle metadata")
    for url in stage["motion"]:
        add(url, ".bin")
    return urls


def request(conn, path, status, headers=None):
    # http.client never follows redirects or uses a system proxy.
    conn.request("GET", path, headers=headers or {})
    response = conn.getresponse()
    require(response.status == status, f"{path}: expected HTTP {status}, got {response.status}")
    return response


def verify(conn, expected, match=None):
    with request(conn, "/music/playlist.js", 200) as response:
        body = response.read(1024 * 1024 + 1)
    require(len(body) <= 1024 * 1024, "Unexpected playlist size")
    source = body.decode("utf-8").partition("const tracks = ")[2]
    tracks, _ = json.JSONDecoder().raw_decode(source)
    by_name = {item["performance"]: item for item in tracks}
    require(len(tracks) == len(expected) and by_name.keys() == expected.keys(), "Unexpected concert list")
    digest = sha256(body).hexdigest()
    require(match is None or match == digest, "Activated playlist differs from staged playlist")
    for name, (version, audio) in expected.items():
        track = by_name[name]
        require(track["version"] == version and track["file"] == audio.name, f"Wrong {name} version or file")
        length = audio.stat().st_size
        end = min(127, length - 1)
        url = f"/music/{quote(audio.name)}?v={version}"
        with request(conn, url, 206, {"Range": f"bytes=0-{end}"}) as response, audio.open("rb") as source:
            require(response.getheader("Content-Range") == f"bytes 0-{end}/{length}"
                    and response.read(end + 2) == source.read(end + 1), f"Wrong audio range for {name}")

    stage = by_name["mayoiuta"]["stage"]
    parts = stage_parts(stage)
    # On activation the entire playlist must match. Probe just the two loaders
    # and idle pack again, instead of reading every texture during cutover.
    if match:
        parts = {stage["script"], stage["mobile"]["script"], stage["idle"]["url"]}
    for url in sorted(parts):
        expected_hash = url.removeprefix(PREFIX)[:24]
        with request(conn, url, 200) as response:
            require(file_digest(response, "sha256").hexdigest()[:24] == expected_hash,
                    f"Partition digest mismatch for {url}")
        if url.endswith(".js"):
            with request(conn, url, 200, {"Accept-Encoding": "gzip"}) as response:
                require(response.getheader("Content-Encoding") == "gzip", "Missing compressed loader")
                with gzip.GzipFile(fileobj=response) as source:
                    require(file_digest(source, "sha256").hexdigest()[:24] == expected_hash,
                            f"Compressed loader mismatch for {url}")
    print(f"mygo-live: verified {len(tracks)} concerts, {len(parts)} unique stage assets", file=sys.stderr)
    return digest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("port", type=int)
    parser.add_argument("--match", help="Shallow activation check against staged playlist SHA-256")
    args = parser.parse_args()
    conn = HTTPConnection("127.0.0.1", args.port, timeout=8)
    try:
        print(verify(conn, expected_tracks(os.environ), args.match))
    except (OSError, EOFError, HTTPException, LookupError, TypeError, ValueError) as error:
        raise SystemExit(f"mygo-live: concert validation failed: {error}") from error
    finally:
        conn.close()


if __name__ == "__main__":
    main()
