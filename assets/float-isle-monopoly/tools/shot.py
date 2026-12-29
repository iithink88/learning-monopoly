# -*- coding: utf-8 -*-
"""Playwright smoke-shot: 打开构建产物并截图 / 收集控制台错误"""
import sys, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / ".work" / "shots"
OUT.mkdir(parents=True, exist_ok=True)
GAME = "02_浮岛大富翁_学习游戏.html"
LEARN = "01_学习网页_游戏化学习法.html"


def smoke_game():
    logs = []
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome", args=["--allow-file-access-from-files"])
        ctx = b.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1)
        page = ctx.new_page()
        page.on("console", lambda m: logs.append(f"[{m.type}] {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
        page.goto((ROOT / GAME).as_uri())
        page.wait_for_timeout(900)
        page.screenshot(path=str(OUT / "g_home.png"))
        page.click("#btn-go-setup"); page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / "g_setup1.png"))
        page.click("#btn-s1-next"); page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / "g_setup2.png"))
        page.click("#btn-start-game"); page.wait_for_timeout(1800)
        page.screenshot(path=str(OUT / "g_game.png"))
        print("\n".join(logs[:30]) or "no console errors")
        b.close()


if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "game"
    if which == "game":
        smoke_game()
