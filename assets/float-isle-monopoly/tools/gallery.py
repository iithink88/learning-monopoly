# -*- coding: utf-8 -*-
"""渲染各类弹窗/界面，用于视觉检查"""
import sys, pathlib, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / ".work" / "shots"; OUT.mkdir(parents=True, exist_ok=True)
GAME = "02_浮岛大富翁_学习游戏.html"


def shot(page, name):
    page.wait_for_timeout(450)
    page.screenshot(path=str(OUT / name))


def main():
    logs = []
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome", args=["--allow-file-access-from-files"])
        ctx = b.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1)
        page = ctx.new_page()
        page.set_default_timeout(8000)
        page.on("console", lambda m: logs.append(f"[{m.type}] {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
        page.goto((ROOT / GAME).as_uri()); page.wait_for_timeout(600)

        # 4 人开局
        page.click("#btn-go-setup"); page.wait_for_timeout(350)
        page.click('#seg-count button[data-v="4"]'); page.wait_for_timeout(250)
        shot(page, "gal_setup1_4p.png")
        page.click("#btn-s1-next"); page.wait_for_timeout(350)
        page.click("#btn-start-game"); page.wait_for_timeout(1500)
        shot(page, "gal_game_4p.png")

        # 规则
        page.evaluate("openRules()"); shot(page, "gal_rules.png")
        page.keyboard.press("Escape"); page.wait_for_timeout(200)
        # 菜单
        page.evaluate("openMenu()"); shot(page, "gal_menu.png")
        page.keyboard.press("Escape"); page.wait_for_timeout(200)
        # 命运卡
        page.evaluate("void showChanceCard(CHANCE_CARDS[0])"); shot(page, "gal_chance.png")
        page.click("#ch-ok"); page.wait_for_timeout(250)
        # 道具三选一
        page.evaluate("void chooseItem(['doubleDice','shield','lens'])"); shot(page, "gal_item.png")
        page.locator(".item-card").first.click(); page.wait_for_timeout(250)
        # 选择弹窗
        page.evaluate("""void chooseAction({ico:'🏗️', color:'#34d399', title:'升级【王冠城堡】',
            sub:'当前 Lv.1 → Lv.2，租金会从 <b>48</b> 涨到 <b>120</b> 星币。升级同样要答对一道题。',
            actions:[{ico:'🔨', t:'升级到 Lv.2（−120 星币）', s:'答对即升级；答错不扣星币，但本次升级失败', primary:true, v:1},
                     {ico:'✋', t:'暂不升级', s:'留着星币，等更好的机会', v:0}]})""")
        shot(page, "gal_choice_upgrade.png")
        page.locator(".choice-btn").first.click(); page.wait_for_timeout(200)

        # 上传题库
        page.evaluate("openUploadModal()"); shot(page, "gal_upload_empty.png")
        page.click("#up-example"); page.wait_for_timeout(500); shot(page, "gal_upload_example.png")
        page.click('.up-tab[data-tab="fmt"]'); shot(page, "gal_upload_fmt.png")
        page.click('.up-tab[data-tab="file"]'); shot(page, "gal_upload_file.png")
        page.locator(".up-modal [data-close]").first.click(); page.wait_for_timeout(250)
        # 题库管理 / 预览
        page.evaluate("openBankManager()"); shot(page, "gal_bankmgr.png")
        page.keyboard.press("Escape"); page.wait_for_timeout(200)
        page.evaluate("openBankPreview('b:math7')"); shot(page, "gal_bankpreview.png")
        page.keyboard.press("Escape"); page.wait_for_timeout(200)

        # 填空题
        page.evaluate("""() => { G.bank.questions=[{t:'fill',k:'有理数加减',q:'计算：(−3) + 5 = ______',o:[],a:['2'],ex:'异号两数相加，取绝对值较大的加数的符号，再用较大的绝对值减去较小的绝对值。'}]; G.usedQ.clear();
            askQuestion(G.players[0], {title:'试炼神殿 · 知识试炼', sub:'答对奖励 <b>150 星币</b> + <b>2 龙粮</b>', settle: r => '<span class="rew">💰 +159 星币</span><span class="rew pet">🐉 龙粮 +2</span>'}); }""")
        shot(page, "gal_quiz_fill.png")
        page.fill("#q-fill-input", "2"); page.keyboard.press("Enter"); shot(page, "gal_quiz_fill_after.png")
        page.locator("#q-continue").click(); page.wait_for_timeout(250)

        # 判断题（带透视眼镜演示）
        page.evaluate("""() => { G.players[0].items.lens = 1; G.bank.questions=[{t:'judge',k:'网络安全',q:'只要安装了杀毒软件，就可以随意打开任何未知文件。',o:['正确','错误'],a:1,ex:'杀毒软件不能保证拦截所有病毒，未知文件仍可能携带木马。'}]; G.usedQ.clear();
            askQuestion(G.players[0], {title:'限时抢购 · 云端风车', rc:['#10b981','#047857'], sub:'答对即可用 <b>5 折价 110 星币</b> 拿下地标 · 5 秒内答对再免费升到 <b>Lv.2</b>！', settle: r => r.correct ? '<span class="rew">🏠 拿下【云端风车】 −110 星币</span>' : '<span class="rew bad">错失抢购机会</span>'}); }""")
        shot(page, "gal_quiz_judge.png")
        page.locator('.quiz-modal .q-opt[data-i="1"]').click(); page.wait_for_timeout(200); shot(page, "gal_quiz_judge_after.png")
        page.locator("#q-continue").click(); page.wait_for_timeout(250)

        # 4 人结算
        page.evaluate("""() => {
            const P = G.players;
            G.owner[9]=0; G.level[9]=3; G.owner[11]=0; G.level[11]=2; G.owner[1]=0; G.level[1]=1;
            G.owner[13]=1; G.level[13]=2; G.owner[15]=1; G.level[15]=1; G.owner[21]=0; G.level[21]=1;
            G.owner[7]=2; G.level[7]=1; G.owner[17]=3; G.level[17]=1; G.owner[18]=3; G.level[18]=2; G.owner[24]=3; G.level[24]=1; G.owner[25]=3; G.level[25]=1; G.owner[22]=3; G.level[22]=1; G.owner[4]=2; G.level[4]=1;
            P[0].coins=2380; P[1].coins=1460; P[2].coins=2210; P[3].coins=980;
            P[0].petExp=16; P[1].petExp=9; P[2].petExp=4; P[3].petExp=0;
            P[0].stats={correct:11,wrong:1,streak:5,maxStreak:7,fast:6,asked:12,earned:0,bought:5,upgraded:2};
            P[1].stats={correct:7,wrong:4,streak:0,maxStreak:3,fast:1,asked:11,earned:0,bought:3,upgraded:1};
            P[2].stats={correct:4,wrong:2,streak:1,maxStreak:2,fast:0,asked:6,earned:0,bought:2,upgraded:0};
            P[3].stats={correct:2,wrong:6,streak:0,maxStreak:1,fast:0,asked:8,earned:0,bought:4,upgraded:0};
            P[3].bankrupt = true; P[3].coins = 0; G.owner.forEach((o,i)=>{ if(o===3){ G.owner[i]=-1; G.level[i]=0; } });
            G.asked = [];
            const qs = BUILTIN_BANKS[0].questions;
            const mk = (i, pid, choice, correct, fast, el) => G.asked.push({q:qs[i], choice, correct, fast, timedOut:false, elapsed:el, pname:P[pid].name, pid});
            mk(0,0,1,true,true,2.8); mk(1,0,2,false,false,6.4); mk(2,1,1,true,true,4.1); mk(3,1,0,true,false,7.9);
            mk(4,2,0,true,false,8.2); mk(5,2,1,false,false,9.5); mk(6,3,0,true,false,11.2); mk(11,3,2,false,false,12.7);
            G.turns = 14; G.over = false; G.phase='resolve'; endGame();
        }""")
        page.wait_for_timeout(1200); shot(page, "gal_settle_4p.png")
        page.locator(".filter-chip").nth(1).click(); page.wait_for_timeout(350); shot(page, "gal_settle_4p_wrong.png")

        print("\n".join(logs[:30]) or "no console errors")
        b.close()


if __name__ == "__main__":
    main()
