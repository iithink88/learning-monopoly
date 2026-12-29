/* ============================================================
 *  浮岛大富翁 · 引擎层
 *  工具 / 存档 / 题库解析 / 音效 / 规则与状态
 * ============================================================ */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const rnd = (n) => Math.floor(Math.random() * n);
const pickOne = (arr) => arr[rnd(arr.length)];
const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------------- 存档 ---------------- */
const STORE_KEY = 'floatIsleMonopoly_v1';
const DEFAULT_SAVE = { sound: true, customBanks: [], wrongBook: [], history: [], lastCfg: null };

function loadSave() {
  try {
    const o = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (o && typeof o === 'object') return Object.assign(JSON.parse(JSON.stringify(DEFAULT_SAVE)), o);
  } catch (e) { /* ignore */ }
  return JSON.parse(JSON.stringify(DEFAULT_SAVE));
}
let SAVE = loadSave();
function saveNow() { try { localStorage.setItem(STORE_KEY, JSON.stringify(SAVE)); } catch (e) { /* ignore */ } }

/* ---------------- 题库访问 ---------------- */
function wrongBookQuestions() {
  return SAVE.wrongBook.map(w => {
    const o = { t: w.t || 'single', k: w.k || '', q: w.q, ex: w.ex || '', a: w.a };
    if (o.t !== 'fill') { o.o = w.o || []; } else { o.o = []; }
    return o;
  });
}
function getAllBanks() {
  const arr = BUILTIN_BANKS.map(b => ({ ...b, key: 'b:' + b.id, builtin: true }));
  SAVE.customBanks.forEach(b => arr.push({ ...b, key: 'c:' + b.id, custom: true }));
  if (SAVE.wrongBook.length) {
    arr.push({
      key: 'w', id: 'wrong', custom: true, wrong: true, subject: '错题本', title: '我的错题本',
      sub: '答对就能把题目移出错题本，反复攻克薄弱点', icon: '📕', color: '#f472b6',
      questions: wrongBookQuestions(),
    });
  }
  return arr;
}
function getBankByKey(key) {
  const all = getAllBanks();
  return all.find(b => b.key === key) || all[0];
}

/* ============================================================
 *  题库解析器
 *  支持：粘贴文本（题块 / 竖线分隔 / 制表符分隔）、JSON、TXT、CSV、DOCX、XLSX
 * ============================================================ */
