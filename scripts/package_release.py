"""Build the installable Fusion add-in ZIP from the checked-out release files."""
import argparse
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
NAME = "ParametricGuitarFretboardMaker"
RELEASE_FILES = (
    "LICENSE",
    f"{NAME}.manifest",
    f"{NAME}.py",
    "config.py",
)
RUNTIME_DIRS = ("commands", "lib", "schema", "templates", "ui_dist")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tag", help="Require a release tag matching the manifest version.")
    parser.add_argument("--output", type=Path, default=ROOT / "dist")
    args = parser.parse_args()

    manifest = json.loads((ROOT / f"{NAME}.manifest").read_text(encoding="utf-8"))
    version = manifest["version"]
    if re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version) is None:
        parser.error(f"Expected a numeric manifest version, got {version!r}")
    if args.tag and args.tag != f"v{version}":
        parser.error(f"Tag {args.tag!r} does not match manifest version {version!r}")

    required = (*RELEASE_FILES, "ui_dist/index.html")
    for filename in required:
        if not (ROOT / filename).is_file():
            raise FileNotFoundError(f"Missing release file: {filename}")

    files = [ROOT / filename for filename in RELEASE_FILES]
    for dirname in RUNTIME_DIRS:
        runtime = ROOT / dirname
        if not runtime.is_dir():
            raise FileNotFoundError(f"Missing runtime directory: {dirname}")
        files.extend(
            path for path in runtime.rglob("*")
            if path.is_file() and all(
                not part.startswith(".") and part != "__pycache__"
                for part in path.relative_to(runtime).parts
            ) and path.suffix not in {".pyc", ".pyo"}
        )

    args.output.mkdir(parents=True, exist_ok=True)
    package = args.output / f"{NAME}-{version}.zip"
    with ZipFile(package, "w", ZIP_DEFLATED) as archive:
        for path in sorted(files):
            archive.write(path, (Path(NAME) / path.relative_to(ROOT)).as_posix())
    print(package)


if __name__ == "__main__":
    main()
