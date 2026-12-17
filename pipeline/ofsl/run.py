"""Command line entry point.

    python -m ofsl.run --out ../public/data [--previous path/to/release-full.json]

Exit status 1 means the release failed validation and must not be published.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from .build import build, validate, write


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Build the Ontario Food System Resilience Lab data release.")
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--previous", type=Path, help="previous release-full.json, used when a source fails")
    ap.add_argument("--only", nargs="*", help="limit to these source IDs (for testing)")
    args = ap.parse_args(argv)

    previous = None
    if args.previous and args.previous.exists():
        previous = json.loads(args.previous.read_text(encoding="utf-8"))
    release = build(previous, set(args.only) if args.only else None)
    problems = validate(release)
    for s in release["sources"]:
        print(f"{s['id']:7} {s['status']:6} latest={s.get('latest_period')} {s.get('note') or ''}")
    if problems:
        print("Release not written:", *problems, sep="\n  ", file=sys.stderr)
        return 1
    write(release, args.out)
    print(f"Release {release['release_id']}: {release['sources_ok']} of {release['sources_total']} sources current.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
