# 🏝️ 浮岛大富翁 · 游戏化学习技能（learning-monopoly）

把任意学科题库变成一款**离线可玩的学习版 3D 大富翁**，并配套一份**游戏化学习拆解课网页**。两份成品都是自包含单文件 HTML：图片以 base64 内嵌、音效由 WebAudio 合成、无外链 CDN、无后端、无需联网，双击即可在浏览器打开。

> 由一段 67 秒《大富翁教学游戏》宣传视频拆解重构而来，面向中学课堂复习、小组对抗与家庭练习。

---

## 一、给朋友：最简单用法（不装技能也能玩）

1. 下载本仓库（或桌面分享包）中的两个 HTML 文件：
   - `01_学习网页_游戏化学习法.html` —— 7 关交互拆解课（视频时间轴、学习闭环、设计原理、奖励账本、模拟卷样例、课堂流程、通关测验）
   - `02_浮岛大富翁_学习游戏.html` —— 学习版大富翁游戏
2. **把两个文件放在同一个文件夹**，双击 `02_浮岛大富翁_学习游戏.html` 即可开始。
3. 想先看方法，双击 `01_学习网页_游戏化学习法.html`，页面里有按钮一键跳到游戏。

> 浏览器进度、自定义题库与错题本保存在本机 `localStorage`；换浏览器或清理缓存会清空，重要试卷请用结算页「打印模拟卷」留档。

---

## 二、安装为 WorkBuddy 技能

### 方式 A：解压 ZIP 安装（推荐给朋友）

1. 下载 `learning-monopoly.zip`。
2. 解压后把整个 `learning-monopoly/` 文件夹复制到：
   - Windows：`C:\Users\<你的用户名>\.workbuddy\skills\`
   - macOS / Linux：`~/.workbuddy/skills/`
3. 重启 WorkBuddy，对话中说「打开浮岛大富翁学习游戏」或「帮我把这份题库做成大富翁游戏」即可触发。

### 方式 B：从 GitHub 克隆安装

```bash
git clone https://github.com/iithink88/learning-monopoly.git ~/.workbuddy/skills/learning-monopoly
```

若目录已存在，先删除旧目录再克隆，或直接用 `git pull` 更新。

### 方式 C：项目级共享

把 `learning-monopoly/` 放到某项目的 `.workbuddy/skills/` 下，仅在该项目内生效，适合教研组共享。

---

## 三、游戏能做什么

| 模块 | 说明 |
|---|---|
| 28 格浮岛棋盘 | 抢地、升级、租金、同色垄断、过路费、破产判定 |
| 5 个角色 | 星野 / 露娜 / 阿岚 / 小北 / 米娅，各有差异化能力 |
| 对局模式 | 1–4 人同屏、AI 对手、自定义昵称 |
| 答题机制 | 买地、抢道具、答题免租、试炼神殿均需答题；5 秒内答对触发「极速暴击 ×1.5」 |
| 成长系统 | 6 种道具、14 张命运卡、小奶龙 5 阶成长（金币加成最高 +25%） |
| 自定义题库 | 粘贴文本 / JSON / TXT / CSV / Word(.docx) / Excel(.xlsx)，无第三方库解析 |
| 内置题库 | 信息科技、数学、语文、英语七年级共 72 道示例题 |
| 学习反馈 | 错题本、历史成绩、进步曲线、终局模拟卷（红笔标错 + 解析 + 打印） |

---

## 四、自制题库（3 种格式）

### 标准题块
```
1. 【网络安全】下列做法符合网络安全要求的是？
A. 把账号密码告诉网友
B. 所有网站都用同一个简单密码
C. 定期更新系统补丁，不随意点击陌生链接
D. 连接陌生免费 WiFi 进行网银支付
答案：C
解析：及时打补丁、不点陌生链接是良好习惯。

2. 【地球运动】地球自转方向是自西向东。
答案：对

3. 【化学式】水的化学式是？
答案：H2O|H₂O
```

### 一行一题（竖线 / Excel 制表符）
```
题干 | 选项A | 选项B | 选项C | 选项D | 答案 | 解析
太阳从哪边升起？ | 东 | 西 | 南 | 北 | A | 东方升起
地球是圆的。 | 对 | 自西向东自转产生昼夜交替
```

### JSON
```json
{"questions": [
  {"q": "水的化学式是？", "answer": "H2O|H₂O", "explain": "两个氢原子一个氧原子", "k": "化学式"},
  {"q": "【地球运动】地球自转方向是自西向东。", "answer": "对"}
]}
```

在准备页点「上传自定义题库」导入即可。完整规范见 [`references/question-bank-format.md`](references/question-bank-format.md)。

也可以用脚本预处理并校验：

```bash
python scripts/make_bank.py 我的题目.txt -o 我的题库.json
python scripts/build_skill.py 输出目录
```

---

## 五、二次开发

```
learning-monopoly/
├── SKILL.md                     # WorkBuddy 技能说明与工作流
├── README.md                    # 本说明
├── scripts/
│   ├── build_skill.py           # 一键重建两个单文件 HTML 到指定目录
│   └── make_bank.py             # 题库格式校验 / 转 JSON
├── references/
│   ├── question-bank-format.md  # 题库格式规范
│   └── game-mechanics.md        # 玩法机制、经济参数与课堂流程
└── assets/float-isle-monopoly/
    ├── 01_学习网页_游戏化学习法.html   # 已构建成品
    ├── 02_浮岛大富翁_学习游戏.html     # 已构建成品
    ├── build.py                 # 内联 CSS/JS/WebP 的打包脚本
    ├── src/game/                # data.js / engine.js / ui.js / style.css / index.html
    ├── src/learn/               # index.html / main.js / style.css
    ├── assets/opt/*.webp        # 浮岛背景、5 角色、小奶龙
    └── tools/*.py               # 5 个 Playwright 自动化测试
```

修改源码后执行 `python scripts/build_skill.py <输出目录>` 重新打包。两个 HTML 必须放在同一目录，且保持文件名不变，以保留互跳链接。

---

## 六、隐私与许可

- 完全离线运行，**不收集任何数据、不含 API Key、不请求外部网络**。
- 代码与文档按 MIT 许可发布；AI 生成的插画素材按所用生成服务条款使用。
- 所有测试脚本仅用于本地开发验证，分享时无需运行。