const TRUTHY = ['对', '正确', '对的', '正确的', '√', '✓', '是', 't', 'true', 'yes', 'y'];
const FALSY = ['错', '错误', '错的', '错误的', '×', '✗', '否', 'f', 'false', 'no', 'n', '不对'];
function truthyOf(v) {
  if (v == null) return null;
  const s = String(v).trim().replace(/[。．.、；;，,\s]+$/g, '').toLowerCase();
  if (TRUTHY.includes(s)) return true;
  if (FALSY.includes(s)) return false;
  return null;
}
function normText(s) {
  return String(s).replace(/\s+/g, '').replace(/[，。！？、；：“”‘’"'（）()【】\[\]<>《》.,!?;:]/g, '').toLowerCase();
}
function isJudgePair(opts) {
  if (opts.length !== 2) return false;
  const a = truthyOf(opts[0]), b = truthyOf(opts[1]);
  return a !== null && b !== null && a !== b;
}
function resolveAnsIndex(ansRaw, opts) {
  if (ansRaw == null) return -1;
  if (Array.isArray(ansRaw)) ansRaw = ansRaw.length ? ansRaw[0] : '';
  if (typeof ansRaw === 'number' && Number.isInteger(ansRaw)) return (ansRaw >= 0 && ansRaw < opts.length) ? ansRaw : -1;
  let a = String(ansRaw).trim();
  a = a.replace(/^[\s（(【\[]+/, '').replace(/[\s）)】\]]+$/, '').replace(/^(?:选项|答案|选)\s*/, '');
  a = a.replace(/[。．.、；;，,\s]+$/g, '');
  const up = a.toUpperCase();
  if (/^[A-F]$/.test(up)) { const i = up.charCodeAt(0) - 65; return i < opts.length ? i : -1; }
  const fw = 'ＡＢＣＤＥＦ'.indexOf(a[0]);
  if (a.length === 1 && fw >= 0) return fw < opts.length ? fw : -1;
  if (/^[1-6]$/.test(a) && +a <= opts.length) return +a - 1;
  const na = normText(a);
  if (!na) return -1;
  for (let i = 0; i < opts.length; i++) if (normText(opts[i]) === na) return i;
  for (let i = 0; i < opts.length; i++) { const no = normText(opts[i]); if (no && (no.includes(na) || na.includes(no)) && Math.min(no.length, na.length) >= 2) return i; }
  return -1;
}
function buildQuestion(o) {
  let stem = String(o.stem || '').replace(/\s+/g, ' ').trim();
  stem = stem.replace(/^(?:第\s*\d+\s*题\s*[:：.、．]?|\d+\s*[.、．:：)）]|[（(]\s*\d+\s*[)）])\s*/, '').trim();
  let k = String(o.k || '').trim();
  const m = stem.match(/^【([^】]{1,12})】\s*(.+)$/);
  if (m) { k = k || m[1]; stem = m[2].trim(); }
  if (!stem) return { ok: false, err: '缺少题干', raw: '' };
  let opts = (o.opts || []).map(s => String(s).replace(/\s+/g, ' ').trim()).filter(s => s !== '');
  let ansRaw = o.ans;
  const ex = String(o.ex || '').trim();
  if (opts.length >= 2) {
    if (isJudgePair(opts)) {
      if (ansRaw == null || String(ansRaw).trim() === '') return { ok: false, err: '缺少答案', raw: stem };
      const t = truthyOf(Array.isArray(ansRaw) ? ansRaw[0] : ansRaw);
      let a;
      if (t === null) { a = resolveAnsIndex(ansRaw, opts); if (a < 0) return { ok: false, err: '答案“' + ansRaw + '”无法识别', raw: stem }; }
      else { const firstPos = truthyOf(opts[0]) === true; a = (t === firstPos) ? 0 : 1; }
      return { ok: true, q: { t: 'judge', k: k || '判断题', q: stem, o: opts, a, ex } };
    }
    if (opts.length > 6) opts = opts.slice(0, 6);
    const a = resolveAnsIndex(ansRaw, opts);
    if (a < 0) return { ok: false, err: (ansRaw == null || ansRaw === '') ? '缺少答案' : '答案“' + ansRaw + '”无法匹配选项', raw: stem };
    return { ok: true, q: { t: 'single', k: k || '选择题', q: stem, o: opts, a, ex } };
  }
  if (ansRaw == null || String(ansRaw).trim() === '') return { ok: false, err: '缺少答案', raw: stem };
  const t = truthyOf(Array.isArray(ansRaw) ? ansRaw[0] : ansRaw);
  if (t !== null) return { ok: true, q: { t: 'judge', k: k || '判断题', q: stem, o: ['正确', '错误'], a: t ? 0 : 1, ex } };
  const list = (Array.isArray(ansRaw) ? ansRaw : String(ansRaw).split(/[|｜]|或者|或/)).map(s => String(s).trim()).filter(Boolean);
  if (!list.length) return { ok: false, err: '缺少答案', raw: stem };
  return { ok: true, q: { t: 'fill', k: k || '填空题', q: stem, o: [], a: list, ex } };
}

const ANS_RE = /(?:【答案】|\[答案\]|答案\s*[:：])/;
const EX_RE = /(?:【解析】|\[解析\]|【详解】|解析\s*[:：])/;
function extractMarkers(line) {
  let content = line, ans = null, ex = null;
  const am = content.match(ANS_RE);
  if (am) {
    const start = am.index;
    const after = content.slice(start + am[0].length);
    const em = after.match(EX_RE);
    let ansStr = em ? after.slice(0, em.index) : after;
    if (em) ex = after.slice(em.index + em[0].length);
    ans = ansStr; content = content.slice(0, start);
  } else {
    const em = content.match(EX_RE);
    if (em) { ex = content.slice(em.index + em[0].length); content = content.slice(0, em.index); }
  }
  const clean = (s) => (s == null ? null : s.replace(/^[\s:：为是]+/, '').trim());
  return { content: content.trim(), ans: clean(ans), ex: clean(ex) };
}
function cleanOptText(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
function splitInlineOptions(text) {
  // 顺序扫描，找到 A、B、C、D 依次出现的位置
  const idx = { A: 0, B: 1, C: 2, D: 3, 'Ａ': 0, 'Ｂ': 1, 'Ｃ': 2, 'Ｄ': 3 };
  const lineRe = /[（(]?([A-DＡ-Ｄ])[)）]?\s*[.、．:：\)）]\s*/g;
  let mm; const cands = [];
  while ((mm = lineRe.exec(text))) {
    if (mm.index > 0 && !/[\s，,；;、。？！?!)）】]/.test(text[mm.index - 1])) continue;
    cands.push({ L: idx[mm[1]], s: mm.index, e: mm.index + mm[0].length });
  }
  const picked = []; let want = 0;
  for (const c of cands) { if (c.L === want) { picked.push(c); want++; } }
  if (picked.length < 2) return { stem: text, opts: [] };
  const stem = text.slice(0, picked[0].s).trim();
  const opts = picked.map((c, i) => cleanOptText(text.slice(c.e, i + 1 < picked.length ? picked[i + 1].s : text.length)));
  return { stem, opts };
}
function finalizeBlock(block, items) {
  let stem = block.stem.join(' ').replace(/\s+/g, ' ').trim();
  let opts = block.opts.slice();
  // 选项行里可能一行挤了多个选项
  const expanded = [];
  for (const o of opts) {
    const sp = splitInlineOptions(o);
    if (sp.opts.length >= 2 && sp.stem === '' ) expanded.push(...sp.opts); else expanded.push(o);
  }
  opts = expanded;
  if (!opts.length) {
    const sp = splitInlineOptions(stem);
    if (sp.opts.length >= 2) { stem = sp.stem; opts = sp.opts; }
  }
  items.push(buildQuestion({ stem, opts, ans: block.ans, ex: block.ex }));
}
function parseBlocks(text, items) {
  const lines = text.split('\n');
  let cur = null;
  const flush = () => { if (cur && (cur.stem.length || cur.opts.length || cur.ans != null)) finalizeBlock(cur, items); cur = null; };
  const newCur = () => { cur = { stem: [], opts: [], ans: null, ex: '' }; };
  for (const raw of lines) {
    const line = raw.replace(/\u3000/g, ' ').trim();
    if (!line) { if (cur && cur.ans != null && (cur.stem.length || cur.opts.length)) flush(); continue; }
    if (/^[-=*_—]{3,}$/.test(line)) { flush(); continue; }
    const optM = line.match(/^[（(]?([A-DＡ-Ｄ])[)）]?\s*[.、．:：\)）]\s*(.+)$/);
    if (optM && cur && cur.ans == null && (cur.stem.length > 0 || cur.opts.length > 0)) {
      const mk = extractMarkers(optM[2]);
      cur.opts.push(cleanOptText(mk.content));
      if (mk.ans != null) cur.ans = mk.ans;
      if (mk.ex != null) cur.ex = mk.ex;
      continue;
    }
    const mk = extractMarkers(line);
    if (mk.content === '') {
      if (mk.ans == null && mk.ex == null) continue;
      if (!cur) newCur();
      if (mk.ans != null) cur.ans = mk.ans;
      if (mk.ex != null) cur.ex = mk.ex;
      continue;
    }
    if (cur && cur.ans == null && cur.opts.length === 0) {
      cur.stem.push(mk.content);
    } else {
      flush(); newCur(); cur.stem.push(mk.content);
    }
    if (mk.ans != null) cur.ans = mk.ans;
    if (mk.ex != null) cur.ex = mk.ex;
  }
  flush();
}
function parseDelimited(line, items) {
  const cols = (line.includes('|') ? line.split('|') : line.split('\t')).map(s => s.replace(/\u3000/g, ' ').trim());
  while (cols.length && cols[cols.length - 1] === '') cols.pop();
  // 表头行（Excel / WPS 常见）直接跳过
  if (/^(题干|题目|问题|试题|question)$/i.test(cols[0]) && cols.some(c => /^(答案|解析)$/i.test(c))) return;
  if (cols.length < 2) { if (cols[0]) items.push({ ok: false, err: '该行缺少答案（至少需要“题干 | 答案”）', raw: cols[0] }); return; }
  const n = cols.length;
  if (n === 2) items.push(buildQuestion({ stem: cols[0], ans: cols[1] }));
  else if (n === 3) items.push(buildQuestion({ stem: cols[0], ans: cols[1], ex: cols[2] }));
  else items.push(buildQuestion({ stem: cols[0], opts: cols.slice(1, n - 2), ans: cols[n - 2], ex: cols[n - 1] }));
}
function parseJSONQuestions(src) {
  let data;
  try { data = JSON.parse(src); } catch (e) { return { items: [{ ok: false, err: 'JSON 解析失败：' + e.message, raw: src.slice(0, 60) }] }; }
  if (data && !Array.isArray(data)) {
    if (Array.isArray(data.questions)) data = data.questions;
    else if (Array.isArray(data.题目)) data = data.题目;
    else if (Array.isArray(data.items)) data = data.items;
  }
  if (!Array.isArray(data)) return { items: [{ ok: false, err: 'JSON 需为题目数组，或 { "questions": [...] } 结构', raw: '' }] };
  return { items: data.map(jsonToItem) };
}
function jsonToItem(d) {
  if (typeof d === 'string') { const r = parseQuestionsText(d); return r.items[0] || { ok: false, err: '无法解析', raw: d.slice(0, 60) }; }
  if (!d || typeof d !== 'object') return { ok: false, err: '题目格式错误' };
  const stem = d.q ?? d.question ?? d.text ?? d.题目 ?? d.题干 ?? '';
  let opts = d.options ?? d.o ?? d.选项 ?? [];
  if (opts && !Array.isArray(opts) && typeof opts === 'object') opts = ['A', 'B', 'C', 'D', 'E', 'F'].map(k => opts[k]).filter(v => v != null);
  if (!Array.isArray(opts)) opts = [];
  let ans = d.answer ?? d.a ?? d.答案 ?? null;
  if (Array.isArray(ans) && opts.length >= 2) ans = ans[0];
  const ex = d.explain ?? d.ex ?? d.analysis ?? d.解析 ?? '';
  const k = d.k ?? d.knowledge ?? d.考点 ?? '';
  return buildQuestion({ stem, opts, ans, ex, k });
}
function parseQuestionsText(text) {
  const items = [];
  const src = String(text || '').replace(/\r/g, '').trim();
  if (!src) return { items };
  if (src[0] === '[' || src[0] === '{') return parseJSONQuestions(src);
  const lines = src.split('\n');
  let buf = [];
  const flushBuf = () => { if (buf.length) { parseBlocks(buf.join('\n'), items); buf = []; } };
  for (const raw of lines) {
    const line = raw.replace(/\u3000/g, ' ').trim();
    if (!line) { buf.push(''); continue; }
    const isMarker = ANS_RE.test(line) || EX_RE.test(line);
    const notOpt = !/^[（(]?[A-DＡ-Ｄ][)）]?\s*[.、．:：\)）]/.test(line);
    const isPipe = line.includes('|') && notOpt && !isMarker;
    const isTab = (line.match(/\t/g) || []).length >= 1 && notOpt && !isMarker;
    if (isPipe || isTab) { flushBuf(); parseDelimited(line, items); continue; }
    buf.push(line);
  }
  flushBuf();
  return { items };
}

