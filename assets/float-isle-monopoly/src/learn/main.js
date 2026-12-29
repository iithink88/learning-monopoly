/* ============================================================
 *  游戏化学习拆解课 · 交互脚本
 * ============================================================ */
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LETTERS = ['A', 'B', 'C', 'D'];

/* ================= 数据 ================= */
const CHAPTERS = [
  {
    t: '0:00 – 0:13', ico: '💬', title: '1282 条评论，都在问同一句话',
    sub: '「有没有我家孩子的教材版本？」',
    quote: '“1282 条评论全在问同一句话：有没有我家孩子的教材版本？昨天那条 3D 大富翁 7 万多家长看了……”',
    points: ['家长拒绝的不是游戏，而是「跟课本对不上」的泛泛练习。', '「教材版本 / 年级 / 科目」是学习产品第一道门槛，比画面更重要。'],
    transfer: '发给学生前，先确认题目与当前教学进度、教材版本一一对应。',
  },
  {
    t: '0:13 – 0:26', ico: '📚', title: '连夜把试卷按考点整理成 16246 道题',
    sub: '语文 7579 道，英语 5057 道，一道一道塞进游戏',
    quote: '“行，全部都有。我昨天连夜把这几年考过的试卷按考点整理成了 16246 道题……”',
    points: ['题目的组织方式是「考点」，不是「单元顺序」——便于精准复习。', '真卷原题带来「这就是考试会考的」的确定感，比编题更有说服力。'],
    transfer: '把错题按 tag 归类，而不是只按日期堆在一起；一份好题库是地基。',
  },
  {
    t: '0:26 – 0:46', ico: '🎲', title: '选年级科目 → 掷骰子 → 答题抢地 → 爆金币养奶龙',
    sub: '核心玩法闭环，每一步都要答对一道考试原题',
    quote: '“每买一块地、抢一个道具都得答对一道考试的原题，答对了爆金币可以换披风养小奶龙……”',
    points: ['把「做题」拆成买地、抢道具、免租、喂养等具体决策，题目成了通关钥匙。', '金币、极速暴击、奶龙成长，把抽象的「正确率」变成看得见的资产。'],
    transfer: '复习课不要「发卷子→讲卷子」，改成「设关卡→让学生为下一步而答」。',
  },
  {
    t: '0:46 – 0:50', ico: '👥', title: '拉四个同学开黑互坑',
    sub: '为了赢同学，不知不觉刷完一整套卷子',
    quote: '“孩子天天自己喊着再来一局，并且还能拉四个同学开黑互坑，为了赢同学不知不觉就刷完了一整套卷子。”',
    points: ['同伴竞争把「要我做」变成「我要赢」，内驱力来自社交场景。', '适度「互坑」（收过路费、抢地）制造情绪起伏，记忆更牢。'],
    transfer: '4 人同屏分小组轮答，让每位学生都为小组的地标和资产负责。',
  },
  {
    t: '0:50 – 1:06', ico: '📝', title: '完整模拟卷 + 红笔错题 + 进步曲线',
    sub: '浏览器点开就能玩，家长最省心的是「结果看得见」',
    quote: '“一局打完，屏幕直接弹出完整的模拟卷。错题红笔圈出来带解析，每次的进步曲线全部给你留着……”',
    points: ['游戏负责动机，报告负责交代：家长要的是「学到什么」的证据。', '不用下载，手机 / 平板 / 电脑点开即玩，降低使用门槛。'],
    transfer: '每节课留 5 分钟看错题与曲线，别让热闹停在「玩完了」。',
  },
];

const LOOP = [
  { n: '①', ico: '🎯', title: '选年级 / 科目', desc: '先确定练习范围，让题目与当前学习进度对齐。', game: '准备页选择学科题库，或上传自己的内容', learn: '明确目标：这节课练什么考点', color: '#2563eb' },
  { n: '②', ico: '🎲', title: '掷骰子走格子', desc: '随机性制造期待，棋子沿浮岛 28 格前进。', game: '按空格掷骰，经过起点领星币', learn: '不确定性让每一步都值得关注', color: '#0891b2' },
  { n: '③', ico: '🧠', title: '在决策点答题', desc: '答题不是附加题，而是推进游戏的关键钥匙。', game: '抢地标 / 抢道具 / 答题免租 / 试炼神殿', learn: '新知检测、风险决策与间隔复习', color: '#ea580c' },
  { n: '④', ico: '⚡', title: '爆金币 & 极速暴击', desc: '答对立刻反馈，5 秒内答对奖励翻倍。', game: '+150 星币、×1.5 极速暴击、连击提示', learn: '即时反馈 + 熟练度正向强化', color: '#f59e0b' },
  { n: '⑤', ico: '🏰', title: '买地升级 & 养奶龙', desc: '把每一次答对沉淀成可拥有的长期资产。', game: '5 折拿地、Lv.2 豪宅、小奶龙进化加成', learn: '拥有感与成长感，形成目标梯度', color: '#10b981' },
  { n: '⑥', ico: '📝', title: '模拟卷 & 错题本', desc: '终局把过程转成可复盘的学习证据。', game: '红笔批改模拟卷、错题本、进步曲线', learn: '反思与再练，开启下一轮闭环', color: '#7c3aed' },
];

