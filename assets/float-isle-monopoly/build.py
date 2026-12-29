# -*- coding: utf-8 -*-
"""
Build script: assembles src/<name>/index.html (+ css / js) into a single
self-contained HTML file with all images inlined as base64 WebP data URIs.

Usage:  python build.py
"""
import base64
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent
OPT = ROOT / "assets" / "opt"

OUTPUT = {
    "game": ROOT / "02_浮岛大富翁_学习游戏.html",
    "learn": ROOT / "01_学习网页_游戏化学习法.html",
}


def data_uri(name: str) -> str:
    p = OPT / (name + ".webp")
    if not p.exists():
        raise FileNotFoundError(p)
    return "data:image/webp;base64," + base64.b64encode(p.read_bytes()).decode("ascii")


def build(name: str) -> None:
    src = ROOT / "src" / name
    html = (src / "index.html").read_text(encoding="utf-8")

    # {{FILE:xxx.css}} / {{FILE:xxx.js}} -> inline file contents
    def repl_file(m):
        fn = src / m.group(1)
        return fn.read_text(encoding="utf-8")

    html = re.sub(r"\{\{FILE:([^}]+)\}\}", repl_file, html)

    # {{A:name}} -> image data uri
    def repl_asset(m):
        return data_uri(m.group(1))

    html = re.sub(r"\{\{A:([a-zA-Z0-9_]+)\}\}", repl_asset, html)

    # cross links between the two deliverables (URL-encoded Chinese filename)
    from urllib.parse import quote
    links = {
        "LINK_LEARN": "01_" + quote("学习网页_游戏化学习法") + ".html",
        "LINK_GAME": "02_" + quote("浮岛大富翁_学习游戏") + ".html",
    }
    for k, v in links.items():
        html = html.replace("{{" + k + "}}", v)

    out = OUTPUT[name]
    out.write_text(html, encoding="utf-8")
    size_kb = out.stat().st_size / 1024
    print(f"[build] {out.name}: {size_kb:.0f} KB")

    left = re.findall(r"\{\{[^}]+\}\}", html)
    if left:
        print("  WARNING unresolved placeholders:", left[:5])


if __name__ == "__main__":
    names = sys.argv[1:] or list(OUTPUT.keys())
    for n in names:
        build(n)