/* ---------- DOCX / XLSX 读取（ZIP + DecompressionStream） ---------- */
async function readZip(buf, wanted) {
  const u8 = new Uint8Array(buf); const dv = new DataView(buf);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 22 - 65535); i--) { if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
  if (eocd < 0) throw new Error('不是有效的 Office 文档（zip）');
  const count = dv.getUint16(eocd + 10, true); let off = dv.getUint32(eocd + 16, true);
  const out = {};
  const dec = new TextDecoder('utf-8');
  for (let i = 0; i < count; i++) {
    if (dv.getUint32(off, true) !== 0x02014b50) break;
    const method = dv.getUint16(off + 10, true);
    const compSize = dv.getUint32(off + 20, true);
    const nameLen = dv.getUint16(off + 28, true), extraLen = dv.getUint16(off + 30, true), commentLen = dv.getUint16(off + 32, true);
    const localOff = dv.getUint32(off + 42, true);
    const name = dec.decode(u8.subarray(off + 46, off + 46 + nameLen));
    off += 46 + nameLen + extraLen + commentLen;
    if (!wanted.some(w => name === w || name.startsWith(w))) continue;
    const lNameLen = dv.getUint16(localOff + 26, true), lExtra = dv.getUint16(localOff + 28, true);
    const dataStart = localOff + 30 + lNameLen + lExtra;
    const data = u8.subarray(dataStart, dataStart + compSize);
    let rawBytes;
    if (method === 0) rawBytes = data;
    else if (method === 8) {
      if (typeof DecompressionStream === 'undefined') throw new Error('当前浏览器不支持解压，请升级浏览器或改用 TXT/CSV');
      const ds = new DecompressionStream('deflate-raw');
      rawBytes = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(ds)).arrayBuffer());
    } else throw new Error('不支持的压缩方式');
    out[name] = dec.decode(rawBytes);
  }
  return out;
}
function decodeXmlEntities(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}
function docxXmlToText(xml) {
  let t = xml.replace(/<w:tab\/>/g, '\t').replace(/<w:br\/>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<\/w:tc>/g, '\t').replace(/<\/w:tr>/g, '\n');
  t = t.replace(/<[^>]+>/g, '');
  t = decodeXmlEntities(t);
  t = t.replace(/\n\t/g, '\t').replace(/\t\n/g, '\t').replace(/\t+/g, '\t').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n');
  return t.trim();
}
function xlsxToText(files) {
  const ssXml = files['xl/sharedStrings.xml'] || '';
  const shared = [];
  if (ssXml) {
    const siRe = /<si[^>]*>([\s\S]*?)<\/si>/g; let m;
    while ((m = siRe.exec(ssXml))) {
      let s = ''; const tRe = /<t[^>]*>([\s\S]*?)<\/t>/g; let mm;
      while ((mm = tRe.exec(m[1]))) s += decodeXmlEntities(mm[1]);
      shared.push(s);
    }
  }
  const sheets = Object.keys(files).filter(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort();
  const rowsOut = [];
  for (const sh of sheets) {
    const xml = files[sh];
    const rowRe = /<row[^>]*>([\s\S]*?)<\/row>/g; let r;
    while ((r = rowRe.exec(xml))) {
      const cells = []; const cRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g; let c;
      while ((c = cRe.exec(r[1]))) {
        const attrs = c[1] || ''; const inner = c[2] || '';
        const tm = attrs.match(/\bt="([^"]+)"/); const type = tm ? tm[1] : 'n';
        const refM = attrs.match(/\br="([A-Z]+)\d+"/); const col = refM ? refM[1] : '';
        let val = '';
        if (type === 'inlineStr') { const tRe = /<t[^>]*>([\s\S]*?)<\/t>/g; let mm; while ((mm = tRe.exec(inner))) val += decodeXmlEntities(mm[1]); }
        else { const vm = inner.match(/<v[^>]*>([\s\S]*?)<\/v>/); if (vm) { val = type === 's' ? (shared[+vm[1]] ?? '') : decodeXmlEntities(vm[1]); } }
        // 按列号补齐空列
        let idx = 0; if (col) { for (const ch of col) idx = idx * 26 + (ch.charCodeAt(0) - 64); idx -= 1; }
        while (cells.length < idx) cells.push('');
        cells[idx] = val;
      }
      if (cells.some(v => String(v).trim() !== '')) rowsOut.push(cells.join('\t'));
    }
  }
  return rowsOut.join('\n');
}
async function extractTextFromFile(file) {
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.docx')) {
    const buf = await file.arrayBuffer();
    const files = await readZip(buf, ['word/document.xml']);
    if (!files['word/document.xml']) throw new Error('未找到 Word 正文，请确认是 .docx 文件');
    return docxXmlToText(files['word/document.xml']);
  }
  if (name.endsWith('.xlsx')) {
    const buf = await file.arrayBuffer();
    const files = await readZip(buf, ['xl/sharedStrings.xml', 'xl/worksheets/']);
    const t = xlsxToText(files);
    if (!t.trim()) throw new Error('表格里没有读取到内容');
    return t;
  }
  if (name.endsWith('.doc') || name.endsWith('.xls')) throw new Error('旧版 .doc/.xls 不支持，请另存为 .docx / .xlsx 或复制文本粘贴');
  return await file.text();
}

