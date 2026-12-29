# -*- coding: utf-8 -*-
"""Validate and convert a plain-text / CSV / JSON question file into an upload-ready JSON bank.

Output schema matches the game's JSON parser (engine.js jsonToItem):
    {"questions": [{"q": ..., "options": [...], "answer": "B", "explain": ..., "k": ...}]}

Usage:
    python make_bank.py questions.txt -o 我的题库.json
"""
import argparse
import csv
import io
import json
import pathlib
import re
import sys

OPT_RE = re.compile(r"^\s*([A-Fa-f])[\.、\)）]\s*(.+)$")
ANS_RE = re.compile(r"^\s*答案\s*[:：]\s*(.+)$")
EX_RE = re.compile(r"^\s*解析\s*[:：]\s*(.+)$")
K_RE = re.compile(r"^\s*【(.+?)】")


def build_question(stem, options, answer, explain="", k=""):
    stem = stem.strip()
    m = K_RE.match(stem)
    if m:
        k = k or m.group(1)
        stem = stem[m.end():].strip()
    if not stem or answer is None or str(answer).strip() == "":
        return None
    ans = str(answer).strip()
    if len(options) >= 2 and re.fullmatch(r"[A-Fa-f]", ans):
        ans = ans.upper()
    obj = {"q": stem, "answer": ans}
    if options:
        obj["options"] = [o.strip() for o in options if str(o).strip()]
    if explain.strip():
        obj["explain"] = explain.strip()
    if k.strip():
        obj["k"] = k.strip()
    return obj


def parse_block(text):
    out = []
    stem, options, ans, ex = "", [], "", ""
    def flush():
        nonlocal stem, options, ans, ex
        q = build_question(stem, options, ans, ex)
        if q:
            out.append(q)
        stem, options, ans, ex = "", [], "", ""
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        ma = ANS_RE.match(line)
        if ma:
            ans = ma.group(1).strip()
            continue
        me = EX_RE.match(line)
        if me:
            ex = me.group(1).strip()
            continue
        mo = OPT_RE.match(line)
        if mo and stem:
            options.append(mo.group(2).strip())
            continue
        mn = re.match(r"^\s*\d+[\.、\)）]\s*", line)
        if mn:
            if stem:
                flush()
            stem = line[mn.end():].strip()
            continue
        stem = (stem + " " + line).strip() if stem else line
    flush()
    return out


def parse_delimited(text):
    out = []
    for row in csv.reader(io.StringIO(text), delimiter="|"):
        cells = [c.strip() for c in row]
        if len(cells) < 2:
            continue
        if re.match(r"^(题干|题目|问题|question)$", cells[0], re.I) and any(
            re.match(r"^(答案|解析|answer)$", c, re.I) for c in cells[1:]
        ):
            continue
        if len(cells) == 2:
            q = build_question(cells[0], [], cells[1])
        elif len(cells) == 3:
            q = build_question(cells[0], [], cells[1], cells[2])
        else:
            q = build_question(cells[0], cells[1:-2], cells[-2], cells[-1])
        if q:
            out.append(q)
    return out


def parse_json(text):
    data = json.loads(text)
    if isinstance(data, dict):
        data = data.get("questions") or data.get("题目") or data.get("items") or []
    if not isinstance(data, list):
        raise ValueError("JSON 需为数组，或含 questions 数组的对象")
    out = []
    for d in data:
        if isinstance(d, str):
            out.extend(parse_block(d) or parse_delimited(d))
            continue
        stem = d.get("q") or d.get("question") or d.get("题干") or d.get("题目") or ""
        ans = d.get("answer") or d.get("a") or d.get("答案") or ""
        opts = d.get("options") or d.get("o") or d.get("选项") or []
        if isinstance(opts, dict):
            opts = [opts[k] for k in "ABCDEF" if k in opts]
        q = build_question(stem, opts, ans, d.get("explain") or d.get("ex") or d.get("解析") or "", d.get("k") or d.get("考点") or "")
        if q:
            out.append(q)
    return out


def main():
    ap = argparse.ArgumentParser(description="Convert a question file to an upload-ready JSON bank.")
    ap.add_argument("input", help="Input .txt/.csv/.json file (UTF-8)")
    ap.add_argument("-o", "--output", help="Output JSON path (default: <input>.bank.json)")
    ap.add_argument("--format", choices=["auto", "block", "line", "json"], default="auto")
    args = ap.parse_args()

    src = pathlib.Path(args.input)
    text = src.read_text(encoding="utf-8-sig").strip()
    fmt = args.format
    if fmt == "auto":
        if src.suffix.lower() == ".json" or text.startswith(("[", "{")):
            fmt = "json"
        elif "|" in text or "\t" in text:
            fmt = "line"
        else:
            fmt = "block"
    if fmt == "line":
        text = text.replace("\t", "|")
    questions = {"json": parse_json, "line": parse_delimited, "block": parse_block}[fmt](text)
    if not questions:
        print("未解析出任何题目，请检查格式。参考 references/question-bank-format.md", file=sys.stderr)
        return 1

    dst = pathlib.Path(args.output) if args.output else src.with_suffix(".bank.json")
    dst.write_text(json.dumps({"questions": questions}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"解析成功：{len(questions)} 题（格式 {fmt}） -> {dst}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
