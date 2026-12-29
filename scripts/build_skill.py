# -*- coding: utf-8 -*-
"""Rebuild the two self-contained HTML deliverables from this skill's bundled sources.

Usage:
    python build_skill.py [output_dir]
    python build_skill.py C:/path/to/share --only game
"""
import argparse
import pathlib
import shutil
import subprocess
import sys

SKILL_ROOT = pathlib.Path(__file__).resolve().parent.parent
PROJECT = SKILL_ROOT / "assets" / "float-isle-monopoly"
OUTPUTS = [
    ("learn", "01_学习网页_游戏化学习法.html"),
    ("game", "02_浮岛大富翁_学习游戏.html"),
]


def main() -> int:
    ap = argparse.ArgumentParser(description="Build offline single-file HTML learning Monopoly.")
    ap.add_argument("output_dir", nargs="?", default=str(pathlib.Path.cwd()), help="Directory for output HTML files")
    ap.add_argument("--only", choices=["learn", "game"], help="Build only one deliverable")
    args = ap.parse_args()

    out_dir = pathlib.Path(args.output_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    targets = [t for t in OUTPUTS if not args.only or t[0] == args.only]
    cmd = [sys.executable, str(PROJECT / "build.py")] + [t[0] for t in targets]
    proc = subprocess.run(cmd, cwd=str(PROJECT), capture_output=True, text=True)
    if proc.returncode != 0:
        print(proc.stdout, proc.stderr, sep="\n", file=sys.stderr)
        return proc.returncode
    print(proc.stdout.strip())

    for key, name in targets:
        src = PROJECT / name
        dst = out_dir / name
        shutil.copy2(src, dst)
        print(f"[copy] {dst}  ({dst.stat().st_size / 1024:.0f} KB)")
    print("提示：两份 HTML 请放在同一目录，以保留互相跳转链接。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