/* ============================================================
 *  音效（WebAudio 合成，无外部资源）
 * ============================================================ */
const SFX = (() => {
  let ctx = null;
  function ensure() {
    if (!SAVE.sound) return null;
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
    return ctx;
  }
  function tone(c, { f = 440, to = null, d = 0.15, type = 'sine', v = 0.12, delay = 0 }) {
    const t0 = c.currentTime + delay;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + d);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + d + 0.03);
  }
  function noise(c, { d = 0.12, v = 0.08, delay = 0, hp = 800 }) {
    const t0 = c.currentTime + delay;
    const len = Math.floor(c.sampleRate * d); const buf = c.createBuffer(1, len, c.sampleRate); const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = c.createGain(); g.gain.value = v;
    src.connect(f); f.connect(g); g.connect(c.destination); src.start(t0);
  }
  const map = {
    click: c => tone(c, { f: 660, to: 880, d: 0.07, type: 'triangle', v: 0.08 }),
    roll: c => { for (let i = 0; i < 7; i++) noise(c, { d: 0.05, v: 0.09, delay: i * 0.11, hp: 1200 + i * 150 }); tone(c, { f: 300, to: 520, d: 0.25, type: 'sawtooth', v: 0.05, delay: 0.75 }); },
    step: c => tone(c, { f: 520, to: 720, d: 0.07, type: 'triangle', v: 0.07 }),
    coin: c => { tone(c, { f: 1318, d: 0.09, type: 'square', v: 0.06 }); tone(c, { f: 1760, d: 0.18, type: 'square', v: 0.06, delay: 0.07 }); },
    correct: c => { [523, 659, 784, 1046].forEach((f, i) => tone(c, { f, d: 0.22, type: 'triangle', v: 0.12, delay: i * 0.075 })); },
    wrong: c => { tone(c, { f: 240, to: 150, d: 0.28, type: 'sawtooth', v: 0.09 }); tone(c, { f: 180, to: 110, d: 0.32, type: 'square', v: 0.06, delay: 0.1 }); },
    buy: c => { [392, 523, 659, 784].forEach((f, i) => tone(c, { f, d: 0.2, type: 'square', v: 0.07, delay: i * 0.06 })); },
    levelup: c => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(c, { f, d: 0.26, type: 'triangle', v: 0.11, delay: i * 0.08 })); },
    card: c => { noise(c, { d: 0.16, v: 0.06, hp: 2200 }); tone(c, { f: 880, to: 1320, d: 0.2, type: 'sine', v: 0.08, delay: 0.05 }); },
    tick: c => tone(c, { f: 1000, d: 0.04, type: 'square', v: 0.035 }),
    warn: c => tone(c, { f: 880, to: 660, d: 0.2, type: 'triangle', v: 0.09 }),
    win: c => { [523, 659, 784, 1046, 1318, 1568, 2093].forEach((f, i) => tone(c, { f, d: 0.34, type: 'triangle', v: 0.12, delay: i * 0.1 })); },
    fail: c => { [392, 330, 262].forEach((f, i) => tone(c, { f, d: 0.34, type: 'sawtooth', v: 0.07, delay: i * 0.16 })); },
  };
  return {
    play(name) { const c = ensure(); if (!c) return; try { map[name] && map[name](c); } catch (e) { /* ignore */ } },
  };
})();

