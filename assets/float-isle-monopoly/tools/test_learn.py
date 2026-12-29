# -*- coding: utf-8 -*-
"""Playwright end-to-end test for the learning webpage + cross-links."""
import pathlib
import time
from urllib.parse import unquote
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
LEARN = ROOT / "01_学习网页_游戏化学习法.html"
GAME = ROOT / "02_浮岛大富翁_学习游戏.html"
OUT = ROOT / ".work" / "learn_shots"
OUT.mkdir(parents=True, exist_ok=True)

errors = []


def run(pw):
    browser = pw.chromium.launch(
        executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        headless=True,
    )
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    page = ctx.new_page()
    page.set_default_timeout(10000)
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))

    page.goto(LEARN.as_uri(), wait_until="load")
    page.wait_for_timeout(1500)

    # 逐个滚动，触发 reveal 与统计数字滚动
    for sec in ["hero", "s1", "s2", "s3", "s4", "s5", "s6", "quiz"]:
        page.locator(f"#{sec}").scroll_into_view_if_needed()
        page.wait_for_timeout(350)
    page.locator("#hero").scroll_into_view_if_needed()
    page.wait_for_timeout(1300)

    stats = [b.inner_text() for b in page.locator("#hero-stats [data-count]").all()]
    print("hero stats:", stats)
    assert stats == ["67", "16,246", "7,579", "1,282"], stats
    page.screenshot(path=str(OUT / "l_hero.png"))

    # 第 1 关：时间轴切换
    page.locator("#s1").scroll_into_view_if_needed()
    page.locator(".chapter-btn").nth(1).click()
    assert "16246" in page.locator("#chapter-detail").inner_text()
    page.screenshot(path=str(OUT / "l_s1.png"))

    # 第 2 关：闭环节点
    page.locator("#s2").scroll_into_view_if_needed()
    page.locator(".loop-node").nth(4).click()
    assert page.locator("#lc-title").inner_text()
    print("loop node:", page.locator("#lc-title").inner_text())
    page.screenshot(path=str(OUT / "l_s2.png"))

    # 第 3 关：诊断练习 3 题
    page.locator("#s3").scroll_into_view_if_needed()
    for i in range(3):
        page.locator("#diag-body .diag-opt").first.click()
        page.locator("#diag-body .diag-next").click()
    assert "诊断完成" in page.locator("#diag-body").inner_text()
    print("diag:", page.locator("#diag-prog").inner_text())

    # 第 4 关：一题体验，点击正确选项
    page.locator("#s4").scroll_into_view_if_needed()
    correct = page.evaluate("DEMO_Q[0].a")
    page.locator(".dq-opt").nth(correct).click()
    ledger = page.locator("#demo-ledger-body").inner_text()
    assert "合计到账" in ledger
    print("demo ledger:", ledger.replace("\n", " | ")[:120])
    page.screenshot(path=str(OUT / "l_s4.png"))

    # 第 5 关：只看错题筛选
    page.locator("#s5").scroll_into_view_if_needed()
    all_visible = page.locator("#paper-items .pq:visible").count()
    page.locator('.fchip[data-f="wrong"]').click()
    wrong_visible = page.locator("#paper-items .pq:visible").count()
    print("paper filter:", all_visible, "->", wrong_visible)
    assert all_visible == 4 and wrong_visible == 1, (all_visible, wrong_visible)
    page.screenshot(path=str(OUT / "l_s5.png"))

    # 第 6 关：格式切换与清单
    page.locator("#s6").scroll_into_view_if_needed()
    page.locator('#fmt-tabs button[data-fmt="json"]').click()
    assert '"q"' in page.locator("#fmt-code").inner_text() and '"answer"' in page.locator("#fmt-code").inner_text()
    for i in range(5):
        page.locator(f'.cl-item[data-i="{i}"]').click()
    assert page.locator("#cl-count").inner_text() == "5 / 5"
    page.screenshot(path=str(OUT / "l_s6.png"))

    # 通关测验 5 题
    page.locator("#quiz").scroll_into_view_if_needed()
    for i in range(5):
        ans = page.evaluate(f"FINAL_QUIZ[{i}].a")
        page.locator(".qz-opt").nth(ans).click()
        page.locator("#qz-next").click()
    res = page.locator("#quiz-shell").inner_text()
    assert "5 / 5" in res
    print("final quiz:", res.splitlines()[1:3])
    page.screenshot(path=str(OUT / "l_quiz.png"))

    # XP 与本地存档
    xp = int(page.locator("#xp-num").inner_text())
    saved = page.evaluate("JSON.parse(localStorage.getItem('floatIsleLearn_v1'))")
    print("XP:", xp, "saved keys:", sorted(saved.keys()), "done:", len(saved["done"]))
    assert xp >= 200 and saved["quizBest"] == 5

    # 双向跳转链接检查
    links = [a.get_attribute("href") for a in page.locator('a[href*="%E6%B5%AE%E5%B2%9B%E5%A4%A7%E5%AF%8C%E7%BF%81"]').all()]
    print("learn -> game links:", len(links))
    assert links
    for href in links:
        assert (ROOT / unquote(href)).exists(), href

    # 实际点击跳转：在新标签页打开游戏
    with ctx.expect_page() as newp:
        page.locator('.topbar a[href*="%E6%B5%AE%E5%B2%9B"]').click()
    gpage = newp.value
    gpage.wait_for_load_state("load")
    gpage.wait_for_timeout(600)
    assert "浮岛大富翁" in gpage.title()
    back = [a.get_attribute("href") for a in gpage.locator('a[href*="%E5%AD%A6%E4%B9%A0%E7%BD%91%E9%A1%B5"]').all()]
    print("game title:", gpage.title(), "| game -> learn links:", len(back))
    assert back
    for href in back:
        assert (ROOT / unquote(href)).exists(), href
    gpage.screenshot(path=str(OUT / "l_link_game.png"))
    browser.close()


with sync_playwright() as pw:
    run(pw)
print("errors:", errors)
assert not errors, errors
print("ALL LEARN TESTS PASSED")
