"""Build editable model and motion sources into the two local concert loaders."""

import argparse
from hashlib import sha256
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from mayoiuta_source import build_mayoiuta
from tanebi_source import build_tanebi


def build(output, check):
    root = Path(__file__).resolve().parents[1] / "performances"
    sources = {
        "mayoiuta.local.js": build_mayoiuta(root),
        "tanebi.local.js": build_tanebi(root / "tanebi"),
    }
    if output:
        output.mkdir(exist_ok=True, parents=True)
    # Write both files before replacing either. Never copy or touch local audio.
    with TemporaryDirectory(dir=output) as folder:
        for name, content in sources.items():
            path = Path(folder) / name
            path.write_bytes(content)
            if check:
                subprocess.run(["node", "--check", str(path)], check=True)
            print(f"{sha256(content).hexdigest()}  {name}")
        if output:
            for name in sources:
                (Path(folder) / name).replace(output / name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--output-dir", type=Path, help="Write both loaders to this local directory")
    mode.add_argument("--check", action="store_true", help="Build in a temporary directory and check both loaders with Node")
    args = parser.parse_args()
    build(args.output_dir, args.check)


if __name__ == "__main__":
    main()