/* ============================================================
 *  规则常量与计算
 * ============================================================ */
const AI_ACC = { easy: 0.55, normal: 0.72, hard: 0.88 };
const START_COINS = 1200;
const PASS_START = 300;
const LAND_START = 500;
const FAST_WINDOW = 5;
const BOARD_N = BOARD.length;
const POS = BOARD.map(t => ({ x: t.x, y: t.y - 14 }));

function petLevel(p) { let lv = 0; for (let i = 0; i < PET_LEVELS.length; i++) if (p.petExp >= PET_LEVELS[i].min) lv = i; return lv; }
function petBonus(p) { return PET_LEVELS[petLevel(p)].bonus; }
function isActive(p) { return p && !p.bankrupt; }
function activePlayers() { return G.players.filter(p => !p.bankrupt); }

function gain(p, base, opts = {}) {
  if (!p || p.bankrupt) return 0;
  let mult = 1 + petBonus(p);
  if (opts.kind === 'quiz' && p.charId === 'xingye') mult += 0.10;
  const amt = Math.max(0, Math.round(base * mult));
  p.coins += amt; p.stats.earned += amt;
  return amt;
}
function lose(p, amt) {
  if (!p || p.bankrupt) return 0;
  amt = Math.max(0, Math.round(amt));
  const paid = Math.min(p.coins, amt);
  p.coins -= paid;
  return paid;
}
function addPetExp(p, n) {
  if (!p || p.bankrupt) return 0;
  const before = petLevel(p);
  p.petExp += n;
  const after = petLevel(p);
  return after > before ? after : 0;
}
function ownsGroup(pid, g) {
  return BOARD.every((t, i) => t.t !== 'prop' || t.g !== g || G.owner[i] === pid);
}
function buyCost(idx) { return Math.round(BOARD[idx].price * 0.5); }
function upgradeCost(p, idx) {
  const lv = G.level[idx]; if (lv <= 0 || lv >= 3) return 0;
  let c = BOARD[idx].price * UPGRADE_MULT[lv - 1];
  if (p && p.charId === 'lan') c *= 0.8;
  return Math.round(c / 5) * 5;
}
function calcRent(idx) {
  const t = BOARD[idx], lv = G.level[idx];
  if (lv <= 0) return 0;
  let rent = t.price * RENT_MULT[lv - 1];
  if (ownsGroup(G.owner[idx], t.g)) rent *= MONOPOLY_BONUS;
  return Math.round(rent);
}
function propertyValue(idx) {
  const lv = G.level[idx]; if (lv <= 0) return 0;
  return Math.round(BOARD[idx].price * [0.5, 1.0, 1.75][lv - 1]);
}
function totalAssets(p) {
  if (p.bankrupt) return 0;
  let s = p.coins;
  for (let i = 0; i < BOARD_N; i++) if (G.owner[i] === p.id) s += propertyValue(i);
  return s;
}
function ownedCount(p) { let n = 0; for (let i = 0; i < BOARD_N; i++) if (G.owner[i] === p.id) n++; return n; }
/* 支付：to 为 null 表示付给系统（税、罚金等，不触发小北折扣） */
function payTo(from, to, rawAmount) {
  let amt = Math.max(0, Math.round(rawAmount));
  if (!from || from.bankrupt) return 0;
  if (to && to.id !== from.id && from.charId === 'xiaobei') amt = Math.round(amt * 0.85);
  const paid = Math.min(from.coins, amt);
  from.coins -= paid;
  if (to) to.coins += paid;
  if (paid < amt) markBankrupt(from, to);
  return paid;
}
function markBankrupt(p, creditor) {
  if (!p || p.bankrupt) return;
  p.bankrupt = true; p.coins = 0;
  for (let i = 0; i < BOARD_N; i++) if (G.owner[i] === p.id) { G.owner[i] = -1; G.level[i] = 0; }
}