const ENTRIES = [
  { ico: '🏠', color: '#38bdf8', t: '限时抢购', p: '停在无主地标，答对即 5 折拿下；5 秒内答对直接升 Lv.2。', tag: '新知检测 · 奖励最大化' },
  { ico: '🧰', color: '#a78bfa', t: '道具工坊', p: '答对才能从 3 件道具里三选一，极速再加赠 60 星币。', tag: '奖励驱动 · 主动追求正确' },
  { ico: '⚔️', color: '#fb7185', t: '答题免租', p: '停在对手地盘时可选择赌一把：答对只付 30%，答错付双倍。', tag: '风险决策 · 认真审题' },
  { ico: '🏛️', color: '#fb923c', t: '试炼神殿', p: '纯知识试炼，答对得星币与龙粮，答错自动进错题本。', tag: '间隔复习 · 稳定输出' },
];

const CHAR_MINI = [
  { name: '星野', trait: '答题金币 +10%', img: '{{A:char_xingye}}' },
  { name: '露娜', trait: '送透视眼镜', img: '{{A:char_luna}}' },
  { name: '阿岚', trait: '升级费用 −20%', img: '{{A:char_lan}}' },
  { name: '小北', trait: '过路费 −15%', img: '{{A:char_xiaobei}}' },
  { name: '米娅', trait: '开局 +150 星币', img: '{{A:char_miya}}' },
];

const PRINCIPLES = [
  { ico: '⚡', color: '#f59e0b', t: '即时反馈', v: '选完选项立刻出对错、正确答案与解析，金币和龙粮同步跳动。', c: '随堂小测当堂批改，别等下节课才发回去。' },
  { ico: '🎁', color: '#a78bfa', t: '可变奖励', v: '命运风车随机抽到红包、分红、税单或加试，未知带来期待。', c: '课堂抽题、惊喜徽章、随机加分卡，但规则要公开透明。' },
  { ico: '⏱️', color: '#ef4444', t: '速度与挑战', v: '5 秒极速暴击 ×1.5，限时让「会做」进一步变成「熟练」。', c: '限时口算 / 抢答练熟练度，注意别让基础弱的学生掉队。' },
  { ico: '🏰', color: '#10b981', t: '拥有感与成长', v: '地标升级、披风、小奶龙从蛋进化到传说龙，努力被「存」下来。', c: '用成长档案、积分兑换、关卡解锁替代单纯的分数排名。' },
  { ico: '👥', color: '#2563eb', t: '社交竞争', v: '四个同学开黑互坑，为了赢伙伴主动刷完一整套卷子。', c: '小组同屏轮答，个人答对为小组资产加分，兼顾合作与竞争。' },
  { ico: '⚖️', color: '#fb7185', t: '损失厌恶', v: '过路费按地标等级递增，「答题免租」答错要付双倍。', c: '设计适度风险题，让学生愿意为「不亏」而认真思考。' },
];

const DIAG = [
  { q: '小测交上去后，屏幕上立刻显示「✓ 正确 · +150 星币」并给出解析。主要用到了哪条原理？', o: ['即时反馈', '可变奖励', '损失厌恶', '目标梯度'], a: 0, ex: '「立刻出结果 + 说明原因」是典型的即时反馈，能把正确行为与奖励快速绑定。' },
  { q: '走到「幸运风车」可能抽到红包，也可能抽到税单或加试，学生特别期待转一转。这是？', o: ['速度与挑战', '可变奖励', '拥有感与成长', '社交竞争'], a: 1, ex: '结果不固定、但总体正向的可变奖励，最容易维持好奇心与重复行为。' },
  { q: '停在对手的 Lv.3 地标上，可以选择答题免租：答对省 70%，答错付双倍。这是？', o: ['即时反馈', '社交竞争', '损失厌恶', '可变奖励'], a: 2, ex: '人对「可能损失双倍」比「可能省下 70%」更敏感，适度的风险能显著提升专注度。' },
];

