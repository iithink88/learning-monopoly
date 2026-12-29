/* ============================================================
 *  浮岛大富翁 · 界面与流程层
 * ============================================================ */
'use strict';

let stage = null, modalRoot = null;
const MODAL_STACK = [];
let ACTIVE_QUIZ = null;
let RANKED = null;
let TILES_EL = null, TOKENS_EL = null;
let SETTLE_ENTRY = null;
const DIFF_LABEL = { easy: '轻松', normal: '标准', hard: '大师' };
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/* ============================================================
 *  基础 UI 工具
 * ============================================================ */
function fitStage() {
  const s = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
  stage.style.transform = `translate(-50%,-50%) scale(${s})`;
}
function showScreen(id) {
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
}
function toast(html, type = '', dur = 2200) {
  const box = $('#toasts'); if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.innerHTML = html;
  box.appendChild(el);
  while (box.children.length > 3) box.removeChild(box.firstChild);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, dur);
}
let bannerTimer = 0;
function banner(html, type = '', dur = 1500) {
  const b = $('#banner'); if (!b) return Promise.resolve();
  clearTimeout(bannerTimer);
  b.className = 'show ' + type;
  b.innerHTML = `<div class="bn-inner">${html}</div>`;
  return new Promise(res => {
    bannerTimer = setTimeout(() => { b.classList.add('out'); setTimeout(() => { b.className = ''; b.innerHTML = ''; res(); }, 300); }, dur);
  });
}
function clearBanner() { clearTimeout(bannerTimer); const b = $('#banner'); if (b) { b.className = ''; b.innerHTML = ''; } }

/* ---------------- 彩带特效 ---------------- */
const FX = (() => {
  let canvas, ctx, parts = [], raf = 0, last = 0;
  const COLORS = ['#ffd166', '#ff8a5c', '#5ee88b', '#5ac8fa', '#c084fc', '#ff7eb6', '#fff3c4'];
  function init() {
    canvas = $('#fx-canvas'); if (!canvas) return;
    ctx = canvas.getContext('2d');
    canvas.width = 1600; canvas.height = 900;
  }
  function burst(x, y, count = 60, spread = 1) {
    if (!ctx) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, sp = (2 + Math.random() * 9) * spread;
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 5, g: 0.22 + Math.random() * 0.12, w: 5 + Math.random() * 7, h: 8 + Math.random() * 10,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: COLORS[rnd(COLORS.length)], life: 1, decay: 0.008 + Math.random() * 0.01, shape: rnd(3) });
    }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }
  function loop(now) {
    const dt = Math.min(34, now - last) / 16.67; last = now;
    ctx.clearRect(0, 0, 1600, 900);
    parts = parts.filter(p => p.life > 0 && p.y < 960);
    for (const p of parts) {
      p.vy += p.g * dt; p.vx *= 0.992; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= p.decay * dt;
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6)); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
      if (p.shape === 0) ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      else if (p.shape === 1) { ctx.beginPath(); ctx.arc(0, 0, p.w * 0.75, 0, 7); ctx.fill(); }
      else { ctx.beginPath(); ctx.moveTo(0, -p.h / 2); ctx.lineTo(p.w / 2, p.h / 2); ctx.lineTo(-p.w / 2, p.h / 2); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    if (parts.length) raf = requestAnimationFrame(loop); else { raf = 0; ctx.clearRect(0, 0, 1600, 900); }
  }
  return { init, burst };
})();
function burstAtToken(p, count = 26) {
  const pos = POS[p.pos] || { x: 800, y: 450 };
  FX.burst(pos.x, pos.y - 26, count, 0.7);
}

/* ---------------- 模态框 ---------------- */
function openModal(innerHTML, opts = {}) {
  const veil = document.createElement('div');
  veil.className = 'modal-veil' + (opts.top ? ' top' : '');
  veil.innerHTML = innerHTML;
  modalRoot.appendChild(veil);
  const entry = { veil, el: veil.firstElementChild, dismissible: opts.dismissible !== false, closed: false, onClose: opts.onClose };
  MODAL_STACK.push(entry);
  if (entry.dismissible) veil.addEventListener('mousedown', e => { if (e.target === veil) closeModal(entry); });
  veil.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => closeModal(entry)));
  return entry;
}
function closeModal(entry) {
  if (!entry || entry.closed) return;
  entry.closed = true;
  entry.veil.remove();
  const i = MODAL_STACK.indexOf(entry); if (i >= 0) MODAL_STACK.splice(i, 1);
  if (entry.onClose) entry.onClose();
}
function closeTopModal() { const m = MODAL_STACK[MODAL_STACK.length - 1]; if (m && m.dismissible) closeModal(m); }
function closeAllModals() { MODAL_STACK.slice().forEach(closeModal); ACTIVE_QUIZ = null; }

/* ---------------- 通用选择弹窗 ---------------- */
function chooseAction(o) {
  return new Promise(resolve => {
    const html = `<div class="modal dark-modal choice-modal" style="--cc:${o.color || '#ffd166'}">
      <div class="cm-head"><div class="cm-ico">${o.ico}</div><div><div class="cm-title">${o.title}</div><div class="cm-sub">${o.sub || ''}</div></div></div>
      <div class="cm-body">${o.actions.map((a, i) => `<button class="choice-btn ${a.primary ? 'primary' : ''} ${a.danger ? 'danger' : ''}" data-i="${i}" ${a.disabled ? 'disabled' : ''}>
        <span class="cb-ico">${a.ico}</span><span><span class="cb-t">${a.t}</span><span class="cb-s">${a.s || ''}</span></span></button>`).join('')}</div>
    </div>`;
    const entry = openModal(html, { dismissible: false });
    entry.veil.querySelectorAll('.choice-btn').forEach(btn => btn.addEventListener('click', () => {
      if (btn.disabled) return; SFX.play('click'); closeModal(entry); resolve(o.actions[+btn.dataset.i].v);
    }));
  });
}

/* ============================================================
 *  首页
 * ============================================================ */
function initFloaters() {
  const box = $('#home-floaters'); if (!box) return;
  const icons = ['✨', '⭐', '🪙', '💎', '🎲', '🌟', '✨', '🪙', '⭐', '💎', '🌟', '🎲'];
  box.innerHTML = icons.map((ic, i) => {
    const left = 30 + Math.round(Math.random() * 1540), dur = 9 + Math.random() * 9, delay = Math.random() * 12, size = 16 + Math.random() * 18;
    return `<span class="fl" style="left:${left}px; bottom:40px; font-size:${size}px; animation-duration:${dur}s; animation-delay:-${delay}s">${ic}</span>`;
  }).join('');
}
function updateHomeInfo() {
  $('#home-wrong-n').textContent = SAVE.wrongBook.length;
  updateSoundUI();
}
function updateSoundUI() {
  $('#btn-home-sound').textContent = SAVE.sound ? '🔊 音效：开' : '🔇 音效：关';
  $('#btn-setup-sound').textContent = SAVE.sound ? '🔊 音效：开' : '🔇 音效：关';
  $('#btn-game-sound').textContent = SAVE.sound ? '🔊' : '🔇';
  syncSeg();
}
function toggleSound() {
  SAVE.sound = !SAVE.sound; saveNow(); updateSoundUI();
  if (SAVE.sound) SFX.play('click');
}

/* ============================================================
 *  准备页
 * ============================================================ */
function syncSeg() {
  const set = (id, val) => $$('#' + id + ' button').forEach(b => b.classList.toggle('active', String(b.dataset.v) === String(val)));
  set('seg-count', SETUP.count); set('seg-diff', SETUP.diff); set('seg-rounds', SETUP.rounds);
  set('seg-timer', SETUP.timer); set('seg-sound', SAVE.sound ? 'on' : 'off');
}
function openSetup() {
  closeAllModals(); clearBanner();
  showScreen('scr-setup');
  renderSetupStep(1);
  syncSeg();
  renderPlayerCards();
  renderBankGrid(); renderBankPreview(); renderSummary();
}
function renderSetupStep(n) {
  $('#setup-step-1').classList.toggle('hidden', n !== 1);
  $('#setup-step-2').classList.toggle('hidden', n !== 2);
  $$('.step-dot').forEach(d => d.classList.toggle('active', +d.dataset.step === n));
}
function renderPlayerCards() {
  const wrap = $('#s1-cards'); if (!wrap) return;
  let html = '';
  for (let i = 0; i < SETUP.count; i++) {
    const s = SETUP.players[i]; const ch = CHAR_BY_ID[s.charId] || CHARS[0];
    const ci = CHARS.findIndex(c => c.id === ch.id);
    html += `<div class="pcard ${s.isAI ? 'ai' : ''}" style="--c:${ch.color}" data-i="${i}">
      <div class="pcard-top">
        <span class="p-seat"><i>${s.isAI ? 'AI' : '你'}</i>${s.isAI ? '电脑座位 ' + (i + 1) : '玩家座位 ' + (i + 1)}</span>
        <div class="seg seg-sm"><button data-v="0" class="${!s.isAI ? 'active' : ''}">玩家</button><button data-v="1" class="${s.isAI ? 'active' : ''}">电脑</button></div>
      </div>
      <div class="pcard-stage" data-act="next" title="点击切换角色">
        <div class="pcard-glow"></div>
        <img src="${ch.img}" alt="${ch.name}" draggable="false">
        <div class="p-ai-tag">🤖 AI 对手 · ${DIFF_LABEL[SETUP.diff]}</div>
        <div class="pcard-arrows"><button class="arr" data-dir="-1" title="上一位">‹</button><button class="arr" data-dir="1" title="下一位">›</button></div>
      </div>
      <div class="p-name-row"><input class="p-name" maxlength="8" value="${esc(s.name || ch.name)}" spellcheck="false" autocomplete="off"><span class="p-title">${ch.title}</span></div>
      <div class="p-trait">✨ ${ch.trait}</div>
      <p class="p-desc">${ch.desc}</p>
      <div class="p-boot">💰 起始星币 <b>${fmt(START_COINS + (ch.id === 'miya' ? 150 : 0))}</b>${ch.id === 'luna' ? '　·　👓 透视眼镜 ×1' : ''}</div>
      <div class="p-dots">${CHARS.map((c, k) => `<i class="${k === ci ? 'on' : ''}"></i>`).join('')}</div>
    </div>`;
  }
  wrap.innerHTML = html;
}
function changeChar(i, dir) {
  const s = SETUP.players[i]; const cur = CHAR_BY_ID[s.charId] || CHARS[0];
  const used = new Set(SETUP.players.slice(0, SETUP.count).filter((_, k) => k !== i).map(x => x.charId));
  const ci = CHARS.findIndex(c => c.id === cur.id);
  let next = (ci + dir + CHARS.length) % CHARS.length, guard = 0;
  while (used.has(CHARS[next].id) && guard < 8) { next = (next + dir + CHARS.length) % CHARS.length; guard++; }
  const nch = CHARS[next];
  const oldName = (s.name || '').trim();
  const wasDefault = !oldName || oldName === cur.name || AI_NAMES.includes(oldName);
  s.charId = nch.id;
  if (wasDefault) s.name = s.isAI ? AI_NAMES[i] : nch.name;
  renderPlayerCards();
}
function setRole(i, isAI) {
  const s = SETUP.players[i]; const ch = CHAR_BY_ID[s.charId] || CHARS[0];
  const oldName = (s.name || '').trim();
  const wasDefault = !oldName || oldName === ch.name || AI_NAMES.includes(oldName);
  s.isAI = isAI;
  if (wasDefault) s.name = isAI ? AI_NAMES[i] : ch.name;
  renderPlayerCards();
}
function randomLineup() {
  const chars = shuffle(CHARS);
  for (let i = 0; i < SETUP.count; i++) {
    const s = SETUP.players[i]; s.charId = chars[i].id;
    s.name = s.isAI ? AI_NAMES[i] : (i === 0 ? chars[i].name + '队长' : chars[i].name);
  }
  renderPlayerCards();
}
function renderBankGrid() {
  const grid = $('#bank-grid'); if (!grid) return;
  const banks = getAllBanks();
  if (!banks.some(b => b.key === SETUP.bankKey)) SETUP.bankKey = banks[0].key;
  grid.innerHTML = banks.map(b => `<button class="bank-card ${b.key === SETUP.bankKey ? 'selected' : ''}" style="--bc:${b.color || '#38bdf8'}" data-key="${b.key}">
      <span class="bc-ico">${b.icon || '📘'}</span>
      <span class="bc-main"><span class="bc-name">${esc(b.title)}</span><span class="bc-sub">${esc(b.sub || b.subject || '')}</span></span>
      <span class="bc-count">${b.questions.length} 题</span><span class="bc-flag">✓ 已选</span>
    </button>`).join('') + `<button class="bank-card bank-add" data-key="__upload"><span class="bc-ico">＋</span><span class="bc-main"><span class="bc-name">上传我的题库</span><span class="bc-sub">Word / Excel / TXT / 粘贴</span></span></button>`;
}
function renderBankPreview() {
  const prev = $('#bank-preview'); if (!prev) return;
  const b = getBankByKey(SETUP.bankKey);
  if (!b || !b.questions.length) { prev.innerHTML = `<div class="bp-empty"><div style="font-size:40px">📭</div><div>这个题库还没有题目。<br>点击下方「上传自定义题库」添加吧！</div></div>`; return; }
  const q = b.questions[0];
  const tags = [...new Set(b.questions.map(x => x.k).filter(Boolean))].slice(0, 6);
  prev.innerHTML = `<div class="bp-head"><span class="bp-title">${b.icon || '📘'} ${esc(b.title)}</span><span class="bp-count">共 ${b.questions.length} 题</span>
      <div class="bp-tags">${tags.map(t => `<span class="bp-tag">${esc(t)}</span>`).join('')}</div></div>
    <div class="bp-sample"><span class="bs-k">题例 · ${esc(q.k || '知识题')}</span>
      <div class="bs-q">${esc(q.q)}</div>
      ${q.t === 'fill' ? `<div class="bs-o" style="grid-template-columns:1fr"><span>✍️ 填空题 · 参考答案：<b>${esc((q.a || []).join(' / '))}</b></span></div>`
      : `<div class="bs-o">${q.o.map((o, i) => `<span><b>${LETTERS[i]}.</b> ${esc(o)}</span>`).join('')}</div>`}
    </div>`;
}
function renderSummary() {
  const el = $('#s2-summary'); if (!el) return;
  const cfg = activeCfg(); const b = getBankByKey(cfg.bankKey);
  const hasAI = cfg.players.some(p => p.isAI);
  const names = cfg.players.map(s => `${s.isAI ? '🤖' : '🧑'} ${esc(s.name || CHAR_BY_ID[s.charId].name)}`).join('　');
  el.innerHTML = `
    <div class="sm-row"><span>冒险阵容</span><b>${names}</b></div>
    <div class="sm-row"><span>知识题库</span><b class="gold">${b.icon || '📘'} ${esc(b.title)}（${b.questions.length} 题）</b></div>
    <div class="sm-row"><span>对局回合</span><b>${cfg.rounds} 回合 · 每人 ${cfg.rounds} 次掷骰</b></div>
    <div class="sm-row"><span>答题限时</span><b>${cfg.timer} 秒 / 题 · 5 秒内答对触发极速暴击</b></div>
    <div class="sm-row"><span>电脑难度</span><b>${hasAI ? DIFF_LABEL[cfg.diff] + '（答题正确率约 ' + Math.round(AI_ACC[cfg.diff] * 100) + '%）' : '本局没有电脑对手'}</b></div>
    <div class="sm-row"><span>胜利条件</span><b>回合结束时总资产最高者获胜</b></div>`;
}