/* ---------------- 对局状态 ---------------- */
let G = null;

const DEFAULT_PLAYERS = [
  { charId: 'xingye', name: '星野', isAI: false },
  { charId: 'luna', name: '小智', isAI: true },
  { charId: 'lan', name: '果果', isAI: true },
  { charId: 'xiaobei', name: '阿墨', isAI: true },
];
const SETUP = {
  count: 2, diff: 'normal', bankKey: 'b:it7', rounds: 10, timer: 15,
  players: JSON.parse(JSON.stringify(DEFAULT_PLAYERS)),
};

function activeCfg() {
  return {
    count: SETUP.count, diff: SETUP.diff, bankKey: SETUP.bankKey, rounds: SETUP.rounds, timer: SETUP.timer,
    players: SETUP.players.slice(0, SETUP.count).map(p => ({ charId: p.charId, name: (p.name || '').trim().slice(0, 8), isAI: !!p.isAI })),
  };
}

function createGame() {
  const cfg = activeCfg();
  let bank = getBankByKey(cfg.bankKey);
  if (!bank || !bank.questions || !bank.questions.length) { cfg.bankKey = 'b:' + BUILTIN_BANKS[0].id; bank = getBankByKey(cfg.bankKey); }
  bank = { ...bank, questions: bank.questions.map(q => ({ ...q })) };
  const players = cfg.players.map((s, i) => {
    const ch = CHAR_BY_ID[s.charId] || CHARS[0];
    const p = {
      id: i, charId: ch.id, char: ch, color: ch.color,
      name: (s.name || ch.name).trim().slice(0, 8) || ch.name,
      isAI: s.isAI, coins: START_COINS + (ch.id === 'miya' ? 150 : 0),
      pos: 0, petExp: 0, items: {}, bankrupt: false,
      stats: { correct: 0, wrong: 0, streak: 0, maxStreak: 0, fast: 0, asked: 0, earned: 0, bought: 0, upgraded: 0 },
    };
    if (ch.id === 'luna') p.items.lens = 1;
    return p;
  });
  return {
    cfg, bank, players, cur: 0, turns: 0, phase: 'init', over: false,
    owner: new Array(BOARD_N).fill(-1), level: new Array(BOARD_N).fill(0),
    usedQ: new Set(), asked: [], logs: [], chanceBag: [],
    startedAt: Date.now(),
  };
}