const DEMO_Q = [
  { k: '网络安全 · 七年级', q: '下列做法符合网络安全要求的是？', o: ['把账号密码告诉网友', '所有网站都用同一个简单密码', '定期更新系统补丁，不随意点击陌生链接', '连接陌生免费 WiFi 进行网银支付'], a: 2, ex: '及时打补丁、不点陌生链接是良好习惯；陌生 WiFi 可能被用来窃取信息。' },
  { k: '有理数 · 七年级', q: '解方程 2x − 5 = 9，则 x = ？', o: ['7', '2', '−7', '14'], a: 0, ex: '移项得 2x = 14，两边同除以 2，得 x = 7。' },
  { k: '古诗文 · 七年级', q: '“海日生残夜，江春入旧年”出自哪首诗？', o: ['李白《闻王昌龄左迁龙标遥有此寄》', '王湾《次北固山下》', '曹操《观沧海》', '马致远《天净沙·秋思》'], a: 1, ex: '出自王湾《次北固山下》，同时蕴含新事物必将取代旧事物的哲理。' },
];

const PAPER_Q = [
  { k: '互联网概述', q: '互联网最核心的作用是什么？', o: ['让计算机不再需要电源', '实现全球计算机网络的互联互通与资源共享', '只能用来发送电子邮件', '取代所有传统的通信方式'], a: 1, pick: 1, ex: '互联网把全球计算机网络连接起来，核心是互联互通与资源共享。' },
  { k: 'IP 地址', q: '在 Internet 上，用来唯一标识一台联网设备的地址称为？', o: ['域名', 'IP 地址', '端口号', '协议号'], a: 1, pick: 0, ex: 'IP 地址是设备在网络中的“门牌号”；域名只是便于记忆的别名。' },
  { k: '域名解析', q: '把域名转换成对应 IP 地址的服务是？', o: ['DNS', 'FTP', 'HTTP', 'SMTP'], a: 0, pick: 0, ex: 'DNS（域名系统）负责把域名解析成 IP 地址。' },
  { k: '网络安全', q: '只要安装了杀毒软件，就可以随意打开任何未知文件。', o: ['正确', '错误'], a: 1, pick: 1, ex: '杀毒软件不能保证 100% 拦截所有病毒，未知文件仍可能携带木马。' },
];

const FORMATS = {
  block: `1. 题干内容（可写【考点】在最前面）
A. 选项一
B. 选项二
C. 选项三
D. 选项四
答案：B
解析：这里写解析（可选）

2. 判断题题干
答案：对
解析：……

3. 填空题题干
答案：参考答案|另一种可接受写法`,
  line: `题干 | 选项A | 选项B | 选项C | 选项D | 答案 | 解析
光在真空中的速度约为？ | 340m/s | 3×10⁸m/s | 1500m/s | 3×10⁵m/s | B | 约 3×10⁸ 米/秒
地球自转方向是自西向东。 | 对 | 自西向东自转产生昼夜交替
水的化学式 | H2O|H₂O | 两个氢原子一个氧原子

（也可以直接从 Excel / WPS 复制，制表符分隔同样能识别）`,
  json: `[
  {
    "q": "题干",
    "options": ["A项", "B项", "C项", "D项"],
    "answer": "B",
    "explain": "解析",
    "k": "考点"
  },
  { "q": "判断题题干", "answer": "对", "explain": "解析" },
  { "q": "填空题题干", "answer": "北京|北京市", "explain": "解析" }
]`,
};

const CHECKLIST = [
  '确认题目与当前教材版本、教学进度对应',
  '把一份试卷按考点拆成 15–30 道题',
  '设置 6–10 回合，避免课堂过长',
  '每队推举一名代表掷骰，全队讨论后作答',
  '赛后务必讲评红笔错题，并用错题本再练',
];

const FINAL_QUIZ = [
  { q: '视频里，1282 条评论反复追问的核心需求是什么？', o: ['画面是不是 3D 的', '有没有自己孩子教材版本和年级的题', '能不能免费下载', '角色有多少套披风'], a: 1, ex: '家长最在意的是「对得上教材、对得上年级」的练习内容，而不是画质或装扮。' },
  { q: '「5 秒内答对，奖励 ×1.5」主要训练的是什么？', o: ['记忆容量', '熟练度与反应速度', '阅读速度', '运气'], a: 1, ex: '限时奖励把「知道答案」推进到「快速稳定地答对」，对应熟练度训练。' },
  { q: '停在对手地盘时「答题免租：答对只付 30%，答错付双倍」属于哪种设计？', o: ['即时反馈', '可变奖励', '损失厌恶下的风险决策', '目标梯度'], a: 2, ex: '利用对损失的敏感，让学生愿意为「少亏」而认真审题与推理。' },
  { q: '为什么这套学习版大富翁要支持「上传自定义学习内容」？', o: ['让老师用自己的题库和考点，真正对接课堂', '让画面更漂亮', '让骰子点数更大', '减少回合数'], a: 0, ex: '游戏机制是通用外壳，真正决定学习价值的是与教学进度匹配的题目内容。' },
  { q: '一局结束后，最能帮助学习真正发生的环节是？', o: ['只看谁赢了', '红笔错题 + 解析 + 错题本再练 + 进步曲线', '立刻卸载游戏', '把金币兑换成皮肤'], a: 1, ex: '分数只是快照，错题归因、再次答对与长期曲线才构成完整反馈闭环。' },
];