/* ============================================================
 *  棋盘
 * ============================================================ */
function catmullPath(pts, closed = true) {
  const n = pts.length; let d = '';
  const P = i => pts[(i % n + n) % n];
  for (let i = 0; i < n; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    if (i === 0) d += `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} `;
    const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
    d += `C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} `;
  }
  return d + (closed ? 'Z' : '');
}
function buildBoard() {
  // 路径
  const svg = $('#board-svg');
  const d = catmullPath(POS, true);
  svg.innerHTML = `
    <path d="${d}" fill="none" stroke="rgba(8,12,36,.6)" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="rgba(255,196,80,.42)" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="rgba(255,244,212,.95)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0.1 15"/>
    <path d="${d}" fill="none" stroke="rgba(255,214,120,.5)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;

  // 地块
  const tiles = $('#tiles'); tiles.innerHTML = '';
  BOARD.forEach((t, i) => {
    const el = document.createElement('div');
    el.className = `tile t-${t.t}` + (t.t === 'prop' ? ` g-${t.g}` : '');
    el.dataset.i = i;
    if (t.t === 'prop') el.style.setProperty('--gc', GROUPS[t.g].color);
    el.style.left = POS[i].x + 'px'; el.style.top = POS[i].y + 'px';
    el.innerHTML = `<div class="tile-body"><span class="tico">${t.icon}</span></div><div class="tile-flag"></div><div class="tile-lv"></div><div class="tlabel"><b>${t.name}</b><i></i></div>`;
    el.addEventListener('mouseenter', () => showTileTip(i));
    el.addEventListener('mouseleave', hideTileTip);
    tiles.appendChild(el);
  });
  TILES_EL = tiles;
  hideTileTip();
}
function tileEl(i) { return TILES_EL ? TILES_EL.children[i] : null; }
function updateTile(i) {
  const el = tileEl(i); if (!el || !G) return;
  const t = BOARD[i]; const owner = G.owner[i], lv = G.level[i];
  const flag = el.querySelector('.tile-flag'), lvEl = el.querySelector('.tile-lv'), sub = el.querySelector('.tlabel i');
  if (t.t === 'prop') {
    if (owner >= 0) {
      const p = G.players[owner];
      flag.classList.add('show'); flag.style.background = p.color; flag.title = p.name;
      lvEl.classList.add('show'); lvEl.textContent = '★'.repeat(lv);
      sub.textContent = 'Lv.' + lv;
      sub.style.color = '#ffe066';
    } else {
      flag.classList.remove('show'); lvEl.classList.remove('show'); lvEl.textContent = '';
      sub.textContent = '¥' + t.price; sub.style.color = '#ffd166';
    }
  } else {
    sub.textContent = { start: '经过+300', chance: '命运卡', quiz: '答对+150', shop: '答对选道具', spring: '+80·龙粮+1', pet: '喂养试炼' }[t.t] || '';
  }
}
function updateAllTiles() { for (let i = 0; i < BOARD_N; i++) updateTile(i); }
function rentAt(idx, lv) {
  const t = BOARD[idx]; let r = t.price * RENT_MULT[lv - 1];
  if (G && ownsGroup(G.owner[idx], t.g)) r *= MONOPOLY_BONUS;
  return Math.round(r);
}
function showTileTip(i) {
  const tip = $('#tile-tip'); if (!tip || !G) return;
  const t = BOARD[i], owner = G.owner[i], lv = G.level[i];
  if (t.t === 'prop') {
    const gname = GROUPS[t.g].name;
    let html = `<div class="tt-name">${t.icon} ${t.name} <span style="font-size:11px;color:${GROUPS[t.g].color}">${gname}系</span></div>
      <div class="tt-row"><span>地价 / 抢购价(5折)</span><b>¥${t.price} / ¥${buyCost(i)}</b></div>
      <div class="tt-row"><span>租金 Lv1 · Lv2 · Lv3</span><b>${fmt(rentAt(i, 1))} · ${fmt(rentAt(i, 2))} · ${fmt(rentAt(i, 3))}</b></div>`;
    if (owner >= 0) {
      html += `<div class="tt-row"><span>持有者</span><b class="tt-own">${esc(G.players[owner].name)} · Lv.${lv}</b></div>`;
      if (ownsGroup(owner, t.g)) html += `<div class="tt-row"><span style="color:#ffe08a">✨ 同色垄断：租金 +50%</span></div>`;
    } else html += `<div class="tt-row"><span>状态</span><b>无主 · 答对即可 5 折抢购</b></div>`;
    tip.innerHTML = html;
  } else {
    const desc = {
      start: '经过 +300 星币，恰好停留再 +500 星币',
      chance: '抽一张命运卡：奖励、移动、道具或加试',
      quiz: '答对 +150 星币 + 2 龙粮；5 秒内答对奖励 ×1.5、龙粮 +1',
      shop: '先答对一题，再从 3 件道具中任选 1 件',
      spring: '休息一下：+80 星币，龙粮 +1',
      pet: '喂养试炼：答对龙粮 +3 并得 60 星币，答错也有龙粮 +1',
    }[t.t];
    tip.innerHTML = `<div class="tt-name">${t.icon} ${t.name}</div><div class="tt-row"><span style="white-space:normal;max-width:230px;color:#c9d5f5">${desc}</span></div>`;
  }
  const x = POS[i].x, y = POS[i].y;
  tip.style.display = 'block';
  const w = 248, h = tip.offsetHeight || 110;
  tip.style.left = clamp(x + 46, 8, 1600 - w - 8) + 'px';
  tip.style.top = clamp(y - h / 2, 8, 900 - h - 8) + 'px';
}
function hideTileTip() { const tip = $('#tile-tip'); if (tip) tip.style.display = 'none'; }

/* ---------------- 玩家面板 & 棋子 ---------------- */
function buildTokens() {
  const box = $('#tokens'); TOKENS_EL = box; box.innerHTML = '';
  G.players.forEach(p => {
    const el = document.createElement('div');
    el.className = 'token'; el.dataset.p = p.id;
    el.style.setProperty('--c', p.color);
    el.style.backgroundImage = `url(${p.char.img})`;
    el.innerHTML = `<span class="token-crown">👑</span>`;
    box.appendChild(el);
  });
  renderTokens();
}
function tokenOf(pid) { return TOKENS_EL ? TOKENS_EL.querySelector(`.token[data-p="${pid}"]`) : null; }
const TOKEN_OFF = { 1: [[0, 3]], 2: [[-16, 2], [16, 2]], 3: [[-17, -5], [17, -5], [0, 15]], 4: [[-16, -7], [16, -7], [-16, 13], [16, 13]] };
function renderTokens() {
  if (!TOKENS_EL || !G) return;
  const groups = {};
  G.players.forEach(p => { if (!p.bankrupt) (groups[p.pos] = groups[p.pos] || []).push(p); });
  G.players.forEach(p => {
    const el = tokenOf(p.id); if (!el) return;
    if (p.bankrupt) { el.style.display = 'none'; return; }
    el.style.display = '';
    const mates = groups[p.pos] || [p];
    let k = mates.indexOf(p);
    const offs = TOKEN_OFF[Math.min(4, mates.length)];
    // 3 人时中间那位用第 3 个偏移；保持稳定顺序按 player id
    mates.sort((a, b) => a.id - b.id); k = mates.indexOf(p);
    const [dx, dy] = offs[Math.min(k, offs.length - 1)];
    const x = POS[p.pos].x + dx, y = POS[p.pos].y + dy;
    el.style.setProperty('--tx', x + 'px'); el.style.setProperty('--ty', y + 'px');
    el.style.transform = `translate(${x}px, ${y}px)`;
    el.classList.toggle('active', !G.over && G.cur === p.id);
  });
  // 当前玩家棋子置顶
  if (!G.over) { const ce = tokenOf(G.cur); if (ce) ce.style.zIndex = 34; G.players.forEach(p => { const e = tokenOf(p.id); if (e && p.id !== G.cur) e.style.zIndex = ''; }); }
}
function hopToken(p) {
  const el = tokenOf(p.id); if (!el) return;
  el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
  setTimeout(() => el.classList.remove('hop'), 210);
}
function itemsChipsHtml(p) {
  let s = '';
  for (const id of ITEM_IDS) {
    const n = p.items[id] || 0; if (n > 0) s += `<span class="phud-chip item" title="${ITEMS[id].name}：${ITEMS[id].desc}">${ITEMS[id].icon}${n > 1 ? '×' + n : ''}</span>`;
  }
  return s;
}
function renderHUD() {
  if (!G) return;
  const box = $('#hud-players');
  box.innerHTML = G.players.map(p => {
    const lv = petLevel(p);
    const active = !G.over && G.cur === p.id;
    return `<div class="phud ${active ? 'active' : ''} ${p.bankrupt ? 'bankrupt' : ''}" style="--c:${p.color}">
      <div class="phud-ava" style="background-image:url(${p.char.img})"><span class="phud-lv">Lv.${lv}</span></div>
      <div class="phud-main">
        <div class="phud-row1"><span class="phud-name">${esc(p.name)}</span>${p.isAI ? '' : '<span class="phud-you">你</span>'}<span class="phud-coins">💰 ${fmt(p.coins)}</span></div>
        <div class="phud-row2">${p.bankrupt ? '<span class="phud-chip">💥 已出局</span>' : `<span class="phud-chip pet" title="${PET_LEVELS[lv].name}：金币奖励 +${Math.round(PET_LEVELS[lv].bonus * 100)}%">${PET_LEVELS[lv].emoji} ${PET_LEVELS[lv].name}</span><span class="phud-chip" title="拥有地标">🏠 ${ownedCount(p)}</span>${itemsChipsHtml(p)}`}</div>
      </div>
    </div>`;
  }).join('');
  $('#hud-round').textContent = `第 ${roundNo()} / ${G.cfg.rounds} 回合`;
  $('#hud-bank-ico').textContent = G.bank.icon || '📘';
  $('#hud-bank').textContent = G.bank.title;
  const p = curP();
  if (p && !G.over) {
    $('#hud-turn').innerHTML = `轮到 <b>${esc(p.name)}</b> ${p.isAI ? '思考中…' : '掷骰'}`;
    $('#hud-turn').classList.toggle('ai', p.isAI);
  }
}
function pushLog(html, cls = '') {
  const list = $('#log-list'); if (!list) return;
  const el = document.createElement('div'); el.className = 'log-item ' + cls; el.innerHTML = html;
  list.insertBefore(el, list.firstChild);
  while (list.children.length > 5) list.removeChild(list.lastChild);
}
function updateRollBtn() {
  const btn = $('#btn-roll'); if (!btn || !G) return;
  const p = curP();
  const can = !G.over && G.phase === 'idle' && p && !p.isAI && !p.bankrupt;
  btn.disabled = !can; btn.classList.toggle('ready', !!can);
  $('#btn-roll-text').textContent = G.over ? '对局结束' : (can ? '掷骰子' : (p && p.isAI ? '电脑思考中' : '请稍候…'));
  const hint = $('#roll-hint');
  if (!hint) return;
  if (G.over) hint.innerHTML = '';
  else if (can) hint.innerHTML = '按 <kbd>空格</kbd> 掷骰子';
  else if (p && p.isAI) hint.innerHTML = '🤖 电脑回合，稍等片刻…';
  else hint.innerHTML = '进行中…';
}

/* ---------------- 骰子 ---------------- */
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const DICE_ORIENT = { 1: 'rotateX(0deg) rotateY(0deg)', 2: 'rotateY(-90deg) rotateX(0deg)', 3: 'rotateX(-90deg) rotateY(0deg)', 4: 'rotateX(90deg) rotateY(0deg)', 5: 'rotateY(90deg) rotateX(0deg)', 6: 'rotateY(180deg) rotateX(0deg)' };
function buildDice() {
  const dice = $('#dice3d'); if (!dice) return;
  let html = '';
  for (let n = 1; n <= 6; n++) {
    let cells = '';
    for (let c = 0; c < 9; c++) cells += PIPS[n].includes(c) ? `<span class="pip ${(n === 1 || n === 4) ? 'red' : ''}"></span>` : '<span></span>';
    html += `<div class="dface f${n}">${cells}</div>`;
  }
  dice.innerHTML = html;
  dice.style.transform = DICE_ORIENT[1];
}
async function rollDiceAnim(n) {
  const veil = $('#dice-veil'), dice = $('#dice3d'), res = $('#dice-result');
  return new Promise(async resolve => {
    veil.classList.remove('hidden');
    res.classList.remove('show');
    const startT = pickOne(['rotateX(40deg) rotateY(30deg)', 'rotateX(-30deg) rotateY(60deg)', 'rotateX(20deg) rotateY(-50deg)']);
    const end = DICE_ORIENT[n] + ' scale(1.08)';
    const anim = dice.animate([
      { transform: `${startT} scale(.5) translateY(-20px)` },
      { transform: `rotateX(${540 + rnd(180)}deg) rotateY(${360 + rnd(180)}deg) rotateZ(30deg) scale(1.22) translateY(-46px)`, offset: 0.55 },
      { transform: end },
    ], { duration: 1000, easing: 'cubic-bezier(.3,.7,.25,1)' });
    try { await anim.finished; } catch (e) { /* ignore */ }
    dice.style.transform = end;
    dice.animate([{ transform: end + ' translateY(0)' }, { transform: end + ' translateY(-14px)' }, { transform: end + ' translateY(0)' }], { duration: 300, easing: 'ease-out' });
    res.textContent = n + ' 点';
    res.classList.add('show');
    await sleep(820);
    res.classList.remove('show');
    veil.classList.add('hidden');
    resolve();
  });
}

/* ============================================================
 *  提问（核心交互）
 * ============================================================ */
function settleQuizRewards(p, res, opt) {
  if (!res.correct) return `<span class="rew bad">本题没有获得奖励</span>`;
  const chips = [];
  let b = opt.base;
  if (res.fast) { b = Math.round(b * 1.5); chips.push('<span class="rew great">⚡ 极速暴击 ×1.5</span>'); }
  if (p.items.lucky > 0) { p.items.lucky--; b *= 2; chips.push('<span class="rew great">🌟 幸运星 ×2</span>'); }
  const got = gain(p, b, { kind: opt.kind || 'quiz' });
  let pe = opt.pet || 0;
  if (res.fast && pe > 0) pe += 1;
  const up = pe > 0 ? addPetExp(p, pe) : 0;
  chips.unshift(`<span class="rew">💰 +${fmt(got)} 星币</span>`);
  if (pe > 0) chips.push(`<span class="rew pet">🐉 龙粮 +${pe}</span>`);
  if (up) {
    chips.push(`<span class="rew pet">✨ 进化为「${PET_LEVELS[up].name}」</span>`);
    setTimeout(() => { SFX.play('levelup'); toast(`🐉 小奶龙进化为「${PET_LEVELS[up].name}」！金币奖励加成 +${Math.round(PET_LEVELS[up].bonus * 100)}%，星币奖励更丰厚啦`, 'gold', 2600); }, 500);
  }
  return chips.join('');
}

function askQuestion(p, o = {}) {
  return new Promise(resolve => {
    const q = nextQuestion();
    if (!q) { resolve({ correct: false, fast: false, q: null, choice: null, timedOut: true }); return; }
    let total = o.timer || G.cfg.timer;
    const notes = [];
    const isHuman = !p.isAI;
    if (isHuman && p.items.sand > 0) { p.items.sand--; total += 8; notes.push('⏳ 极速沙漏：答题时间 +8 秒'); }
    const elim = new Set();
    if (isHuman && p.items.lens > 0 && q.t !== 'fill' && q.o.length >= 4) {
      p.items.lens--;
      const wrongs = q.o.map((_, i) => i).filter(i => i !== q.a);
      shuffle(wrongs).slice(0, 2).forEach(i => elim.add(i));
      notes.push('👓 透视眼镜：已排除 2 个错误选项');
    }
    let optsHtml = '';
    if (q.t === 'fill') {
      optsHtml = `<div class="q-fill"><input id="q-fill-input" type="text" placeholder="在这里输入答案，按回车提交…" autocomplete="off" spellcheck="false"><button class="btn btn-gold btn-lg" id="q-fill-submit">提交</button></div>`;
    } else {
      optsHtml = `<div class="q-opts" ${q.o.length > 4 ? 'style="grid-template-columns:1fr"' : ''}>` + q.o.map((op, i) =>
        `<button class="q-opt ${elim.has(i) ? 'elim' : ''}" data-i="${i}" ${elim.has(i) ? 'disabled' : ''}><span class="k">${LETTERS[i]}</span><span class="t">${esc(op)}</span></button>`).join('') + `</div>`;
    }
    const tag = [G.bank.subject || '', q.k || ''].filter(Boolean).join(' · ');
    const rc = o.rc || ['#f97316', '#dc2626'];
    const html = `<div class="modal quiz-modal" style="--rc:${rc[0]};--rc2:${rc[1]}">
      <div class="quiz-head">
        <div class="qh-left"><span class="q-tag">${esc(tag || '知识挑战')}</span><span class="q-title">${esc(o.title || '知识试炼')}${p.isAI ? ' · ' + esc(p.name) : ''}</span></div>
        <div class="q-timer" id="q-timer"><span>⏱</span><div class="q-bar"><i id="q-bar-fill"></i></div><span class="q-secs" id="q-secs">${total.toFixed(1)}s</span></div>
      </div>
      <div class="quiz-body">
        ${o.sub ? `<div class="q-sub">${o.sub}</div>` : ''}
        ${notes.length ? `<div class="q-chips" style="margin-top:8px">${notes.map(n => `<span class="q-chip">${n}</span>`).join('')}</div>` : ''}
        <div class="q-text">${esc(q.q)}</div>
        ${optsHtml}
        <div id="q-fb-slot"></div>
      </div>
      <div class="quiz-foot">
        <div class="foot-note" id="q-foot-note">${o.foot || '⚡ 5 秒内答对触发「极速暴击」 · 答错自动进入错题本'}</div>
        <button class="btn btn-primary btn-continue hidden" id="q-continue">继续 →</button>
      </div>
    </div>`;
    const entry = openModal(html, { dismissible: false });
    const modal = entry.el;
    const $m = s => modal.querySelector(s);
    const timerEl = $m('#q-timer'), secsEl = $m('#q-secs'), barEl = $m('#q-bar-fill'), footEl = $m('#q-foot-note');
    let done = false, startT = performance.now(), raf = 0, aiTimer = 0, autoTimer = 0, lastTick = Math.ceil(total), doneSt = false;
    const quizId = Date.now() + '_' + rnd(99999);
    if (isHuman) { try { SFX.play('card'); } catch (e) { /* ignore */ } }

    function stopTimers() { cancelAnimationFrame(raf); clearTimeout(aiTimer); clearTimeout(autoTimer); }
    function tick() {
      if (doneSt) return;
      const el = (performance.now() - startT) / 1000;
      const remain = Math.max(0, total - el);
      secsEl.textContent = remain.toFixed(1) + 's';
      barEl.style.width = (remain / total * 100) + '%';
      timerEl.classList.toggle('low', remain <= 3.2);
      const rs = Math.ceil(remain);
      if (rs !== lastTick && rs <= 3 && rs > 0) { lastTick = rs; SFX.play('tick'); }
      if (remain <= 0) { choose(null, true); return; }
      raf = requestAnimationFrame(tick);
    }
    function doFillSubmit() { const inp = $m('#q-fill-input'); if (!inp || done) return; const v = inp.value.trim(); if (!v) { inp.focus(); return; } choose(v, false); }

    function choose(choice, timedOut) {
      if (done) return; done = true; doneSt = true;
      stopTimers();
      const elapsed = timedOut ? total : (performance.now() - startT) / 1000;
      const correct = !timedOut && checkAnswer(q, choice);
      const fast = correct && isHuman && elapsed <= FAST_WINDOW;
      if (q.t === 'fill') {
        const inp = $m('#q-fill-input'); if (inp) { inp.disabled = true; inp.classList.add(correct ? 'ok' : 'no'); }
        const sb = $m('#q-fill-submit'); if (sb) sb.remove();
      } else {
        modal.querySelectorAll('.q-opt').forEach(btn => {
          const i = +btn.dataset.i; btn.disabled = true; btn.classList.remove('elim');
          if (i === q.a) { btn.classList.remove('dim'); btn.classList.add('correct'); btn.insertAdjacentHTML('beforeend', '<span class="tag-r">正确答案' + (i === choice ? ' · 你选对了' : '') + '</span>'); }
          else if (i === choice) { btn.classList.remove('dim'); btn.classList.add('wrong'); btn.insertAdjacentHTML('beforeend', '<span class="tag-r">你的选择</span>'); }
          else btn.classList.add('dim');
        });
      }
      timerEl.classList.remove('low');
      secsEl.textContent = timedOut ? '超时' : elapsed.toFixed(1) + 's';
      barEl.style.width = '0%';
      // 统计
      p.stats.asked++;
      if (correct) { p.stats.correct++; p.stats.streak++; p.stats.maxStreak = Math.max(p.stats.maxStreak, p.stats.streak); if (fast) p.stats.fast++; }
      else { p.stats.wrong++; p.stats.streak = 0; }
      let wb = '';
      if (!correct) { wrongBookRecord(q, timedOut ? null : choice, p); wb = 'err'; }
      else if (wrongBookResolve(q)) wb = 'ok';
      const res = { correct, fast, q, choice: timedOut ? null : choice, elapsed, timedOut };
      G.asked.push({ q, choice: timedOut ? null : choice, correct, fast, timedOut, elapsed, pname: p.name, pid: p.id, title: o.title || '' });
      // 奖励结算
      let settleHtml = '';
      try { settleHtml = (o.settle ? o.settle(res) : '') || ''; } catch (e) { console.error(e); }
      // 反馈
      const ansLine = q.t === 'fill' ? `参考答案：<b>${esc((q.a || []).join(' / '))}</b>` : `正确答案：<b>${LETTERS[q.a]}. ${esc(q.o[q.a])}</b>`;
      const fb = document.createElement('div');
      fb.className = 'q-fb ' + (correct ? 'ok' : 'no');
      fb.innerHTML = `<div class="fb-title">${correct ? '🎉 回答正确！' : (timedOut ? '⏰ 时间到！' : '😣 很遗憾，答错了')}${fast ? '<span class="rew great">⚡ 极速暴击</span>' : ''}<small>${ansLine}</small></div>
        ${q.ex ? `<div class="fb-ex"><b>【解析】</b>${esc(q.ex)}</div>` : ''}
        <div class="fb-settle">${settleHtml}${wb === 'ok' ? '<span class="rew pet">📕 已攻克错题，移出错题本</span>' : ''}${wb === 'err' ? '<span class="rew note">📕 已记入错题本</span>' : ''}</div>`;
      $m('#q-fb-slot').appendChild(fb);
      renderHUD();
      SFX.play(correct ? 'correct' : 'wrong');
      if (correct && !p.isAI) burstAtToken(p, fast ? 30 : 18);
      const cont = $m('#q-continue');
      footEl.textContent = correct ? (fast ? '⚡ 极速暴击已触发，奖励已翻倍！' : '回答正确，继续保持！') : '错题已收进错题本，复盘时再把它攻克。';
      const reveal = () => { try { fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* ignore */ } };
      reveal();
      if (isHuman) {
        cont.classList.remove('hidden');
        cont.onclick = () => { SFX.play('click'); closeModal(entry); resolve(res); };
        setTimeout(() => { try { cont.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 40);
        ACTIVE_QUIZ = { id: quizId, done: () => done, cont: () => cont.click(), fill: doFillSubmit };
      } else {
        autoTimer = setTimeout(() => { closeModal(entry); resolve(res); }, 2200);
      }
    }

    // 选项 / 填空事件
    modal.querySelectorAll('.q-opt').forEach(btn => btn.addEventListener('click', () => { if (done || btn.disabled) return; choose(+btn.dataset.i, false); }));
    const fillInp = $m('#q-fill-input'), fillBtn = $m('#q-fill-submit');
    if (fillInp) {
      fillInp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); doFillSubmit(); } });
      if (fillBtn) fillBtn.addEventListener('click', doFillSubmit);
      setTimeout(() => { try { fillInp.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 60);
    }
    entry.onClose = () => { doneSt = true; stopTimers(); if (ACTIVE_QUIZ && ACTIVE_QUIZ.id === quizId) ACTIVE_QUIZ = null; };

    // 开始计时 / AI 作答
    raf = requestAnimationFrame(tick);
    if (p.isAI) {
      const delay = 1300 + rnd(900);
      aiTimer = setTimeout(() => {
        if (done) return;
        const acc = o.acc ?? AI_ACC[G.cfg.diff];
        const willRight = Math.random() < acc;
        let choice;
        if (q.t === 'fill') choice = willRight ? q.a[0] : '不确定';
        else if (willRight) choice = q.a;
        else { const wrongs = q.o.map((_, i) => i).filter(i => i !== q.a); choice = pickOne(wrongs); }
        choose(choice, false);
      }, delay);
    }
  });
}

/* ---------- 命运卡 / 道具三选一 ---------- */
function showChanceCard(card) {
  return new Promise(resolve => {
    const good = ['redpack', 'bag', 'dividend', 'gift', 'dragon', 'lucky', 'dice', 'shield', 'toll', 'home', 'tailwind', 'sprint'].includes(card.id);
    const html = `<div class="modal chance-modal ${good ? 'gold' : ''}">
      <div class="ch-ribbon">🌀 幸运风车 · 命运卡</div>
      <div class="ch-icon">${card.icon}</div>
      <div class="ch-title">${esc(card.title)}</div>
      <div class="ch-text">${esc(card.text)}</div>
      <button class="btn btn-gold btn-lg" id="ch-ok">接受命运 →</button>
    </div>`;
    const entry = openModal(html, { dismissible: false });
    entry.veil.querySelector('#ch-ok').addEventListener('click', () => { SFX.play('click'); closeModal(entry); resolve(); });
  });
}
function chooseItem(pool) {
  return new Promise(resolve => {
    const html = `<div class="modal dark-modal item-modal">
      <div class="im-title">🧰 道具工坊 · 三选一</div>
      <div class="im-sub">答对啦！挑一件带走，道具会在合适的时机自动生效</div>
      <div class="im-cards">${pool.map(id => `<button class="item-card" data-id="${id}"><div class="ic-ico">${ITEMS[id].icon}</div><div class="ic-name">${ITEMS[id].name}</div><div class="ic-desc">${ITEMS[id].desc}</div></button>`).join('')}</div>
    </div>`;
    const entry = openModal(html, { dismissible: false });
    entry.veil.querySelectorAll('.item-card').forEach(btn => btn.addEventListener('click', () => { SFX.play('card'); closeModal(entry); resolve(btn.dataset.id); }));
  });
}
function grantItem(p, id) {
  if (id === 'coinBag') { const g = gain(p, 180); toast(`💰 星币福袋：+${fmt(g)} 星币！`, 'gold'); SFX.play('coin'); return; }
  p.items[id] = (p.items[id] || 0) + 1;
  toast(`${ITEMS[id].icon} 获得【${ITEMS[id].name}】×1：${ITEMS[id].desc}`, 'good', 2400);
  SFX.play('card'); renderHUD();
}

/* ============================================================
 *  地块结算
 * ============================================================ */
async function resolveTile(p) {
  if (!G || G.over) return;
  const t = BOARD[p.pos];
  switch (t.t) {
    case 'start': {
      const got = gain(p, LAND_START);
      toast(`⛵ 停在浮岛码头，额外领取 +${fmt(got)} 星币！`, 'gold');
      pushLog(`<b>${esc(p.name)}</b> 停在码头，领取 ${fmt(got)} 星币`, 'good'); SFX.play('coin');
      await sleep(650); break;
    }
    case 'prop': await resolveProp(p, p.pos); break;
    case 'chance': await resolveChance(p); break;
    case 'shop': await resolveShop(p); break;
    case 'quiz': await resolveQuizTile(p); break;
    case 'spring': {
      const got = gain(p, 80); const up = addPetExp(p, 1);
      toast(`💧 星露泉：+${fmt(got)} 星币，龙粮 +1${up ? ` · 小奶龙进化为「${PET_LEVELS[up].name}」！` : ''}`, 'good', 2400);
      pushLog(`<b>${esc(p.name)}</b> 在星露泉休息，+${fmt(got)} 星币`); SFX.play(up ? 'levelup' : 'coin');
      await sleep(750); break;
    }
    case 'pet': await resolvePet(p); break;
  }
  if (G) { renderHUD(); updateTile(p.pos); renderTokens(); }
}

async function resolveProp(p, idx) {
  const t = BOARD[idx], owner = G.owner[idx], lv = G.level[idx];
  /* ---- 无主：限时抢购 ---- */
  if (owner === -1) {
    const price = buyCost(idx);
    if (p.coins < price) {
      toast(`💸 想抢【${t.name}】，但星币不足（5 折价 ${price}）…`, '', 2000);
      pushLog(`<b>${esc(p.name)}</b> 星币不足，错过了【${t.name}】`); await sleep(800); return;
    }
    const res = await askQuestion(p, {
      title: `限时抢购 · ${t.name}`, rc: ['#10b981', '#047857'],
      sub: `答对即可用 <b>5 折价 ${price} 星币</b> 拿下地标 · 5 秒内答对再免费升到 <b>Lv.2</b>！`,
      foot: '⚡ 极速暴击：5 秒内答对 → 免费升 Lv.2 ｜ 答错则错失本次抢购',
      settle: (r) => {
        if (!r.correct) return `<span class="rew bad">错失【${t.name}】的抢购机会</span>`;
        const pay = Math.min(p.coins, price); p.coins -= pay;
        G.owner[idx] = p.id; G.level[idx] = r.fast ? 2 : 1; p.stats.bought++;
        updateTile(idx);
        const chips = [`<span class="rew">🏠 拿下【${t.name}】 −${fmt(pay)} 星币</span>`];
        if (r.fast) chips.push('<span class="rew great">⚡ 极速暴击：免费升到 Lv.2</span>');
        chips.push(`<span class="rew note">当前租金 Lv.${G.level[idx]}：${fmt(calcRent(idx))} 星币</span>`);
        return chips.join('');
      },
    });
    if (res.correct) {
      SFX.play('buy');
      pushLog(`<b>${esc(p.name)}</b> 答对并抢下【${t.name}】Lv.${G.level[idx]}`, 'good');
      await banner(`🏠 拿下 <span style="color:#ffe08a">${t.name}</span>${res.fast ? ' · ⚡ Lv.2' : ''}`, 'green', 1300);
    } else {
      pushLog(`<b>${esc(p.name)}</b> 抢购【${t.name}】失败`);
      await sleep(400);
    }
    return;
  }
  /* ---- 自己的地：升级 ---- */
  if (owner === p.id) {
    if (lv >= 3) { toast(`🏰 【${t.name}】已经是 Lv.3 满级地标啦！`, '', 1800); await sleep(700); return; }
    const cost = upgradeCost(p, idx);
    if (p.coins < cost) { toast(`💸 升级【${t.name}】需要 ${cost} 星币，星币不足…`, '', 1900); await sleep(800); return; }
    let yes;
    if (p.isAI) { yes = (p.coins - cost) > 240 || Math.random() < 0.45; await sleep(550); }
    else {
      yes = await chooseAction({
        ico: '🏗️', color: '#34d399', title: `升级【${t.name}】`,
        sub: `当前 Lv.${lv} → Lv.${lv + 1}，租金会从 <b>${fmt(calcRent(idx))}</b> 涨到 <b>${fmt(rentAt(idx, lv + 1))}</b> 星币。升级同样要答对一道题。`,
        actions: [
          { ico: '🔨', t: `升级到 Lv.${lv + 1}（−${cost} 星币）`, s: '答对即升级；答错不扣星币，但本次升级失败', primary: true, v: 1 },
          { ico: '✋', t: '暂不升级', s: '留着星币，等更好的机会', v: 0 },
        ],
      });
    }
    if (!yes) return;
    const res = await askQuestion(p, {
      title: `升级地标 · ${t.name}`, rc: ['#14b8a6', '#0f766e'],
      sub: `答对即可把【${t.name}】升到 <b>Lv.${lv + 1}</b>（−${cost} 星币），租金 ${fmt(calcRent(idx))} → <b>${fmt(rentAt(idx, lv + 1))}</b>`,
      foot: '答对即升级；答错不扣星币，但升级失败',
      settle: (r) => {
        if (!r.correct) return '<span class="rew bad">升级失败，星币未扣除</span>';
        const c = Math.min(p.coins, cost); p.coins -= c; G.level[idx] = lv + 1; p.stats.upgraded++;
        updateTile(idx);
        return `<span class="rew">🏗️ 升级到 Lv.${G.level[idx]}（−${fmt(c)} 星币）</span><span class="rew note">新租金：${fmt(calcRent(idx))} 星币</span>`;
      },
    });
    if (res.correct) {
      SFX.play('buy');
      pushLog(`<b>${esc(p.name)}</b> 把【${t.name}】升到 Lv.${G.level[idx]}`, 'good');
      await banner(`🏗️ <span style="color:#86efac">${t.name}</span> 升级到 Lv.${G.level[idx]}`, 'green', 1200);
    }
    return;
  }
  /* ---- 对手的地：过路费 / 答题免租 ---- */
  const ownerP = G.players[owner]; const rent = calcRent(idx);
  if ((p.items.shield || 0) > 0) {
    p.items.shield--;
    toast(`🛡️【免租令牌】生效，免交【${t.name}】过路费 ${fmt(rent)} 星币！`, 'gold', 2200);
    pushLog(`<b>${esc(p.name)}</b> 用免租令牌免交了 ${fmt(rent)} 星币`, 'good'); SFX.play('card');
    renderHUD(); await sleep(900); return;
  }
  let attempt = false;
  if (p.isAI) {
    const acc = AI_ACC[G.cfg.diff];
    attempt = (acc >= 0.7 ? rent >= 40 : rent > p.coins * 0.45) && Math.random() < 0.82;
    await sleep(450);
  } else {
    const mono = ownsGroup(owner, t.g) ? ' · 同色垄断 +50%' : '';
    const sub = `这里是 <b>${esc(ownerP.name)}</b> 的地盘（Lv.${lv}${mono}），需要支付 <b>${fmt(rent)}</b> 星币。要赌一把「答题免租」吗？`;
    const v = await chooseAction({
      ico: '💰', color: '#fb7185', title: `过路费 · 【${t.name}】`, sub,
      actions: [
        { ico: '🪙', t: `直接支付 ${fmt(rent)} 星币`, s: '稳妥离开，不消耗答题机会', v: 0 },
        { ico: '⚡', t: `答题免租：答对只付 ${fmt(Math.round(rent * 0.3))} 星币`, s: `答错要付双倍 ${fmt(rent * 2)} 星币！答对还能算一次答题成绩`, primary: true, v: 1 },
      ],
    });
    attempt = v === 1;
  }
  let paid = 0, mode = 'pay';
  if (attempt) {
    const res = await askQuestion(p, {
      title: `答题免租 · ${t.name}`, rc: ['#f43f5e', '#9f1239'],
      sub: `答对只付 <b>30%</b>（${fmt(Math.round(rent * 0.3))}）· 答错付 <b>双倍</b>（${fmt(rent * 2)}）${p.charId === 'xiaobei' ? ' · 小北折扣 −15% 照常生效' : ''}`,
      foot: '一次风险抉择：答对省下 70%，答错要多付一倍！',
      settle: (r) => {
        const amt = r.correct ? Math.round(rent * 0.3) : rent * 2;
        paid = payTo(p, ownerP, amt);
        mode = r.correct ? 'half' : 'double';
        let html = `<span class="rew ${r.correct ? '' : 'bad'}">${r.correct ? '✅ 减免成功' : '❌ 双倍惩罚'}：支付 ${fmt(paid)} 星币给 ${esc(ownerP.name)}</span>`;
        if (p.bankrupt) html += '<span class="rew bad">💥 星币不足，出局</span>';
        return html;
      },
    });
    if (res.correct) SFX.play('coin'); else SFX.play('warn');
    pushLog(`<b>${esc(p.name)}</b> 答题免租${res.correct ? '成功' : '失败'}，支付 <b>${fmt(paid)}</b> 星币`, res.correct ? 'good' : 'bad');
  } else {
    paid = payTo(p, ownerP, rent);
    mode = 'pay';
    if (!p.isAI) toast(`💸 支付过路费 ${fmt(paid)} 星币给 ${esc(ownerP.name)}`, 'bad', 2000);
    SFX.play('warn');
    pushLog(`<b>${esc(p.name)}</b> 支付 <b>${fmt(paid)}</b> 星币过路费给 ${esc(ownerP.name)}`, 'bad');
  }
  renderHUD(); updateTile(idx);
  if (p.bankrupt) {
    pushLog(`💥 <b>${esc(p.name)}</b> 资不抵债，退出冒险！`, 'bad');
    SFX.play('fail');
    await banner(`💥 <span style="color:#ffb4b4">${esc(p.name)}</span> 资不抵债，退出冒险！`, 'red', 1700);
    renderHUD(); renderTokens();
  } else { await sleep(520); }
}

async function resolveChance(p) {
  const card = nextChance();
  pushLog(`<b>${esc(p.name)}</b> 抽到命运卡「${card.title}」`);
  SFX.play('card');
  if (p.isAI) { await banner(`🌀 ${esc(p.name)} · ${card.icon} ${card.title}`, 'blue', 1100); }
  else { await showChanceCard(card); }
  await applyChance(card, p);
}
async function applyChance(card, p) {
  switch (card.id) {
    case 'redpack': { const g = gain(p, 200); toast(`🧧 星币红包：+${fmt(g)} 星币！`, 'gold'); SFX.play('coin'); await sleep(750); break; }
    case 'tax': { const paid = lose(p, 120); toast(`🧾 支付税单：−${fmt(paid)} 星币`, 'bad'); SFX.play('warn'); await sleep(750); break; }
    case 'bag': { const g = gain(p, 150); toast(`💎 路边星币袋：+${fmt(g)} 星币！`, 'gold'); SFX.play('coin'); await sleep(750); break; }
    case 'tailwind': toast('🌬️ 风神助力，前进 3 格！', 'good'); await sleep(500); await movePlayer(p, 3, { passStart: false }); await resolveTile(p); break;
    case 'lost': toast('🌫️ 迷雾迷路，后退 2 格…', 'bad'); await sleep(600); await movePlayer(p, -2); await resolveTile(p); break;
    case 'home': { p.pos = 0; renderTokens(); const g = gain(p, 500); toast(`🏠 顺风车直达码头，领取 ${fmt(g)} 星币！`, 'gold'); SFX.play('coin'); await sleep(850); break; }
    case 'shield': case 'toll': grantItem(p, 'shield'); await sleep(650); break;
    case 'lucky': grantItem(p, 'lucky'); await sleep(650); break;
    case 'dice': grantItem(p, 'doubleDice'); await sleep(650); break;
    case 'gift': { grantItem(p, pickOne(ITEM_IDS.filter(x => x !== 'coinBag'))); await sleep(700); break; }
    case 'dragon': { const up = addPetExp(p, 3); toast(`🐉 龙之馈赠：龙粮 +3${up ? ` · 进化为「${PET_LEVELS[up].name}」！` : ''}`, 'good', 2300); SFX.play(up ? 'levelup' : 'coin'); await sleep(800); break; }
    case 'dividend': {
      let total = 0;
      G.players.forEach(o => { if (o.id !== p.id && !o.bankrupt) total += payTo(o, p, 80); });
      toast(`🎊 全岛分红：${esc(p.name)} 收到 ${fmt(total)} 星币！`, 'gold'); SFX.play('coin'); renderHUD(); await sleep(850); break;
    }
    case 'sprint': {
      await askQuestion(p, {
        title: '答题冲刺 · 加试', rc: ['#f59e0b', '#b45309'],
        sub: '答对立即奖励 <b>250 星币</b>（同样享受极速暴击与幸运星！）',
        foot: '风车加试：答对 250 星币，答错不扣分',
        settle: (r) => {
          if (!r.correct) return '<span class="rew bad">加试失败，没有奖励</span>';
          let b = 250; const chips = [];
          if (r.fast) { b = Math.round(b * 1.5); chips.push('<span class="rew great">⚡ 极速暴击 ×1.5</span>'); }
          if (p.items.lucky > 0) { p.items.lucky--; b *= 2; chips.push('<span class="rew great">🌟 幸运星 ×2</span>'); }
          const g = gain(p, b, { kind: 'quiz' });
          return `<span class="rew">💰 +${fmt(g)} 星币</span>` + chips.join('');
        },
      });
      break;
    }
  }
  renderHUD();
}

async function resolveShop(p) {
  const res = await askQuestion(p, {
    title: '道具工坊 · 抢道具', rc: ['#8b5cf6', '#5b21b6'],
    sub: '答对即可从 <b>3 件道具</b>中任选 1 件 · 5 秒内答对再加赠 60 星币！',
    foot: '答对才能带走道具；答错只能空手离开',
    settle: (r) => {
      if (!r.correct) return '<span class="rew bad">没答对，空手而归</span>';
      const chips = [];
      if (r.fast) { const g = gain(p, 60); chips.push(`<span class="rew great">⚡ 极速加赠 +${fmt(g)} 星币</span>`); }
      chips.push('<span class="rew">🧰 获得一次「道具三选一」</span>');
      return chips.join('');
    },
  });
  if (!res.correct) { pushLog(`<b>${esc(p.name)}</b> 在道具工坊抢道具失败`); await sleep(300); return; }
  const pool = shuffle(ITEM_IDS.filter(x => x !== 'coinBag')).slice(0, 3);
  let chosen;
  if (p.isAI) { chosen = pickOne(pool); await sleep(650); }
  else chosen = await chooseItem(pool);
  grantItem(p, chosen);
  pushLog(`<b>${esc(p.name)}</b> 答对并获得了【${ITEMS[chosen].name}】`, 'good');
  await sleep(700);
}

async function resolveQuizTile(p) {
  const res = await askQuestion(p, {
    title: '试炼神殿 · 知识试炼', rc: ['#f97316', '#c2410c'],
    sub: '答对奖励 <b>150 星币</b> + <b>2 龙粮</b> · 5 秒内答对奖励 ×1.5、龙粮再 +1',
    settle: (r) => settleQuizRewards(p, r, { base: 150, pet: 2 }),
  });
  if (res.correct) {
    pushLog(`<b>${esc(p.name)}</b> 通过试炼神殿，答对了！`, 'good');
    if (res.fast) await banner('⚡ 极速暴击 <span style="color:#ffe08a">×1.5</span>', 'gold', 1100);
    else await sleep(350);
  } else { pushLog(`<b>${esc(p.name)}</b> 在试炼神殿答错了`); await sleep(350); }
}

async function resolvePet(p) {
  const res = await askQuestion(p, {
    title: '奶龙山谷 · 喂养试炼', rc: ['#06b6d4', '#0e7490'],
    sub: '答对：<b>龙粮 +3</b> 并额外获得 <b>60 星币</b> ｜ 答错也能得到龙粮 +1',
    foot: '龙粮越多，小奶龙进化越高，所有金币奖励的加成就越高！',
    settle: (r) => {
      if (r.correct) {
        const pe = 3 + (r.fast ? 1 : 0);
        const up = addPetExp(p, pe); const g = gain(p, 60);
        const chips = [`<span class="rew">💰 +${fmt(g)} 星币</span>`, `<span class="rew pet">🐉 龙粮 +${pe}</span>`];
        if (up) { chips.push(`<span class="rew pet">✨ 进化为「${PET_LEVELS[up].name}」</span>`); SFX.play('levelup'); }
        return chips.join('');
      }
      const up = addPetExp(p, 1);
      return `<span class="rew pet">🐉 龙粮 +1${up ? ` · 进化为「${PET_LEVELS[up].name}」` : ''}</span><span class="rew note">答对可得 3 份龙粮 + 60 星币哦</span>`;
    },
  });
  if (res.correct) pushLog(`<b>${esc(p.name)}</b> 在奶龙山谷喂食成功`, 'good');
  else pushLog(`<b>${esc(p.name)}</b> 喂食没成功，小奶龙只吃了一点`);
  await sleep(650);
}

/* ============================================================
 *  回合流程
 * ============================================================ */
async function startGame() {
  closeAllModals(); clearBanner();
  const old = $('#fx-canvas'); if (old) { /* keep canvas */ }
  G = createGame();
  SAVE.lastCfg = activeCfg(); saveNow();
  buildBoard();
  buildTokens();
  updateAllTiles();
  $('#log-list').innerHTML = '';
  $('#hud-turn').classList.remove('ai');
  showScreen('scr-game');
  hideTileTip();
  renderHUD(); renderTokens(); updateRollBtn();
  pushLog(`🎮 对局开始：${G.players.map(p => esc(p.name)).join(' / ')} · 题库「${esc(G.bank.title)}」共 ${G.bank.questions.length} 题`);
  await sleep(550);
  beginTurn();
}
async function beginTurn() {
  if (!G || G.over) return;
  const p = curP();
  if (p.bankrupt) { await finishTurn(); return; }
  G.phase = 'idle';
  renderHUD(); renderTokens(); updateRollBtn();
  $('#hud-turn').innerHTML = `轮到 <b>${esc(p.name)}</b> ${p.isAI ? '思考中…' : '掷骰'}`;
  $('#hud-turn').classList.toggle('ai', p.isAI);
  if (p.isAI) {
    await sleep(950);
    if (!G || G.over || G.phase !== 'idle') return;
    await doRoll();
  }
}
async function doRoll() {
  if (!G || G.over || G.phase !== 'idle') return;
  const p = curP();
  G.phase = 'rolling'; updateRollBtn(); hideTileTip();
  const base = 1 + rnd(6);
  let d = base, doubled = false;
  if ((p.items.doubleDice || 0) > 0) { p.items.doubleDice--; doubled = true; d = base * 2; }
  SFX.play('roll');
  await rollDiceAnim(base);
  if (doubled) { toast(`🎲 双倍骰子生效：${base} 点 × 2 → 前进 <b>${d}</b> 格！`, 'gold', 2200); }
  toast(`🎲 <b>${esc(p.name)}</b> 掷出了 ${base} 点${doubled ? '（双倍 → ' + d + ' 格）' : ''}`, '', 1600);
  pushLog(`<b>${esc(p.name)}</b> 掷出 ${base} 点${doubled ? '（双倍 → ' + d + ' 格）' : ''}`);
  renderHUD();
  await sleep(280);
  G.phase = 'moving';
  await movePlayer(p, d);
  if (!G || G.over) return;
  G.phase = 'resolve';
  await resolveTile(p);
  if (!G || G.over) return;
  await finishTurn();
}
async function movePlayer(p, steps, opts = {}) {
  const dir = Math.sign(steps), n = Math.abs(steps);
  const el = tokenOf(p.id); if (el) el.classList.add('moving');
  for (let s = 0; s < n; s++) {
    p.pos = (p.pos + dir + BOARD_N) % BOARD_N;
    if (dir > 0 && p.pos === 0 && opts.passStart !== false) {
      const g = gain(p, PASS_START);
      toast(`🎁 经过浮岛码头：+${fmt(g)} 星币`, 'gold', 1500);
      pushLog(`<b>${esc(p.name)}</b> 经过起点，领取 ${fmt(g)} 星币`); SFX.play('coin');
      renderHUD();
    }
    renderTokens(); hopToken(p); SFX.play('step');
    await sleep(n > 7 ? (s < 2 ? 175 : 95) : 190);
  }
  if (el) el.classList.remove('moving');
}
async function finishTurn() {
  if (!G || G.over) return;
  G.turns++;
  const alive = activePlayers();
  if (alive.length <= 1) { await endGame(); return; }
  if (G.turns >= G.cfg.rounds * G.players.length) { await endGame(); return; }
  let guard = 0;
  do { G.cur = (G.cur + 1) % G.players.length; guard++; } while (G.players[G.cur].bankrupt && guard < 16);
  await beginTurn();
}

/* ============================================================
 *  结算页
 * ============================================================ */
function badgesFor(p) {
  const arr = []; const st = p.stats; const acc = st.asked ? Math.round(st.correct / st.asked * 100) : 0;
  if (RANKED && p.id === RANKED[0].id) arr.push({ t: '🏆 浮岛首富', cls: '' });
  if (st.asked >= 4 && acc === 100) arr.push({ t: '💯 满分学神', cls: 'blue' });
  if (st.fast >= 3) arr.push({ t: '⚡ 极速答题王', cls: '' });
  if (st.maxStreak >= 4) arr.push({ t: '🔥 连击大师', cls: '' });
  const maxOwned = Math.max(...G.players.map(ownedCount)), maxPet = Math.max(...G.players.map(petLevel));
  if (ownedCount(p) > 0 && ownedCount(p) === maxOwned) arr.push({ t: '🏠 地产大亨', cls: 'blue' });
  if (petLevel(p) >= 2 && petLevel(p) === maxPet) arr.push({ t: '🐉 驯龙高手', cls: 'green' });
  if (st.asked >= 5 && acc >= 80 && acc < 100) arr.push({ t: '📚 知识达人', cls: 'purple' });
  if (p.bankrupt) arr.push({ t: '💪 永不言弃', cls: 'purple' });
  return arr.slice(0, 4);
}
function pqHtml(a, idx) {
  const q = a.q; const resCls = a.correct ? 'ok' : (a.timedOut ? 'miss' : 'no');
  const resLabel = a.correct ? '✓ 正确' : (a.timedOut ? '⏰ 未作答' : '✗ 错误');
  let opts = '';
  if (q.t === 'fill') {
    opts = `<div class="pq-opts" style="grid-template-columns:1fr"><div class="pq-opt ${a.correct ? 'right' : 'pick'}"><b>你的答案：</b>${a.choice == null ? '（未作答）' : esc(a.choice)}${a.correct ? ' ✓' : ' ✗'}</div><div class="pq-opt ${a.correct ? '' : 'right'}"><b>参考答案：</b>${esc((q.a || []).join(' / '))}</div></div>`;
  } else {
    opts = `<div class="pq-opts">${q.o.map((o, j) => {
      const isRight = j === q.a, isPick = j === a.choice && !a.correct;
      return `<div class="pq-opt ${isRight ? 'right' : ''} ${isPick ? 'pick' : ''}"><b>${LETTERS[j]}.</b>${esc(o)}${isRight ? '<span class="mk">✓</span>' : ''}${isPick ? '<span class="mk">✗</span>' : ''}</div>`;
    }).join('')}</div>`;
  }
  const wrongLine = !a.correct
    ? (q.t === 'fill' ? '' : `<div class="pq-wrongline">你的作答：<s>${a.choice == null ? '（未作答）' : LETTERS[a.choice] + '. ' + esc(q.o[a.choice])}</s>　→　正确答案：<b>${LETTERS[q.a]}. ${esc(q.o[q.a])}</b></div>`)
    : '';
  return `<div class="pq ${a.correct ? '' : 'is-wrong'}" data-wrong="${a.correct ? 0 : 1}">
    <div class="pq-head"><span class="pq-no">第 ${idx + 1} 题</span><span class="pq-tag">${esc(q.k || '知识题')}</span><span class="pq-res ${resCls}">${resLabel}</span>
      <span class="pq-who">${esc(a.pname)}${a.fast ? ' ⚡ 极速' : ''} · ${a.timedOut ? '超时' : (a.elapsed || 0).toFixed(1) + 's'}</span></div>
    <div class="pq-title">${esc(q.q)}</div>${opts}${wrongLine}
    ${q.ex ? `<div class="pq-ex"><b>【解析】</b>${esc(q.ex)}</div>` : ''}
  </div>`;
}
function buildCurveSvg(hist) {
  const W = 500, H = 128, pl = 32, pr = 16, pt = 16, pb = 22;
  const n = hist.length;
  const base = `<line x1="${pl}" y1="${H - pb}" x2="${W - pr}" y2="${H - pb}" stroke="rgba(255,255,255,.14)" stroke-width="1"/>
    <line x1="${pl}" y1="${pt + (H - pt - pb) / 2}" x2="${W - pr}" y2="${pt + (H - pt - pb) / 2}" stroke="rgba(255,255,255,.08)" stroke-dasharray="3 5" stroke-width="1"/>
    <text x="${pl - 8}" y="${pt + 4}" font-size="10" fill="#8394c2" text-anchor="end">100</text>
    <text x="${pl - 8}" y="${H - pb + 3}" font-size="10" fill="#8394c2" text-anchor="end">0</text>`;
  if (!n) return `<svg viewBox="0 0 ${W} ${H}">${base}</svg>`;
  const xs = i => n === 1 ? (pl + (W - pl - pr) / 2) : pl + i * (W - pl - pr) / (n - 1);
  const ys = v => pt + (100 - clamp(v, 0, 100)) * (H - pt - pb) / 100;
  if (n === 1) {
    const x = xs(0), y = ys(hist[0].acc);
    return `<svg viewBox="0 0 ${W} ${H}">${base}<line x1="${pl}" y1="${y}" x2="${W - pr}" y2="${y}" stroke="rgba(255,209,102,.35)" stroke-dasharray="4 5" stroke-width="1"/>
      <circle cx="${x}" cy="${y}" r="6" fill="#ffd166" stroke="#1a2550" stroke-width="2.5"/><text x="${x}" y="${y - 12}" font-size="13" font-weight="800" fill="#ffe08a" text-anchor="middle">${hist[0].acc}分</text>
      <text x="${x}" y="${H - 6}" font-size="11" fill="#9fb0db" text-anchor="middle">第 1 局</text></svg>`;
  }
  const pts = hist.map((h, i) => ({ x: xs(i), y: ys(h.acc), v: h.acc }));
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < n; i++) {
    const p0 = pts[i - 1], p1 = pts[i], mx = (p0.x + p1.x) / 2;
    d += ` C ${mx.toFixed(1)} ${p0.y.toFixed(1)}, ${mx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  const area = `${d} L ${pts[n - 1].x.toFixed(1)} ${H - pb} L ${pts[0].x.toFixed(1)} ${H - pb} Z`;
  const dots = pts.map((p, i) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${i === n - 1 ? 5.6 : 4}" fill="#ffd166" stroke="#1a2550" stroke-width="2"/>
    <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" font-size="11.5" font-weight="800" fill="${i === n - 1 ? '#fff3cf' : '#d9c58f'}" text-anchor="middle">${p.v}</text>
    <text x="${p.x.toFixed(1)}" y="${H - 6}" font-size="10.5" fill="#8294c2" text-anchor="middle">第${i + 1}局</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}"><defs><linearGradient id="curveFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffd166" stop-opacity=".38"/><stop offset="100%" stop-color="#ffd166" stop-opacity="0"/></linearGradient></defs>
    ${base}<path d="${area}" fill="url(#curveFill)"/><path d="${d}" fill="none" stroke="#ffd166" stroke-width="2.6" stroke-linecap="round"/>${dots}</svg>`;
}

async function endGame() {
  if (!G || G.over) return;
  G.over = true; G.phase = 'end'; updateRollBtn(); hideTileTip();
  closeAllModals(); clearBanner();
  const ranked = G.players.slice().sort((a, b) => (a.bankrupt ? 1 : 0) - (b.bankrupt ? 1 : 0) || totalAssets(b) - totalAssets(a) || b.stats.correct - a.stats.correct);
  RANKED = ranked;
  const participants = G.players.some(p => !p.isAI) ? G.players.filter(p => !p.isAI) : G.players;
  const totalQ = participants.reduce((s, p) => s + p.stats.asked, 0);
  const totalC = participants.reduce((s, p) => s + p.stats.correct, 0);
  const acc = totalQ ? Math.round(totalC / totalQ * 100) : 0;
  const rec = { date: Date.now(), subject: G.bank.subject || '综合', bank: G.bank.title, acc, q: totalQ, correct: totalC, players: G.players.length, rounds: G.cfg.rounds, winner: ranked[0].name };
  SAVE.history.push(rec); if (SAVE.history.length > 80) SAVE.history.shift(); saveNow();
  SFX.play('win');
  renderSettlement(ranked, rec);
  setTimeout(() => FX.burst(800, 260, 130, 1.1), 320);
  setTimeout(() => FX.burst(300, 300, 60, 0.9), 620);
  setTimeout(() => FX.burst(1300, 300, 60, 0.9), 820);
}

function renderSettlement(ranked, rec) {
  const winner = ranked[0];
  const allWrong = G.asked.filter(a => !a.correct).length;
  const asked = G.asked;
  const listHtml = asked.length ? asked.map((a, i) => pqHtml(a, i)).join('') : `<div style="padding:28px 0;text-align:center;color:#8a7a5c;font-size:16px">本局还没有作答记录～</div>`;
  const stampHtml = asked.length
    ? (rec.acc === 100 ? `<div class="stamp perfect"><b>满分</b><span>PERFECT</span></div>` : `<div class="stamp"><b>${rec.acc}</b><span>得分 · SCORE</span></div>`)
    : '';
  const dateStr = new Date().toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  const secs = Math.max(1, Math.round((Date.now() - G.startedAt) / 1000));
  const dur = `${Math.floor(secs / 60)} 分 ${secs % 60} 秒`;
  const hist = SAVE.history.filter(h => h.subject === rec.subject).slice(-8);
  const delta = hist.length >= 2 ? hist[hist.length - 1].acc - hist[hist.length - 2].acc : null;

  const rankHtml = ranked.map((p, i) => {
    const st = p.stats; const pAcc = st.asked ? Math.round(st.correct / st.asked * 100) : 0;
    return `<div class="rank-item ${i === 0 ? 'first' : ''}" style="--c:${p.color}">
      <div class="rk-no">${i === 0 ? '👑' : i + 1}</div>
      <div class="rk-ava" style="--c:${p.color}; background-image:url(${p.char.img})"></div>
      <div class="rk-info"><div class="rk-name">${esc(p.name)} <small>${p.char.title}${p.isAI ? ' · AI' : ''}${p.bankrupt ? ' · 已出局' : ''}</small></div>
        <div class="rk-stats">答对 <b>${st.correct}</b>/${st.asked}${st.asked ? `（${pAcc}%）` : ''} · 最高连对 ${st.maxStreak} · 地标 ${ownedCount(p)} · ${PET_LEVELS[petLevel(p)].emoji}${PET_LEVELS[petLevel(p)].name}</div></div>
      <div class="rk-assets"><b>${fmt(totalAssets(p))}</b><span>总资产</span></div>
    </div>`;
  }).join('');

  const veil = document.createElement('div');
  veil.className = 'settle-veil';
  veil.innerHTML = `
    <div class="st-left">
      <div class="paper-head">
        <div class="paper-eyebrow">FINAL REPORT · 本局学习报告</div>
        <div class="paper-title">知识模拟卷 · ${esc(G.bank.title)}</div>
        <div class="paper-meta"><span>日期 <b>${dateStr}</b></span><span>作答 <b>${asked.length}</b> 题</span><span>正确 <b>${rec.correct}</b> 题</span><span>正确率 <b>${rec.acc}%</b></span><span>用时 <b>${dur}</b></span></div>
        ${stampHtml}
      </div>
      <div class="paper-tools">
        <button class="filter-chip active" data-filter="all">全部题目 ${asked.length}</button>
        <button class="filter-chip" data-filter="wrong">只看错题 ${allWrong}</button>
        <span class="pt-info">✍️ 错题已用红笔标出，附答案解析，自动收入错题本</span>
      </div>
      <div class="paper-list" id="paper-list">${listHtml}</div>
    </div>
    <div class="st-right">
      <div class="champ-card">
        <div class="champ-crown">👑</div>
        <div class="champ-ava" style="background-image:url(${winner.char.img})"></div>
        <div class="champ-info">
          <div class="champ-eyebrow">本局冠军 · CHAMPION</div>
          <div class="champ-name">${esc(winner.name)}<small>${winner.char.title}</small></div>
          <div class="champ-assets">总资产 <b>${fmt(totalAssets(winner))}</b> 星币 · 答对 <b>${winner.stats.correct}</b> 题${winner.stats.asked ? ` · 正确率 <b>${Math.round(winner.stats.correct / winner.stats.asked * 100)}%</b>` : ''}</div>
          <div class="champ-badges">${badgesFor(winner).map(b => `<span class="badge ${b.cls}">${b.t}</span>`).join('')}</div>
        </div>
      </div>
      <div class="rank-list">${rankHtml}</div>
      <div class="curve-card">
        <div class="curve-title">📈 历史进步曲线 <small>${esc(rec.subject)} · 最近 ${hist.length} 局正确率${delta == null ? '' : (delta > 0 ? ` · 较上局 <b style="color:#7ef2a8">+${delta}</b> 分` : delta < 0 ? ` · 较上局 <b style="color:#ff9b9b">${delta}</b> 分` : ' · 与上局持平')}</small></div>
        <div class="curve-box" id="curve-box">${buildCurveSvg(hist)}</div>
      </div>
      <div class="settle-actions">
        <button class="btn btn-primary" id="st-again">🔁 再战一局</button>
        <button class="btn btn-gold" id="st-print">🖨 打印试卷</button>
        <button class="btn btn-ghost" id="st-wrong">📕 错题本</button>
        <button class="btn btn-ghost" id="st-home">🏠 返回大厅</button>
      </div>
    </div>`;
  modalRoot.appendChild(veil);
  SETTLE_ENTRY = { veil, el: veil, closed: false, dismissible: false };
  MODAL_STACK.push(SETTLE_ENTRY);
  // 事件
  veil.querySelectorAll('.filter-chip').forEach(chip => chip.addEventListener('click', () => {
    SFX.play('click');
    veil.querySelectorAll('.filter-chip').forEach(c => c.classList.toggle('active', c === chip));
    $('#paper-list').classList.toggle('only-wrong', chip.dataset.filter === 'wrong');
  }));
  const $v = s => veil.querySelector(s);
  $v('#st-again').onclick = () => { SFX.play('click'); closeAllModals(); startGame(); };
  $v('#st-home').onclick = () => { SFX.play('click'); closeAllModals(); G = null; showScreen('scr-home'); updateHomeInfo(); };
  $v('#st-print').onclick = () => { SFX.play('click'); printExam(); };
  $v('#st-wrong').onclick = () => { SFX.play('click'); openWrongBook(); };
}

function printExam() {
  if (!G) return;
  const date = new Date().toLocaleString('zh-CN', { hour12: false });
  const rows = G.asked.map((a, i) => {
    const q = a.q;
    const res = a.correct ? '✓ 正确' : (a.timedOut ? '⏰ 未作答（超时）' : '✗ 错误');
    let opts = '';
    if (q.t === 'fill') opts = `<div class="pr-o">你的答案：<span class="${a.correct ? 'ok' : 'no'}">${esc(a.choice ?? '（未作答）')}</span>　参考答案：<span class="ok">${esc((q.a || []).join(' / '))}</span></div>`;
    else opts = `<div class="pr-o">${q.o.map((o, j) => `<span class="${j === q.a ? 'ok' : ''} ${j === a.choice && !a.correct ? 'no' : ''}" style="margin-right:14px">${LETTERS[j]}. ${esc(o)}${j === q.a ? ' ✓' : ''}${j === a.choice && !a.correct ? ' ✗' : ''}</span>`).join('')}</div>`;
    return `<div class="pr-q"><div class="pr-t">${i + 1}. ${esc(q.q)} <span style="font-weight:400;font-size:11px">（${esc(q.k || '')}）</span></div>${opts}<div class="pr-r ${a.correct ? 'ok' : 'no'}">作答：${esc(a.pname)} · ${res}</div>${q.ex ? `<div class="pr-ex">【解析】${esc(q.ex)}</div>` : ''}</div>`;
  }).join('');
  $('#print-area').innerHTML = `<div class="pr-head"><h1>${esc(G.bank.title)} · 知识模拟卷（已批改）</h1><div class="pr-meta"><span>日期：${date}</span><span>共 ${G.asked.length} 题</span><span>作答：${G.players.filter(p => !p.isAI).map(p => esc(p.name)).join('、') || '—'}</span></div></div>${rows || '<div>本局没有作答记录</div>'}<div class="pr-foot">浮岛大富翁 · 学习游戏 自动生成</div>`;
  setTimeout(() => { try { window.print(); } catch (e) { /* ignore */ } }, 60);
}

/* ============================================================
 *  规则 / 菜单 / 错题本 / 题库管理 / 上传
 * ============================================================ */
function openRules() {
  SFX.play('click');
  const items = [
    ['🎯 目标', '每位玩家轮流掷骰子绕浮岛前进，<b>回合结束时总资产（星币 + 地标估值）最高</b>的玩家获胜。'],
    ['🎲 掷骰子', '轮到你就掷一次骰子（1–6 点），棋子逐格前进。<b>经过起点 +300</b> 星币，恰好停在起点再 <b>+500</b>。'],
    ['🏠 抢地标', '停在无主地标上触发「限时抢购」：答对即可以 <b>5 折价</b>拿下；<b>5 秒内答对</b>触发极速暴击，直接升到 <b>Lv.2</b>。答错则错失机会。'],
    ['🏗️ 升级地标', '停在自己的地标上可花钱升级（Lv.1 → Lv.2 → Lv.3），同样要答对一题。答错不扣星币。同一色系的 4 块地标全部集齐，<b>全系租金 +50%</b>。'],
    ['💰 过路费', '停在别人的地标上要付过路费：Lv.1 为地价 20%，Lv.2 为 50%，Lv.3 为 100%。你可以选择「答题免租」：<b>答对只付 30%，答错付双倍</b>。持有免租令牌则自动免除。'],
    ['🏛️ 试炼神殿', '纯知识试炼：答对 <b>+150 星币 +2 龙粮</b>；5 秒内答对奖励 ×1.5、龙粮再 +1。答错不扣钱，但会记入错题本。'],
    ['🧰 道具工坊', '先答对一题，再从 3 件道具中任选 1 件；极速答对额外 +60 星币。道具会在合适的时机自动生效。'],
    ['🌀 幸运风车', '抽一张命运卡：可能是红包、分红、顺风车，也可能是税单、迷雾或一场加试。'],
    ['💧 星露泉 · 🐉 奶龙山谷', '星露泉：+80 星币、龙粮 +1。奶龙山谷：答对龙粮 +3 并得 60 星币，答错也有龙粮 +1。'],
    ['🐉 小奶龙成长', '每 3 / 8 / 15 / 25 份龙粮进化一次：龙蛋 → 小奶龙 → 少年龙 → 星辉龙 → 传说龙，金币奖励加成从 +6% 一路涨到 +25%。'],
    ['💥 破产与结算', '付不起费用且无地标可抵时出局，其地标重新变为无主。对局结束后会弹出<b>完整模拟卷</b>：错题红笔标注 + 解析，并记录历史正确率曲线。'],
    ['📤 自定义题库', '准备页点击「上传自定义题库」，粘贴文本或上传 Word / Excel / TXT / CSV / JSON 即可，格式见上传窗口内的说明。'],
  ];
  const html = `<div class="modal dark-modal rules-modal">
    <div class="dm-title">❓ 玩法规则 <span>· 3 分钟上手</span></div>
    <div class="rm-body">${items.map(([h, t]) => `<div class="rule-item"><h4>${h}</h4><p>${t}</p></div>`).join('')}
      <div class="rule-item rule-wide"><h4>⌨️ 快捷键</h4><p><b>空格</b>：掷骰子　·　<b>A/B/C/D 或 1/2/3/4</b>：选择答案　·　<b>回车</b>：继续 / 提交填空　·　<b>Esc</b>：关闭弹窗</p></div>
    </div>
    <div style="display:flex; justify-content:flex-end; margin-top:14px"><button class="btn btn-gold btn-md" data-close>知道啦</button></div>
  </div>`;
  openModal(html);
}
function openMenu() {
  SFX.play('click');
  const html = `<div class="modal dark-modal choice-modal" style="width:520px;--cc:#ffd166">
    <div class="cm-head"><div class="cm-ico">☰</div><div><div class="cm-title">游戏菜单</div><div class="cm-sub">当前进度会自动保留在本次对局中，返回大厅会结束本局哦。</div></div></div>
    <div class="cm-body">
      <button class="choice-btn primary" data-close><span class="cb-ico">▶️</span><span><span class="cb-t">继续游戏</span><span class="cb-s">回到棋盘</span></span></button>
      <button class="choice-btn" id="menu-rules"><span class="cb-ico">❓</span><span><span class="cb-t">玩法规则</span><span class="cb-s">查看全部规则与快捷键</span></span></button>
      <button class="choice-btn" id="menu-restart"><span class="cb-ico">🔁</span><span><span class="cb-t">用相同阵容重新开始</span><span class="cb-s">清空当前棋盘，重新开局</span></span></button>
      <button class="choice-btn danger" id="menu-home"><span class="cb-ico">🏠</span><span><span class="cb-t">返回大厅</span><span class="cb-s">结束当前对局，不记入结算</span></span></button>
    </div></div>`;
  const entry = openModal(html, { dismissible: true });
  entry.veil.querySelector('#menu-rules').onclick = () => { closeModal(entry); openRules(); };
  entry.veil.querySelector('#menu-restart').onclick = () => { SFX.play('click'); closeModal(entry); startGame(); };
  entry.veil.querySelector('#menu-home').onclick = () => { SFX.play('click'); closeModal(entry); G = null; showScreen('scr-home'); updateHomeInfo(); };
}

/* ---------------- 错题本 ---------------- */
function openWrongBook(fromWrongToSetup) {
  SFX.play('click');
  const wb = SAVE.wrongBook;
  const body = wb.length ? wb.map((w, i) => {
    const your = w.t === 'fill' ? esc(w.chosen || '（未作答）') : (w.chosen == null || w.chosen < 0 ? '（未作答）' : LETTERS[w.chosen] + '. ' + esc((w.o || [])[w.chosen] || ''));
    const right = w.t === 'fill' ? esc((w.a || []).join(' / ')) : (LETTERS[w.a] || '?') + '. ' + esc((w.o || [])[w.a] || '');
    return `<div class="wb-item">
      <div class="wb-q">${esc(w.q)}</div>
      <div class="wb-meta"><span class="w-tag">${esc(w.k || '知识题')}</span><span class="w-tag">${esc(w.bank || '')}</span><span class="w-no">你的答案：${your}</span><span class="w-yes">正确答案：${right}</span><span class="w-tag">错 ${w.count || 1} 次</span></div>
      ${w.ex ? `<div class="wb-ex"><b>【解析】</b>${esc(w.ex)}</div>` : ''}
      <div style="margin-top:8px"><button class="btn btn-ghost btn-sm" data-remove="${i}">移出错题本</button></div>
    </div>`;
  }).join('') : `<div style="padding:40px 0;text-align:center;color:#93a4cf;font-size:16px;line-height:1.8">错题本还是空的～<br>答错的题目会自动收进来，再次答对就会自动移除。</div>`;
  const html = `<div class="modal dark-modal mgr-modal" style="width:920px">
    <div class="dm-title">📕 错题本 <span>· 共 ${wb.length} 题</span></div>
    <div class="mgr-list">${body}</div>
    <div class="wb-tools">
      <span style="font-size:13.5px;color:#9fb0db" class="grow">💡 用「我的错题本」题库开一局：答对一题就自动移出一题。</span>
      ${wb.length ? '<button class="btn btn-danger btn-md" id="wb-clear">清空错题本</button>' : ''}
      ${wb.length ? '<button class="btn btn-primary btn-md" id="wb-train">🎯 用错题本开一局</button>' : ''}
      <button class="btn btn-ghost btn-md" data-close>关闭</button>
    </div>
  </div>`;
  const entry = openModal(html, { dismissible: true });
  entry.veil.querySelectorAll('[data-remove]').forEach(btn => btn.addEventListener('click', () => {
    SFX.play('click'); SAVE.wrongBook.splice(+btn.dataset.remove, 1); saveNow(); closeModal(entry); updateHomeInfo(); openWrongBook(true);
  }));
  const clr = entry.veil.querySelector('#wb-clear');
  if (clr) clr.onclick = () => { if (!confirm('确定清空全部错题吗？此操作不可恢复。')) return; SAVE.wrongBook = []; saveNow(); closeModal(entry); updateHomeInfo(); openWrongBook(true); };
  const tr = entry.veil.querySelector('#wb-train');
  if (tr) tr.onclick = () => { SFX.play('click'); closeModal(entry); SETUP.bankKey = 'w'; if (fromWrongToSetup || $('#scr-setup').classList.contains('active')) { renderBankGrid(); renderBankPreview(); renderSummary(); renderSetupStep(2); } else { openSetup(); renderBankGrid(); renderBankPreview(); renderSummary(); renderSetupStep(2); } };
}

/* ---------------- 题库管理 ---------------- */
function openBankManager() {
  SFX.play('click');
  const banks = getAllBanks().filter(b => !b.wrong);
  const body = banks.map(b => `<div class="bm-item">
      <div class="bm-ico" style="background:${(b.color || '#38bdf8')}22;border-color:${(b.color || '#38bdf8')}66">${b.icon || '📘'}</div>
      <div class="bm-info"><div class="bm-name">${esc(b.title)}</div><div class="bm-meta">${b.builtin ? '内置题库' : '自定义题库'} · ${b.questions.length} 题 · ${b.sub ? esc(b.sub) : (b.subject || '')}</div></div>
      <div class="bm-actions">
        <button class="btn btn-ghost btn-sm" data-preview="${b.key}">预览</button>
        <button class="btn btn-gold btn-sm" data-pick="${b.key}">选用</button>
        ${b.custom ? `<button class="btn btn-ghost btn-sm" data-export="${b.key}">导出</button><button class="btn btn-danger btn-sm" data-del="${b.key}">删除</button>` : ''}
      </div>
    </div>`).join('');
  const html = `<div class="modal dark-modal mgr-modal">
    <div class="dm-title">🗂️ 题库管理 <span>· 内置 ${BUILTIN_BANKS.length} 套 · 自定义 ${SAVE.customBanks.length} 套</span></div>
    <div class="dm-sub" style="font-size:14px;color:#9fb0db;margin-top:6px">内置题库覆盖 信息科技 / 数学 / 语文 / 英语 七年级基础考点；上传的题库保存在本机浏览器中，可导出 JSON 分享给同事。</div>
    <div class="mgr-list">${body}</div>
    <div class="wb-tools"><span class="grow"></span>
      <button class="btn btn-primary btn-md" id="bm-new">📤 上传新题库</button>
      <button class="btn btn-ghost btn-md" data-close>关闭</button>
    </div>
  </div>`;
  const entry = openModal(html, { dismissible: true });
  entry.veil.querySelector('#bm-new').onclick = () => { closeModal(entry); openUploadModal(); };
  entry.veil.querySelectorAll('[data-pick]').forEach(btn => btn.addEventListener('click', () => {
    SFX.play('click'); SETUP.bankKey = btn.dataset.pick; closeModal(entry);
    if ($('#scr-setup').classList.contains('active')) { renderBankGrid(); renderBankPreview(); renderSummary(); renderSetupStep(2); } else { openSetup(); renderSetupStep(2); toast(`已选用「${esc(getBankByKey(SETUP.bankKey).title)}」，点击开始冒险吧！`, 'good', 2600); }
  }));
  entry.veil.querySelectorAll('[data-preview]').forEach(btn => btn.addEventListener('click', () => { SFX.play('click'); openBankPreview(btn.dataset.preview); }));
  entry.veil.querySelectorAll('[data-export]').forEach(btn => btn.addEventListener('click', () => {
    const b = getAllBanks().find(x => x.key === btn.dataset.export); if (!b) return; SFX.play('click');
    const data = { title: b.title, subject: b.subject, questions: b.questions.map(q => ({ q: q.q, options: q.o, answer: q.t === 'fill' ? q.a : q.a, explain: q.ex, k: q.k, type: q.t })) };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (b.title || '题库') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('已导出 JSON 文件', 'good');
  }));
  entry.veil.querySelectorAll('[data-del]').forEach(btn => btn.addEventListener('click', () => {
    const b = getAllBanks().find(x => x.key === btn.dataset.del); if (!b) return;
    if (!confirm(`确定删除自定义题库「${b.title}」吗？`)) return;
    SAVE.customBanks = SAVE.customBanks.filter(x => 'c:' + x.id !== b.key); saveNow();
    if (SETUP.bankKey === b.key) SETUP.bankKey = 'b:' + BUILTIN_BANKS[0].id;
    closeModal(entry); openBankManager(); if ($('#scr-setup').classList.contains('active')) { renderBankGrid(); renderBankPreview(); renderSummary(); }
  }));
}
function openBankPreview(key) {
  const b = getAllBanks().find(x => x.key === key); if (!b) return;
  const list = b.questions.slice(0, 12).map((q, i) => {
    const ans = q.t === 'fill' ? (q.a || []).join(' / ') : `${LETTERS[q.a]}. ${q.o[q.a]}`;
    return `<div class="wb-item"><div class="wb-q">${i + 1}. ${esc(q.q)}</div>
      ${q.t === 'fill' ? '' : `<div class="wb-ex" style="margin-top:4px">${q.o.map((o, j) => `<span style="margin-right:12px;color:${j === q.a ? '#a7f3c4' : '#b9c6e8'}">${LETTERS[j]}. ${esc(o)}</span>`).join('')}</div>`}
      <div class="wb-meta"><span class="w-tag">${esc(q.k || '知识题')}</span><span class="w-yes">答案：${esc(ans)}</span></div>
      ${q.ex ? `<div class="wb-ex">${esc(q.ex)}</div>` : ''}</div>`;
  }).join('');
  const html = `<div class="modal dark-modal mgr-modal" style="width:860px">
    <div class="dm-title">${b.icon || '📘'} ${esc(b.title)} <span>· 共 ${b.questions.length} 题</span></div>
    <div class="mgr-list">${list}${b.questions.length > 12 ? `<div style="text-align:center;color:#93a4cf;font-size:13px;padding:6px">仅预览前 12 题…</div>` : ''}</div>
    <div class="wb-tools"><span class="grow"></span><button class="btn btn-ghost btn-md" data-close>关闭</button></div>
  </div>`;
  openModal(html, { dismissible: true });
}

/* ---------------- 上传题库 ---------------- */
const UP_EXAMPLE = `1. 下列词语中，字形和读音完全正确的一项是？
A. 酝酿（niàng）　抖擞（sǒu）　花团锦簇（cù）
B. 莅临（wèi）　静谧（mì）　咄咄逼人（duō）
C. 吝啬（lìn）　棱镜（líng）　人声鼎沸（dǐng）
D. 粗犷（kuàng）　着落（zhuó）　翻来覆去（fù）
答案：A
解析：“莅临”读 lì，“棱镜”读 léng，“粗犷”读 guǎng。

2. 判断：0 既不是正数也不是负数。
答案：对
解析：0 是正数与负数的分界点。

3. 计算 (-3) + 5 = ______
答案：2
解析：异号两数相加，取绝对值较大的加数的符号，再用较大的绝对值减去较小的绝对值。

4. 光在真空中的传播速度约为多少？ | 340 m/s | 3×10⁸ m/s | 1500 m/s | 3×10⁵ m/s | B | 光在真空中的速度约为 3×10⁸ m/s。
5. 地球自转的方向是自西向东。 | 对 | 地球自西向东自转，产生了昼夜交替现象。
6. 植物的光合作用主要在细胞的哪个结构中进行？ | 叶绿体 | 叶绿体是光合作用的场所。`;

function openUploadModal(initialText) {
  SFX.play('click');
  const today = new Date();
  const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const html = `<div class="modal dark-modal up-modal">
    <div class="up-head">
      <div class="dm-title" style="font-size:23px;white-space:nowrap">📤 上传自定义题库</div>
      <div class="up-tabs">
        <button class="up-tab active" data-tab="paste">✍️ 粘贴文本</button>
        <button class="up-tab" data-tab="file">📁 上传文件</button>
        <button class="up-tab" data-tab="fmt">📖 格式说明</button>
      </div>
      <button class="m-close" data-close style="position:static;margin-left:8px">✕</button>
    </div>
    <div class="up-body">
      <div class="up-pane">
        <div class="up-label">题库名称</div>
        <input class="field-input" id="up-name" maxlength="24" placeholder="例如：七年级信息科技 · 第一单元测验" value="我的自定义题库">
        <div class="up-tabpane" data-pane="paste" style="display:flex;flex-direction:column;gap:8px;flex:1;min-height:0">
          <div class="up-or">把题目直接粘贴到下面，支持题块、竖线分隔、Excel 制表符、JSON</div>
          <textarea class="field-input" id="up-text" style="flex:1;min-height:0" placeholder="在此粘贴题目…（不确定格式？点「格式说明」或「填入示例」）" spellcheck="false"></textarea>
          <div class="up-tools">
            <button class="btn btn-ghost btn-sm" id="up-example">✨ 填入示例</button>
            <button class="btn btn-ghost btn-sm" id="up-clear">清空</button>
            <span class="grow"></span>
            <button class="btn btn-gold btn-md" id="up-parse">🔍 智能解析</button>
          </div>
        </div>
        <div class="up-tabpane" data-pane="file" style="display:none;flex-direction:column;gap:10px;flex:1;min-height:0">
          <div class="up-drop" id="up-drop">
            <div class="ud-ico">📂</div>
            <div class="ud-t">点击选择文件，或把文件拖到这里</div>
            <div class="ud-s">支持 .docx（Word）· .xlsx（Excel）· .txt · .md · .csv · .json</div>
          </div>
          <input type="file" id="up-file" accept=".docx,.xlsx,.txt,.md,.csv,.json" style="display:none">
          <div class="fmt-box" style="flex:1">
            <h5>📄 Word 文档怎么排？</h5>
            直接按常见试卷格式排版即可：题干、选项（A. B. C. D.）、「答案：」「解析：」各占一行；如果题目放在表格里，请保证<b>一行一道题</b>（题干、选项、答案、解析各占一列）。
            <h5>📊 Excel 表格怎么排？</h5>
            第一行表头可以写：<code>题干 | 选项A | 选项B | 选项C | 选项D | 答案 | 解析</code>，之后每行一道题；没有选项时两列即可：<code>题干 | 答案</code>（判断题 / 填空题都行）。
            <h5>🔒 隐私说明</h5>
            文件只在本机浏览器内解析，<b>不会上传到任何服务器</b>；保存后会存在本机浏览器里，方便下次直接选用。
          </div>
        </div>
        <div class="up-tabpane" data-pane="fmt" style="display:none;flex-direction:column;flex:1;min-height:0">
          <div class="fmt-box">
            <h5>✅ 一份内容可以混合多种题型：单选、判断、填空</h5>
            <h5>格式一：标准题块（推荐，和试卷排版一样）</h5>
            <span class="fmt-code">1. 题干内容（可写 【考点】 在最前面）
A. 选项一
B. 选项二
C. 选项三
D. 选项四
答案：B
解析：这里写解析（可选）</span>
            判断题写成 <code>答案：对</code> 或 <code>答案：错</code>；填空题不写选项，直接写 <code>答案：xxx</code>，多个可接受答案用 <code>|</code> 分隔。
            <h5>格式二：一行一题（竖线 | 或 Tab 分隔，可直接从 Excel / WPS 复制）</h5>
            <span class="fmt-code">题干 | 选项A | 选项B | 选项C | 选项D | 答案 | 解析
题干 | 答案
题干 | 答案 | 解析</span>
            答案列可以写字母 <code>A</code>、选项原文、或 1–4 的序号。
            <h5>格式三：JSON（适合程序生成或导出后再导入）</h5>
            <span class="fmt-code">[
  { "q": "题干", "options": ["A项", "B项", "C项", "D项"], "answer": "B",
    "explain": "解析", "k": "考点" },
  { "q": "判断题题干", "answer": "对", "explain": "解析" },
  { "q": "填空题题干", "answer": "答案", "explain": "解析" }
]</span>
            <h5>🧠 小技巧</h5>
            · 题号（1. / （1） / 第1题）会自动去掉；<br>
            · 一行里写完 <code>题干 A.xx B.xx C.xx D.xx 答案：B 解析：xx</code> 也能识别；<br>
            · 答案写错、缺少答案的题目会在预览里标红，不影响其它题保存；<br>
            · 每局游戏优先出未做过的题，做完一轮才会重新循环。
          </div>
        </div>
      </div>
      <div class="up-side">
        <div class="up-label">解析预览</div>
        <div class="up-preview" id="up-preview"><div class="pv-empty"><div style="font-size:38px">🧐</div><div>粘贴或上传题目后，点击「智能解析」<br>这里会逐题列出识别结果</div></div></div>
        <div class="up-msg" id="up-msg" style="font-size:13.5px;font-weight:700;color:#ffb4b4;min-height:20px"></div>
        <div style="display:flex;gap:10px">
          <button class="btn btn-ghost btn-md" data-close style="flex:none">取消</button>
          <button class="btn btn-primary btn-md" id="up-save" style="flex:1">💾 保存并选用此题库</button>
        </div>
      </div>
    </div>
  </div>`;
  const entry = openModal(html, { dismissible: true });
  const $u = s => entry.veil.querySelector(s);
  let parsed = [];
  const msg = (t, ok) => { const el = $u('#up-msg'); el.textContent = t || ''; el.style.color = ok ? '#7ef2a8' : '#ffb4b4'; };
  const switchTab = (tab) => {
    entry.veil.querySelectorAll('.up-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    entry.veil.querySelectorAll('.up-tabpane').forEach(p => p.style.display = p.dataset.pane === tab ? (p.dataset.pane === 'file' || p.dataset.pane === 'fmt' ? 'flex' : 'flex') : 'none');
  };
  entry.veil.querySelectorAll('.up-tab').forEach(b => b.addEventListener('click', () => { SFX.play('click'); switchTab(b.dataset.tab); }));

  function renderPreview() {
    const box = $u('#up-preview');
    if (!parsed.length) { box.innerHTML = `<div class="pv-empty"><div style="font-size:38px">🤔</div><div>没有识别到题目<br>检查一下格式，或点「格式说明」看看示例</div></div>`; return; }
    const ok = parsed.filter(x => x.ok), bad = parsed.filter(x => !x.ok);
    const cnt = { single: 0, judge: 0, fill: 0 };
    ok.forEach(x => cnt[x.q.t] = (cnt[x.q.t] || 0) + 1);
    box.innerHTML = `<div class="pv-stat"><span class="ok">✅ 识别成功 ${ok.length} 题</span><span>（单选 ${cnt.single || 0} · 判断 ${cnt.judge || 0} · 填空 ${cnt.fill || 0}）</span>${bad.length ? `<span class="bad">⚠️ 有 ${bad.length} 条需要修改</span>` : ''}</div>` +
      parsed.map((x, i) => {
        if (!x.ok) return `<div class="pv-item bad"><div class="pi-top"><span class="pi-n">#${i + 1}</span><span class="pi-type" style="background:rgba(239,68,68,.2);color:#ffb4b4">无法识别</span><span class="pi-q">${esc((x.raw || '').slice(0, 40))}</span></div><div class="pi-err">${esc(x.err || '格式有误')}</div></div>`;
        const q = x.q;
        return `<div class="pv-item"><div class="pi-top"><span class="pi-n">#${i + 1}</span><span class="pi-type">${q.t === 'single' ? '单选' : q.t === 'judge' ? '判断' : '填空'}</span><span class="pi-q">${esc(q.q)}</span></div>
          <div class="pi-o">${q.t === 'fill' ? '✍️ 填空题' : q.o.map((o, j) => `${LETTERS[j]}. ${esc(o)}`).join('　')}</div>
          <div class="pi-a">✓ 答案：${q.t === 'fill' ? esc((q.a || []).join(' / ')) : LETTERS[q.a] + '. ' + esc(q.o[q.a])}${q.k ? `　· 考点：${esc(q.k)}` : ''}</div></div>`;
      }).join('');
  }
  function runParse(silent) {
    const text = $u('#up-text').value;
    if (!text.trim()) { msg('请先粘贴题目内容，或上传文件'); parsed = []; renderPreview(); return; }
    const r = parseQuestionsText(text);
    parsed = r.items;
    const ok = parsed.filter(x => x.ok).length, bad = parsed.length - ok;
    renderPreview();
    if (!parsed.length) msg('没有识别到题目，请检查格式（点「格式说明」查看示例）');
    else if (bad) msg(`识别到 ${ok} 题，另有 ${bad} 条需要修改（红色标出），可先保存合格题目或修改后重新解析`, !ok ? false : true);
    else msg(`解析完成：共 ${ok} 题，可以保存啦`, true);
  }
  $u('#up-parse').onclick = () => { SFX.play('click'); runParse(); };
  $u('#up-example').onclick = () => { SFX.play('click'); $u('#up-text').value = UP_EXAMPLE; $u('#up-name').value = '示例 · 全科混合小测'; switchTab('paste'); runParse(); };
  $u('#up-clear').onclick = () => { $u('#up-text').value = ''; parsed = []; renderPreview(); msg(''); };

  // 文件上传
  const fileInput = $u('#up-file'), drop = $u('#up-drop');
  async function handleFile(file) {
    if (!file) return;
    msg(`正在读取「${file.name}」…`, true);
    try {
      const text = await extractTextFromFile(file);
      switchTab('paste');
      $u('#up-text').value = text;
      if ($u('#up-name').value === '我的自定义题库' || !$u('#up-name').value.trim()) $u('#up-name').value = file.name.replace(/\.[^.]+$/, '').slice(0, 24);
      toast(`已读取「${file.name}」`, 'good');
      runParse();
    } catch (e) {
      msg('读取失败：' + (e && e.message ? e.message : e));
    }
  }
  drop.onclick = () => fileInput.click();
  fileInput.onchange = () => { if (fileInput.files && fileInput.files[0]) handleFile(fileInput.files[0]); fileInput.value = ''; };
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('drag'); }));
  drop.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) handleFile(f); });

  // 保存
  $u('#up-save').onclick = () => {
    const ok = parsed.filter(x => x.ok);
    if (!ok.length) { msg('还没有可保存的题目，请先粘贴内容并点击「智能解析」'); return; }
    const name = ($u('#up-name').value || '').trim().slice(0, 24) || '我的自定义题库';
    const bank = {
      id: 'c' + Date.now().toString(36), title: name, subject: '自定义', sub: `上传于 ${dateStr} · 解析自你的题库`,
      icon: '📗', color: '#fbbf24', created: Date.now(), questions: ok.map(x => x.q),
    };
    SAVE.customBanks.unshift(bank); saveNow();
    SETUP.bankKey = 'c:' + bank.id;
    SFX.play('buy'); closeModal(entry);
    if ($('#scr-setup').classList.contains('active')) { renderBankGrid(); renderBankPreview(); renderSummary(); renderSetupStep(2); }
    else { openSetup(); renderSetupStep(2); }
    toast(`🎉 题库「${esc(name)}」已保存并选用，共 ${ok.length} 题！`, 'good', 3000);
  };
  if (initialText) { $u('#up-text').value = initialText; runParse(); }
}

