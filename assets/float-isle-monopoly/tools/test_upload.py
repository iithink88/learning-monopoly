# -*- coding: utf-8 -*-
"""解析器 & 自定义题库上传端到端测试（含合成 DOCX / XLSX）"""
import pathlib, zipfile, json, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
WORK = ROOT / ".work"; WORK.mkdir(exist_ok=True)
GAME = "02_浮岛大富翁_学习游戏.html"

# ---------- 合成最小 .docx ----------
def make_docx(path):
    paras = [
        "1. 下面哪个协议用于浏览网页？",
        "A. FTP",
        "B. HTTP",
        "C. SMTP",
        "D. DNS",
        "答案：B",
        "解析：HTTP 是超文本传输协议。",
        "2. 云计算必须联网才能使用。 | 对 | 云计算通过网络提供资源。",
    ]
    body = "".join(f"<w:p><w:r><w:t>{t}</w:t></w:r></w:p>" for t in paras)
    doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body + '</w:body></w:document>'
    ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', ct)
        z.writestr('word/document.xml', doc)

# ---------- 合成最小 .xlsx ----------
def make_xlsx(path):
    rows = [
        ["题干", "选项A", "选项B", "选项C", "选项D", "答案", "解析"],
        ["太阳从哪边升起？", "东", "西", "南", "北", "东", "地球自西向东自转，因此太阳从东方升起。"],
        ["水在标准大气压下的沸点是？", "0℃", "50℃", "100℃", "200℃", "C", "标准大气压下水的沸点为 100℃。"],
    ]
    def esc(s): return str(s).replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')
    sheet_rows = []
    for ri, row in enumerate(rows, 1):
        cells = []
        for ci, val in enumerate(row):
            col = chr(65 + ci)
            cells.append(f'<c r="{col}{ri}" t="inlineStr"><is><t>{esc(val)}</t></is></c>')
        sheet_rows.append(f'<row r="{ri}">' + ''.join(cells) + '</row>')
    sheet = '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + ''.join(sheet_rows) + '</sheetData></worksheet>'
    ct = '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', ct)
        z.writestr('xl/worksheets/sheet1.xml', sheet)


def main():
    docx = WORK / "test.docx"; xlsx = WORK / "test.xlsx"
    make_docx(docx); make_xlsx(xlsx)
    logs = []
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome", args=["--allow-file-access-from-files"])
        ctx = b.new_context(viewport={"width": 1600, "height": 900})
        page = ctx.new_page(); page.set_default_timeout(8000)
        page.on("console", lambda m: logs.append(f"[{m.type}] {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
        page.goto((ROOT / GAME).as_uri()); page.wait_for_timeout(600)

        cases = {
            "inline_block": """1. 题干带内联选项 A.甲 B.乙 C.丙 D.丁 答案：B 解析：选乙。
2. 【考点】网络安全 判断：设置强密码更安全。答案：正确""",
            "pipe": """太阳从哪边升起？|东|西|南|北|东|东方升起
地球是圆的。|对|形状近似球体""",
            "tab": "计算 1+1=\t2\t二进制加法\n2+2=?\t4\t解析",
            "json": json.dumps([
                {"q": "JSON 单选", "options": ["甲", "乙", "丙", "丁"], "answer": "C", "explain": "选丙", "k": "测试"},
                {"q": "JSON 填空", "answer": "北京|北京市", "explain": "首都"},
            ], ensure_ascii=False),
            "mixed": """1. 选择 A.1 B.2 C.3 D.4
答案：C
2. 填空：水的化学式
答案：H2O|H₂O
解析：两个氢原子一个氧原子。""",
        }
        out = page.evaluate("""(cases) => {
            const res = {};
            for (const [k, v] of Object.entries(cases)) {
                const items = parseQuestionsText(v).items;
                res[k] = items.map(x => x.ok ? {t:x.q.t, q:x.q.q, a:x.q.a, o:x.q.o, k:x.q.k, ex:x.q.ex} : {err:x.err});
            }
            return res;
        }""", cases)
        print("=== 解析测试 ===")
        for k, v in out.items():
            print(k, "->", json.dumps(v, ensure_ascii=False))

        # UI 上传 DOCX
        page.click("#btn-go-setup"); page.wait_for_timeout(300)
        page.click("#btn-s1-next"); page.wait_for_timeout(250)
        page.click("#btn-open-upload"); page.wait_for_timeout(300)
        page.set_input_files("#up-file", str(docx)); page.wait_for_timeout(700)
        print("DOCX 解析:", page.locator("#up-msg").inner_text())
        page.screenshot(path=str(WORK / "shots" / "up_docx.png"))
        # UI 上传 XLSX
        page.click('.up-tab[data-tab="file"]'); page.wait_for_timeout(150)
        page.set_input_files("#up-file", str(xlsx)); page.wait_for_timeout(700)
        print("XLSX 解析:", page.locator("#up-msg").inner_text())
        page.screenshot(path=str(WORK / "shots" / "up_xlsx.png"))
        # 示例并保存
        page.click("#up-example"); page.wait_for_timeout(300)
        page.click("#up-save"); page.wait_for_timeout(500)
        print("保存后 bankKey:", page.evaluate("SETUP.bankKey"), "题库数:", page.evaluate("SAVE.customBanks.length"), "当前题数:", page.evaluate("getBankByKey(SETUP.bankKey).questions.length"))
        page.click("#btn-start-game"); page.wait_for_timeout(1400)
        print("开局题库:", page.evaluate("G.bank.title"), "题量:", page.evaluate("G.bank.questions.length"))
        page.screenshot(path=str(WORK / "shots" / "up_game.png"))
        print("\n".join(logs[:20]) or "no console errors")
        b.close()


if __name__ == "__main__":
    main()