/* ================= 存档与 XP ================= */
const LS_KEY = 'floatIsleLearn_v1';
const DEF = { xp: 0, done: {}, checklist: [], quizBest: 0 };
let LS = (() => { try { return Object.assign(JSON.parse(JSON.stringify(DEF)), JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {}); } catch (e) { return JSON.parse(JSON.stringify(DEF)); } })();
function saveLS() { try { localStorage.setItem(LS_KEY, JSON.stringify(LS)); } catch (e) { /* ignore */ } }
function award(key, amount) {
  if (LS.done[key]) return false;
  LS.done[key] = true; LS.xp += amount; saveLS(); updateXP();
  const el = document.querySelector(`[data-reward="${key}"]`);
  if (el) el.classList.add('done');
  return true;
}
function updateXP() {
  $('#xp-num').textContent = LS.xp;
  $('#xp-progress').style.width = Math.min(100, LS.xp / 200 * 100) + '%';
  $$('.nav-dot').forEach(d => d.classList.toggle('done', !!LS.done['s' + d.dataset.n] || (d.dataset.n === '★' && !!LS.done.quiz)));
}

/* ================= 彩带 ================= */
const FX = (() => {
  const cv = $('#fx-canvas'), ctx = cv.getContext('2d');
  let parts = [], raf = 0, last = 0;
  const COL = ['#f59e0b', '#f97316', '#10b981', '#38bdf8', '#a78bfa', '#fb7185'];
  function size() { cv.width = innerWidth; cv.height = innerHeight; }
  function burst(x, y, n = 90) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 10;
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 6, g: .24, w: 5 + Math.random() * 6, h: 8 + Math.random() * 8,
        rot: Math.random() * 6, vr: (Math.random() - .5) * .4, c: COL[Math.floor(Math.random() * COL.length)], life: 1, d: .009 + Math.random() * .012 });
    }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }
  function loop(now) {
    const dt = Math.min(34, now - last) / 16.67; last = now;
    ctx.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter(p => p.life > 0 && p.y < cv.height + 40);
    for (const p of parts) {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= p.d * dt;
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.5)); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
    if (parts.length) raf = requestAnimationFrame(loop); else { raf = 0; ctx.clearRect(0, 0, cv.width, cv.height); }
  }
  addEventListener('resize', size); size();
  return { burst };
})();

/* ================= 导航 / 统计 ================= */
function initNav() {
  const ids = ['s1', 's2', 's3', 's4', 's5', 's6', 'quiz'];
  $('#nav-dots').innerHTML = ids.map((id, i) => `<a class="nav-dot" href="#${id}" data-n="${i === 6 ? '★' : i + 1}" title="${id === 'quiz' ? '通关测验' : '第 ' + (i + 1) + ' 关'}">${i === 6 ? '★' : i + 1}</a>`).join('');
  updateXP();
  // 滚动高亮
  const secs = ids.map(id => document.getElementById(id));
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      $$('.nav-dot').forEach(d => d.classList.remove('active'));
      const idx = ids.indexOf(e.target.id);
      if (idx >= 0) $$('.nav-dot')[idx].classList.add('active');
    });
  }, { rootMargin: '-30% 0px -55% 0px' });
  secs.forEach(s => s && io.observe(s));
  // 渐显
  const rv = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } }), { threshold: .08 });
  $$('.lesson, .hero-stats, .takeaway').forEach(el => { el.classList.add('reveal'); rv.observe(el); });
  // 数字滚动
  const cnt = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    $$('[data-count]', e.target).forEach(b => {
      const target = +b.dataset.count, t0 = performance.now(), dur = 1100;
      function step(now) {
        const k = Math.min(1, (now - t0) / dur), ease = 1 - Math.pow(1 - k, 3);
        b.textContent = Math.round(target * ease).toLocaleString('en-US');
        if (k < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
    cnt.unobserve(e.target);
  }), { threshold: .3 });
  const stats = $('#hero-stats'); if (stats) cnt.observe(stats);
}

/* ================= 第 1 关 ================= */
function initChapters() {
  $('#chapter-list').innerHTML = CHAPTERS.map((c, i) => `<button class="chapter-btn ${i === 0 ? 'active' : ''}" data-i="${i}">
    <span class="ch-time">${c.t}</span><span class="ch-main"><b>${c.ico} ${c.title}</b><span>${c.sub}</span></span></button>`).join('');
  const render = i => {
    const c = CHAPTERS[i];
    $$('.chapter-btn').forEach(b => b.classList.toggle('active', +b.dataset.i === i));
    $('#chapter-detail').innerHTML = `<div class="cd-ico">${c.ico}</div><h3 style="font-size:22px;margin-top:8px">${c.title}</h3>
      <div class="cd-quote">${c.quote}</div><ul class="cd-points">${c.points.map(p => `<li>${p}</li>`).join('')}</ul>
      <div class="cd-transfer">${c.transfer}</div>`;
    award('s1', 20);
  };
  $('#chapter-list').addEventListener('click', e => { const b = e.target.closest('.chapter-btn'); if (b) render(+b.dataset.i); });
  render(0);
}

