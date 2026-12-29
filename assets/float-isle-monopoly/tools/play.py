# -*- coding: utf-8 -*-
"""自动通关测试：模拟人类玩家完整打完一局，并在关键节点截图"""
import sys, pathlib, time, json
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / ".work" / "shots"; OUT.mkdir(parents=True, exist_ok=True)
GAME = "02_浮岛大富翁_学习游戏.html"
ROUNDS = sys.argv[1] if len(sys.argv) > 1 else "6"


def main():
    logs = []
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome", args=["--allow-file-access-from-files"])
        ctx = b.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1)
        page = ctx.new_page()
        page.on("console", lambda m: logs.append(f"[{m.type}] {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
        page.goto((ROOT / GAME).as_uri())
        page.wait_for_timeout(700)
        page.click("#btn-go-setup"); page.wait_for_timeout(400)
        page.screenshot(path=str(OUT / "p_setup1.png"))
        page.click("#btn-s1-next"); page.wait_for_timeout(400)
        page.click(f'#seg-rounds button[data-v="{ROUNDS}"]'); page.wait_for_timeout(150)
        page.screenshot(path=str(OUT / "p_setup2.png"))
        page.click("#btn-start-game"); page.wait_for_timeout(1400)
        page.screenshot(path=str(OUT / "p_game_start.png"))

        seen = set()
        t0 = time.time(); last_action = time.time(); idle = 0
        reason = ""
        while time.time() - t0 < 240:
            if page.locator(".settle-veil").count():
                reason = "settled"; break
            # 1) quiz
            if page.locator(".quiz-modal").count():
                idle = 0
                if "quiz" not in seen:
                    seen.add("quiz"); page.wait_for_timeout(120); page.screenshot(path=str(OUT / "p_quiz.png"))
                if page.locator("#q-continue:not(.hidden)").count():
                    if "quiz_after" not in seen:
                        seen.add("quiz_after"); page.wait_for_timeout(100); page.screenshot(path=str(OUT / "p_quiz_after.png"))
                    page.locator("#q-continue").click(); page.wait_for_timeout(260); continue
                if page.locator("#q-fill-input").count():
                    if page.locator("#q-fill-input:not([disabled])").count():
                        page.fill("#q-fill-input", "测试答案"); page.keyboard.press("Enter")
                    page.wait_for_timeout(350); continue
                opts = page.locator(".quiz-modal .q-opt:not([disabled])")
                if opts.count():
                    opts.first.click()
                page.wait_for_timeout(350); continue
            # 2) chance card
            if page.locator(".chance-modal").count():
                idle = 0
                if "chance" not in seen:
                    seen.add("chance"); page.wait_for_timeout(100); page.screenshot(path=str(OUT / "p_chance.png"))
                page.locator("#ch-ok").click(); page.wait_for_timeout(300); continue
            # 3) item picker
            if page.locator(".item-modal").count():
                idle = 0
                if "item" not in seen:
                    seen.add("item"); page.wait_for_timeout(80); page.screenshot(path=str(OUT / "p_item.png"))
                page.locator(".item-card").first.click(); page.wait_for_timeout(300); continue
            # 4) choice modal
            if page.locator(".choice-modal").count():
                idle = 0
                if "choice" not in seen:
                    seen.add("choice"); page.wait_for_timeout(100); page.screenshot(path=str(OUT / "p_choice.png"))
                prim = page.locator(".choice-modal .choice-btn.primary:not([disabled])")
                if prim.count(): prim.first.click()
                else: page.locator(".choice-modal .choice-btn:not([disabled])").first.click()
                page.wait_for_timeout(300); continue
            # 5) roll
            if page.locator("#btn-roll:not([disabled])").count():
                idle = 0
                if "roll" not in seen:
                    seen.add("roll")
                page.locator("#btn-roll").click(); page.wait_for_timeout(320); continue
            page.wait_for_timeout(260)
            idle += 1
            if idle % 24 == 0:
                st = page.evaluate("() => G ? ({phase:G.phase, cur:G.cur, ai:G.players[G.cur].isAI, bank:G.players[G.cur].bankrupt, round:G.round, turns:G.turns, over:G.over, modals: document.querySelectorAll('.modal-veil').length, turn: document.querySelector('#hud-turn').textContent}) : null")
                print("state:", st)
                if idle > 90: reason = "stalled"; break
        page.wait_for_timeout(900)
        page.screenshot(path=str(OUT / "p_settle.png"))
        # toggle only-wrong filter
        try:
            if page.locator(".filter-chip").count():
                page.locator(".filter-chip").nth(1).click(); page.wait_for_timeout(250)
                page.screenshot(path=str(OUT / "p_settle_wrong.png"))
        except Exception as e:
            print("filter err", e)
        st = page.evaluate("() => G ? ({turns:G.turns, over:G.over, asked:G.asked.length, players:G.players.map(p=>({n:p.name,coins:p.coins,correct:p.stats.correct,wrong:p.stats.wrong,b: p.bankrupt, prop:G.owner.filter(o=>o===p.id).length, pet:p.petExp}))}) : null")
        print("reason:", reason, "elapsed:", round(time.time() - t0, 1), "s")
        print(json.dumps(st, ensure_ascii=False))
        print("\n".join(logs[:30]) or "no console errors")
        b.close()


if __name__ == "__main__":
    main()