/* ============================================================
 *  事件绑定 & 启动
 * ============================================================ */
function bindHome() {
  $('#btn-go-setup').onclick = () => { SFX.play('click'); openSetup(); };
  $('#btn-home-wrong').onclick = () => openWrongBook(false);
  $('#btn-home-banks').onclick = () => openBankManager();
  $('#btn-home-rules').onclick = () => openRules();
  $('#btn-home-sound').onclick = () => toggleSound();
}
function bindSetup() {
  // 分段控件
  const bindSeg = (id, cb) => {
    const el = $('#' + id); if (!el) return;
    el.addEventListener('click', e => {
      const b = e.target.closest('button[data-v]'); if (!b) return;
      SFX.play('click'); cb(b.dataset.v); syncSeg();
    });
  };
  bindSeg('seg-count', v => { SETUP.count = +v; renderPlayerCards(); renderSummary(); });
  bindSeg('seg-diff', v => { SETUP.diff = v; renderPlayerCards(); renderSummary(); });
  bindSeg('seg-rounds', v => { SETUP.rounds = +v; renderSummary(); });
  bindSeg('seg-timer', v => { SETUP.timer = +v; renderSummary(); });
  bindSeg('seg-sound', v => { const want = v === 'on'; if (SAVE.sound !== want) toggleSound(); });

  // 玩家卡片
  const cards = $('#s1-cards');
  cards.addEventListener('click', e => {
    const card = e.target.closest('.pcard'); if (!card) return;
    const i = +card.dataset.i;
    const arr = e.target.closest('.arr');
    if (arr) { e.stopPropagation(); SFX.play('click'); changeChar(i, +arr.dataset.dir); return; }
    const roleBtn = e.target.closest('.seg-sm button');
    if (roleBtn) { SFX.play('click'); setRole(i, roleBtn.dataset.v === '1'); return; }
    if (e.target.closest('.pcard-stage')) { SFX.play('click'); changeChar(i, 1); }
  });
  cards.addEventListener('input', e => {
    const inp = e.target.closest('.p-name'); if (!inp) return;
    const i = +inp.closest('.pcard').dataset.i;
    SETUP.players[i].name = inp.value.slice(0, 8);
  });
  cards.addEventListener('change', e => {
    const inp = e.target.closest('.p-name'); if (!inp) return;
    const i = +inp.closest('.pcard').dataset.i;
    if (!inp.value.trim()) { const ch = CHAR_BY_ID[SETUP.players[i].charId]; SETUP.players[i].name = SETUP.players[i].isAI ? AI_NAMES[i] : ch.name; inp.value = SETUP.players[i].name; }
  });
  cards.addEventListener('focusin', e => { const inp = e.target.closest('.p-name'); if (inp) setTimeout(() => { try { inp.select(); } catch (err) { /* ignore */ } }, 10); });

  $('#btn-s1-random').onclick = () => { SFX.play('click'); randomLineup(); };
  $('#btn-s1-next').onclick = () => { SFX.play('click'); renderBankGrid(); renderBankPreview(); renderSummary(); renderSetupStep(2); };
  $('#btn-setup-back').onclick = () => { SFX.play('click'); showScreen('scr-home'); updateHomeInfo(); };
  $('#btn-setup-sound').onclick = () => toggleSound();

  // Step 2
  $('#bank-grid').addEventListener('click', e => {
    const c = e.target.closest('.bank-card'); if (!c) return;
    SFX.play('click');
    if (c.dataset.key === '__upload') { openUploadModal(); return; }
    SETUP.bankKey = c.dataset.key;
    renderBankGrid(); renderBankPreview(); renderSummary();
  });
  $('#btn-s2-back').onclick = () => { SFX.play('click'); renderPlayerCards(); renderSetupStep(1); };
  $('#btn-open-upload').onclick = () => openUploadModal();
  $('#btn-open-bankmgr').onclick = () => openBankManager();
  $('#btn-open-wrong').onclick = () => openWrongBook(true);
  $('#btn-start-game').onclick = () => {
    const b = getBankByKey(SETUP.bankKey);
    if (!b || !b.questions.length) { alert('当前题库还没有题目，请先选择或上传一个题库。'); return; }
    SFX.play('buy'); startGame();
  };
}
function bindGame() {
  $('#btn-roll').onclick = () => { doRoll(); };
  $('#btn-game-rules').onclick = () => openRules();
  $('#btn-game-sound').onclick = () => toggleSound();
  $('#btn-game-menu').onclick = () => openMenu();
}
function bindKeys() {
  window.addEventListener('keydown', e => {
    if (ACTIVE_QUIZ) {
      if (!ACTIVE_QUIZ.done()) {
        const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
        let idx = -1;
        if (/^[1-6]$/.test(k)) idx = +k - 1;
        else if (/^[A-F]$/.test(k)) idx = k.charCodeAt(0) - 65;
        if (idx >= 0) {
          const btn = document.querySelector(`.quiz-modal .q-opt[data-i="${idx}"]:not([disabled])`);
          if (btn) { e.preventDefault(); btn.click(); }
          return;
        }
        if (e.key === 'Enter' && ACTIVE_QUIZ.fill) { e.preventDefault(); ACTIVE_QUIZ.fill(); }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault(); ACTIVE_QUIZ.cont();
      }
      return;
    }
    if (e.key === 'Escape') { if (MODAL_STACK.length) { e.preventDefault(); closeTopModal(); } return; }
    if (e.key === ' ' || e.code === 'Space') {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (G && !G.over && G.phase === 'idle' && !curP().isAI && !MODAL_STACK.length && $('#scr-game').classList.contains('active')) {
        e.preventDefault(); doRoll();
      }
    }
  });
}

function boot() {
  stage = $('#stage'); modalRoot = $('#modal-root');
  fitStage();
  window.addEventListener('resize', fitStage);
  FX.init();
  buildDice();
  initFloaters();
  bindHome(); bindSetup(); bindGame(); bindKeys();
  updateHomeInfo();
  syncSeg();
  renderSetupStep(1);
  renderPlayerCards();
  // 若上次留在游戏页（刷新），回到首页
  showScreen('scr-home');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