/* ================= 第 2 关 ================= */
function initLoop() {
  const cx = 350, cy = 350, R = 195;
  const pos = LOOP.map((_, i) => { const a = (-90 + i * 60) * Math.PI / 180; return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), a }; });
  const nodes = LOOP.map((n, i) => {
    const p = pos[i];
    const c = Math.cos(p.a), s = Math.sin(p.a);
    let lx, ly, anchor;
    if (c < -0.3) { lx = p.x - 48; ly = p.y + 5; anchor = 'end'; }
    else if (c > 0.3) { lx = p.x + 48; ly = p.y + 5; anchor = 'start'; }
    else { lx = p.x; ly = p.y + (s < 0 ? -58 : 64); anchor = 'middle'; }
    return `<g class="loop-node" data-i="${i}">
      <circle cx="${p.x}" cy="${p.y}" r="40" fill="${n.color}" stroke="#fff" stroke-width="4"/>
      <text x="${p.x}" y="${p.y - 3}" text-anchor="middle" font-size="23">${n.ico}</text>
      <text x="${p.x}" y="${p.y + 20}" text-anchor="middle" font-size="13" font-weight="900" fill="#fff">${n.n}</text>
      <text x="${lx}" y="${ly}" text-anchor="${anchor}" font-size="13.5" font-weight="900" fill="#172144">${n.title}</text>
    </g>`;
  }).join('');
  $('#loop-svg').innerHTML = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#e6dcc2" stroke-width="3" stroke-dasharray="8 10"/>
    <path d="M ${cx} ${cy - R - 14} l -8 -12 l 16 0 z" fill="#f59e0b"/>${nodes}`;
  const render = i => {
    const n = LOOP[i];
    $('#lc-title').textContent = n.title;
    $('#lc-desc').textContent = n.desc;
    $('#loop-detail').innerHTML = `<h3>${n.ico} ${n.n} ${n.title}</h3><p class="small">${n.desc}</p>
      <div class="ld-row"><b>游戏里</b><span>${n.game}</span></div><div class="ld-row"><b>学习上</b><span>${n.learn}</span></div>`;
    $$('.loop-node').forEach(g => g.style.opacity = +g.dataset.i === i ? '1' : '.78');
    award('s2', 20);
  };
  $('#loop-svg').addEventListener('click', e => { const g = e.target.closest('.loop-node'); if (g) render(+g.dataset.i); });
  $('#char-strip').innerHTML = CHAR_MINI.map(c => `<div class="char-mini"><img src="${c.img}" alt="${c.name}"><b>${c.name}</b><span>${c.trait}</span></div>`).join('');
  $('#entry-grid').innerHTML = ENTRIES.map(e => `<div class="entry-card" style="--ec:${e.color}"><div class="ec-ico">${e.ico}</div><h4>${e.t}</h4><p>${e.p}</p><span class="ec-tag">${e.tag}</span></div>`).join('');
  render(0);
}

/* ================= 第 3 关 ================= */
function initPrinciples() {
  $('#principle-grid').innerHTML = PRINCIPLES.map((p, i) => `<div class="pr-card" style="--pc:${p.color}">
    <span class="pr-num">0${i + 1}</span><div class="pr-ico">${p.ico}</div><h3>${p.t}</h3>
    <div class="pr-video"><b>视频里的设计：</b>${p.v}</div><div class="pr-class"><b>课堂可以这样做：</b>${p.c}</div></div>`).join('');
  // 诊断练习
  let idx = 0;
  function renderDiag() {
    if (idx >= DIAG.length) {
      $('#diag-prog').textContent = '3 / 3 ✓';
      $('#diag-body').innerHTML = `<div style="padding:8px 0"><b style="color:#065f46;font-size:16px">🎉 诊断完成！你已经能识别游戏化设计背后的机制了。</b><p class="small" style="margin-top:4px">接下来亲手跑一遍奖励结算，看看「答对一道题」到底能换来什么。</p><a class="btn btn-primary btn-md diag-next" href="#s4">去第 4 关体验 ↓</a></div>`;
      award('s3', 30); return;
    }
    const d = DIAG[idx];
    $('#diag-prog').textContent = `${idx} / ${DIAG.length}`;
    $('#diag-body').innerHTML = `<div class="diag-q">${idx + 1}. ${d.q}</div><div class="diag-opts">${d.o.map((o, i) => `<button class="diag-opt" data-i="${i}">${LETTERS[i]}. ${o}</button>`).join('')}</div><div class="diag-fb" id="diag-fb"></div>`;
    $$('#diag-body .diag-opt').forEach(btn => btn.addEventListener('click', () => {
      const i = +btn.dataset.i, ok = i === d.a;
      $$('#diag-body .diag-opt').forEach((b, j) => { b.disabled = true; if (j === d.a) b.classList.add('ok'); else if (j === i) b.classList.add('no'); });
      $('#diag-fb').innerHTML = `${ok ? '✅ 判断正确！' : '💡 ' + LETTERS[d.a] + ' 才是答案。'}${d.ex} <button class="btn btn-gold btn-sm diag-next">${idx === DIAG.length - 1 ? '完成诊断 →' : '下一题 →'}</button>`;
      $('.diag-next').onclick = () => { idx++; renderDiag(); };
    }));
  }
  renderDiag();
}

/* ================= 第 4 关：一题体验 ================= */
function initDemo() {
  let qi = 0, t0 = 0, total = 10, done = false, raf = 0, timerId = 0;
  function stop() { cancelAnimationFrame(raf); clearInterval(timerId); done = true; }
  function render() {
    stop(); done = false; const q = DEMO_Q[qi]; t0 = performance.now();
    $('#demo-quiz').innerHTML = `<div class="dq-head"><span class="tag">${q.k}</span><b>试炼神殿 · 一题体验</b>
      <div class="dq-timer"><span>⏱</span><div class="dq-bar"><i id="dq-bar"></i></div><span id="dq-secs">10.0s</span></div></div>
      <div class="dq-body"><div class="dq-sub">答对奖励 <b>150 星币</b> + <b>2 龙粮</b> · 5 秒内答对触发「极速暴击 ×1.5」</div>
      <div class="dq-q">${q.q}</div>
      <div class="dq-opts">${q.o.map((o, i) => `<button class="dq-opt" data-i="${i}"><span class="k">${LETTERS[i]}</span><span>${o}</span></button>`).join('')}</div>
      <div id="dq-fb"></div></div>
      <div class="dq-foot"><span>⚡ 极速暴击：5 秒内答对，奖励 ×1.5 ｜ 小奶龙 Lv.3 加成 +12%</span><button class="btn btn-ghost btn-sm" id="dq-next" style="display:none">换一题 →</button></div>`;
    $$('.dq-opt').forEach(btn => btn.addEventListener('click', () => finish(+btn.dataset.i)));
    function tick() {
      if (done) return;
      const el = (performance.now() - t0) / 1000, rem = Math.max(0, total - el);
      const bar = $('#dq-bar'), secs = $('#dq-secs');
      if (!bar || !secs) return;
      bar.style.width = (rem / total * 100) + '%'; secs.textContent = rem.toFixed(1) + 's';
      if (rem <= 0) { finish(null); return; }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
  }
  function finish(choice) {
    if (done) return; stop();
    const q = DEMO_Q[qi], elapsed = choice == null ? total : (performance.now() - t0) / 1000, correct = choice === q.a, fast = correct && elapsed <= 5;
    $$('.dq-opt').forEach((b, i) => { b.disabled = true; if (i === q.a) b.classList.add('correct'); else if (i === choice) b.classList.add('wrong'); else b.classList.add('dim'); });
    let rows = [];
    if (correct) {
      const base = 150, fastAdd = fast ? Math.round(base * .5) : 0, petAdd = Math.round((base + fastAdd) * .12), sum = base + fastAdd + petAdd;
      rows = [
        `<div class="lg-row">🎉 答对基础奖励 <b>+150 星币</b></div>`,
        `<div class="lg-row ${fast ? '' : 'bad'}">⚡ 极速暴击（${elapsed.toFixed(1)}s） <b>${fast ? '+75 星币（×1.5）' : '未触发，需 ≤5 秒'}</b></div>`,
        `<div class="lg-row">🐉 小奶龙 Lv.3 加成 +12% <b>+${petAdd} 星币</b></div>`,
        `<div class="lg-row total">合计到账 <b>+${sum} 星币</b></div>`,
        `<div class="lg-row">${fast ? '🏰 极速暴击：免费升到【王冠城堡】Lv.2' : '🏠 5 折抢购【王冠城堡】Lv.1'} <b>已拿下</b></div>`,
      ];
      $('#dq-fb').innerHTML = `<div class="dq-fb ok"><b>🎉 回答正确！</b>${fast ? ' <b>⚡ 5 秒极速暴击已触发！</b>' : ''}<br><b>【解析】</b>${q.ex}</div>`;
    } else {
      rows = [
        `<div class="lg-row bad">${choice == null ? '⏰ 时间到，未作答' : '😣 答错了'} <b>0 星币</b></div>`,
        `<div class="lg-row bad">正确答案：${LETTERS[q.a]}. ${q.o[q.a]} <b>已记入错题本</b></div>`,
        `<div class="lg-row">📕 终局模拟卷上会用红笔圈出，并附解析</div>`,
      ];
      $('#dq-fb').innerHTML = `<div class="dq-fb no"><b>😣 ${choice == null ? '时间到！' : '很遗憾，答错了'}</b><br><b>【解析】</b>${q.ex}</div>`;
    }
    $('#demo-ledger-body').innerHTML = rows.join('');
    $('#dq-next').style.display = 'inline-flex';
    $('#dq-next').onclick = () => { qi = (qi + 1) % DEMO_Q.length; render(); };
    award('s4', 30);
  }
  render();
}

/* ================= 第 5 关：报告 ================= */
function initReport() {
  $('#paper-items').innerHTML = PAPER_Q.map((q, i) => {
    const ok = q.pick === q.a;
    return `<div class="pq ${ok ? '' : 'is-wrong'}" data-wrong="${ok ? 0 : 1}">
      <div class="pq-h"><span class="no">第 ${i + 1} 题</span><span class="tag">${q.k}</span><span class="res ${ok ? 'ok' : 'no'}">${ok ? '✓ 正确' : '✗ 错误'}</span></div>
      <div class="pq-t">${q.q}</div>
      <div class="pq-o">${q.o.map((o, j) => `<span class="${j === q.a ? 'ok' : ''} ${j === q.pick && !ok ? 'no' : ''}">${LETTERS[j]}. ${o}${j === q.a ? ' ✓' : ''}${j === q.pick && !ok ? ' ✗' : ''}</span>`).join('')}</div>
      ${ok ? '' : `<div class="pq-wrongline" style="font-size:12.5px;color:#b91c1c;font-weight:800;margin-top:4px">你的作答：<s>${LETTERS[q.pick]}. ${q.o[q.pick]}</s> → 正确答案：<b>${LETTERS[q.a]}. ${q.o[q.a]}</b></div>`}
      <div class="pq-ex"><b>【解析】</b>${q.ex}</div></div>`;
  }).join('');
  $$('.fchip').forEach(btn => btn.addEventListener('click', () => {
    $$('.fchip').forEach(b => b.classList.toggle('active', b === btn));
    $('#paper-items').classList.toggle('only', btn.dataset.f === 'wrong');
    award('s5', 20);
  }));
  // 进步曲线
  const hist = [58, 62, 70, 75], W = 500, H = 180, pl = 38, pr = 18, pt = 18, pb = 28;
  const xs = i => pl + i * (W - pl - pr) / (hist.length - 1), ys = v => pt + (100 - v) * (H - pt - pb) / 100;
  let d = `M ${xs(0)} ${ys(hist[0])}`;
  for (let i = 1; i < hist.length; i++) { const mx = (xs(i - 1) + xs(i)) / 2; d += ` C ${mx} ${ys(hist[i - 1])}, ${mx} ${ys(hist[i])}, ${xs(i)} ${ys(hist[i])}`; }
  const area = `${d} L ${xs(hist.length - 1)} ${H - pb} L ${xs(0)} ${H - pb} Z`;
  $('#curve-svg').innerHTML = `<svg viewBox="0 0 ${W} ${H}">
    <defs><linearGradient id="lgFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f59e0b" stop-opacity=".35"/><stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/></linearGradient></defs>
    <line x1="${pl}" y1="${pt}" x2="${W - pr}" y2="${pt}" stroke="#eee6d2"/><line x1="${pl}" y1="${(pt + H - pb) / 2}" x2="${W - pr}" y2="${(pt + H - pb) / 2}" stroke="#eee6d2" stroke-dasharray="4 5"/>
    <line x1="${pl}" y1="${H - pb}" x2="${W - pr}" y2="${H - pb}" stroke="#ddd2b8"/>
    <text x="${pl - 8}" y="${pt + 4}" font-size="11" fill="#8b7a5c" text-anchor="end">100</text><text x="${pl - 8}" y="${H - pb + 4}" font-size="11" fill="#8b7a5c" text-anchor="end">0</text>
    <path d="${area}" fill="url(#lgFill)"/><path d="${d}" fill="none" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>
    ${hist.map((v, i) => `<circle cx="${xs(i)}" cy="${ys(v)}" r="${i === 3 ? 6 : 4.5}" fill="#f59e0b" stroke="#fff" stroke-width="2.5"/>
      <text x="${xs(i)}" y="${ys(v) - 11}" font-size="12.5" font-weight="900" fill="${i === 3 ? '#ea580c' : '#8a6a28'}" text-anchor="middle">${v}</text>
      <text x="${xs(i)}" y="${H - 8}" font-size="11" fill="#8b7a5c" text-anchor="middle">第 ${i + 1} 局</text>`).join('')}
  </svg>`;
}

/* ================= 第 6 关 ================= */
function initClass() {
  const renderFmt = key => {
    $('#fmt-code').textContent = FORMATS[key];
    $$('#fmt-tabs button').forEach(b => b.classList.toggle('active', b.dataset.fmt === key));
  };
  $('#fmt-tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) renderFmt(b.dataset.fmt); });
  renderFmt('block');
  LS.checklist = Array.isArray(LS.checklist) ? LS.checklist : [];
  function renderCl() {
    $('#cl-items').innerHTML = CHECKLIST.map((t, i) => `<div class="cl-item ${LS.checklist.includes(i) ? 'on' : ''}" data-i="${i}"><span class="cl-box">${LS.checklist.includes(i) ? '✓' : ''}</span><span>${t}</span></div>`).join('');
    $('#cl-count').textContent = `${LS.checklist.length} / ${CHECKLIST.length}`;
    $('#cl-progress').style.width = (LS.checklist.length / CHECKLIST.length * 100) + '%';
    if (LS.checklist.length === CHECKLIST.length) award('s6', 30);
  }
  $('#cl-items').addEventListener('click', e => {
    const it = e.target.closest('.cl-item'); if (!it) return;
    const i = +it.dataset.i, k = LS.checklist.indexOf(i);
    if (k >= 0) LS.checklist.splice(k, 1); else LS.checklist.push(i);
    saveLS(); renderCl();
  });
  renderCl();
}

/* ================= 通关测验 ================= */
function initFinalQuiz() {
  let idx = 0, score = 0;
  function render() {
    if (idx >= FINAL_QUIZ.length) {
      LS.quizBest = Math.max(LS.quizBest, score); saveLS();
      award('quiz', score >= 3 ? 50 : 20);
      const medal = score >= 4 ? '🏆' : score >= 3 ? '🥈' : '🌱';
      const title = score >= 4 ? '游戏化学习设计师' : score >= 3 ? '学习闭环探索者' : '再拆一遍就通啦';
      $('#quiz-shell').innerHTML = `<div class="qz-result"><div class="qz-medal">${medal}</div>
        <h3>${title}</h3><div class="qz-score">${score} / ${FINAL_QUIZ.length}</div>
        <p>${score >= 4 ? '你已经掌握了把「刷题」变成「冒险」的关键机制：内容对得上、反馈够即时、成长看得见、错题能回炉。' : '回看第 2、3、5 关，再试一次；也可以直接打开游戏边玩边对照。'}</p>
        <div class="qz-btns"><button class="btn btn-ghost btn-md" id="qz-retry">🔁 再测一次</button>
          <button class="btn btn-primary btn-md" onclick="window.print()">🖨 保存学习单</button>
          <a class="btn btn-gold btn-md" href="{{LINK_GAME}}" target="_blank" rel="noopener">🎮 打开浮岛大富翁</a></div></div>`;
      $('#qz-retry').onclick = () => { idx = 0; score = 0; render(); };
      if (score >= 4) FX.burst(innerWidth / 2, innerHeight * .42, 120);
      return;
    }
    const q = FINAL_QUIZ[idx];
    $('#quiz-shell').innerHTML = `<div class="qz-prog">${FINAL_QUIZ.map((_, i) => `<i class="${i < idx ? 'ok' : ''}"></i>`).join('')}</div>
      <div class="qz-kicker">第 ${idx + 1} / ${FINAL_QUIZ.length} 题</div><div class="qz-q">${q.q}</div>
      <div class="qz-opts">${q.o.map((o, i) => `<button class="qz-opt" data-i="${i}"><span class="k">${LETTERS[i]}</span><span>${o}</span></button>`).join('')}</div>
      <div id="qz-fb"></div>`;
    $$('.qz-opt').forEach(btn => btn.addEventListener('click', () => {
      const i = +btn.dataset.i, ok = i === q.a;
      if (ok) score++;
      $$('.qz-opt').forEach((b, j) => { b.disabled = true; if (j === q.a) b.classList.add('ok'); else if (j === i) b.classList.add('no'); else b.classList.add('dim'); });
      $$('.qz-prog i')[idx].className = ok ? 'ok' : 'no';
      $('#qz-fb').innerHTML = `<div class="qz-fb"><b>${ok ? '✅ 回答正确！' : '💡 再想想：' + LETTERS[q.a] + ' 才是答案。'}</b>${q.ex}
        <div class="qz-actions"><button class="btn btn-primary btn-md" id="qz-next">${idx === FINAL_QUIZ.length - 1 ? '查看成绩 →' : '下一题 →'}</button></div></div>`;
      $('#qz-next').onclick = () => { idx++; render(); };
    }));
  }
  render();
}

/* ================= 启动 ================= */
document.addEventListener('DOMContentLoaded', () => {
  initNav(); initChapters(); initLoop(); initPrinciples(); initDemo(); initReport(); initClass(); initFinalQuiz();
});