function curP() { return G.players[G.cur]; }
function roundNo() { return Math.min(G.cfg.rounds, Math.floor(G.turns / G.players.length) + 1); }

function nextQuestion() {
  const qs = G.bank.questions;
  if (!qs.length) return null;
  if (G.usedQ.size >= qs.length) G.usedQ.clear();
  let idx, guard = 0;
  do { idx = rnd(qs.length); guard++; } while (G.usedQ.has(idx) && guard < 400);
  G.usedQ.add(idx);
  return { ...qs[idx], _idx: idx };
}
function nextChance() {
  if (!G.chanceBag.length) G.chanceBag = shuffle(CHANCE_CARDS.map(c => c.id));
  const id = G.chanceBag.pop();
  return CHANCE_CARDS.find(c => c.id === id) || CHANCE_CARDS[0];
}
function answerText(q, choice) {
  if (q.t === 'fill') return choice == null ? '（未作答）' : String(choice);
  if (choice == null || choice < 0) return '（未作答）';
  return ['A', 'B', 'C', 'D', 'E', 'F'][choice] + '. ' + q.o[choice];
}
function checkAnswer(q, choice) {
  if (choice == null) return false;
  if (q.t === 'fill') {
    const n = normText(choice);
    if (!n) return false;
    return (q.a || []).some(a => normText(a) === n);
  }
  return choice === q.a;
}

/* ---------------- 错题本 ---------------- */
function wrongBookRecord(q, chosen, p) {
  const key = normText(q.q);
  const idx = SAVE.wrongBook.findIndex(w => normText(w.q) === key);
  const entry = {
    q: q.q, t: q.t, k: q.k || '', ex: q.ex || '', o: q.o || [], a: q.a,
    chosen: q.t === 'fill' ? String(chosen ?? '') : (chosen == null ? -1 : chosen),
    bank: G ? G.bank.title : '', date: Date.now(), count: idx >= 0 ? (SAVE.wrongBook[idx].count || 1) + 1 : 1,
  };
  if (idx >= 0) SAVE.wrongBook[idx] = entry; else SAVE.wrongBook.unshift(entry);
  if (SAVE.wrongBook.length > 200) SAVE.wrongBook.length = 200;
  saveNow();
  return entry;
}
function wrongBookResolve(q) {
  const key = normText(q.q);
  const i = SAVE.wrongBook.findIndex(w => normText(w.q) === key);
  if (i >= 0) { SAVE.wrongBook.splice(i, 1); saveNow(); return true; }
  return false;
}
function wrongBookHas(q) { const key = normText(q.q); return SAVE.wrongBook.some(w => normText(w.q) === key); }
