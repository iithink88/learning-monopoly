---
name: learning-monopoly
description: 生成、定制与分发「浮岛大富翁」游戏化学习单文件网页（学习版大富翁 + 67 秒视频拆解学习网页）。This skill should be used when the user asks to 打开/运行/定制大富翁学习游戏、上传或制作自定义题库、把教学内容做成答题抢地游戏、生成课堂复习闯关网页、修改棋盘角色或奖励规则，或需要离线单文件 HTML 教学游戏与配套学习课程。支持单选/判断/填空，支持粘贴文本、JSON、TXT、CSV、DOCX、XLSX 题库，全部数据保存在浏览器本地，无需联网或服务器。
agent_created: true
---

# 浮岛大富翁 · 游戏化学习技能

## Overview

把任意学科题库变成一款可离线运行的 3D 浮岛风格大富翁学习游戏，并配套一份「游戏化学习拆解课」网页。两份产物均为自包含单文件 HTML（图片 base64 内嵌、WebAudio 合成音效、无外部依赖），双击即可在浏览器打开，适合课堂大屏、小组对抗或家庭复习。

## When to Use

- 用户要「打开 / 运行 / 玩 / 分享」浮岛大富翁学习版游戏或配套学习网页。
- 用户要为自己的年级、科目、教材版本**批量制作或导入题库**，并用于课堂复习。
- 用户要**定制游戏规则**：角色能力、棋盘地块、租金与升级系数、道具、命运卡、小奶龙成长、极速暴击奖励、回合数。
- 用户要把一段教学视频或知识点**改造成游戏化学习网页 + 互动游戏**。
- 用户要生成可直接打印的带红笔解析模拟卷、错题本与进步曲线。

## Quick Start

1. 直接交付成品：复制 `assets/float-isle-monopoly/01_学习网页_游戏化学习法.html` 与 `02_浮岛大富翁_学习游戏.html` 到用户指定目录。两份文件通过 URL 编码的中文文件名互链，必须放在**同一目录**才能互跳。
2. 需要重新构建或修改源码后打包：执行 `scripts/build_skill.py [输出目录]`。脚本会调用内置 `build.py` 内联 CSS/JS/WebP 素材并输出两份 HTML。
3. 需要一键生成标准题库：执行 `scripts/make_bank.py <输入文件> -o <输出.json>`，再把 JSON 粘贴到游戏「上传自定义题库」弹窗。

## Core Workflows

### 1. 直接运行与体验

- 游戏页支持 1–4 人同屏，可选 AI 对手；准备页两步：角色与对手 → 题库与规则。
- 5 个角色各有差异化能力（答题金币 +10%、开局透视眼镜、升级 -20%、过路费 -15%、起始星币 +150）。
- 28 格浮岛环形棋盘：抢地、升级、租金、同色垄断、限时抢购、道具工坊、答题免租、试炼神殿、星露泉、奶龙山谷、命运卡。
- 每局结束生成模拟卷（红笔标错 + 解析 + 打印）、错题本、历史成绩与进步曲线；全部进度存于 `localStorage`（键 `floatIsleMonopoly_v1`）。

### 2. 定制题库（最常见需求）

- 推荐流程：先按 `references/question-bank-format.md` 准备内容 → 用 `scripts/make_bank.py` 校验并生成 JSON → 在准备页「上传自定义题库」导入。
- 游戏前端原生支持：标准题块、一行一题（竖线/制表符）、JSON、TXT、CSV、DOCX、XLSX；DOCX/XLSX 通过 ZIP + `DecompressionStream('deflate-raw')` 解析，无第三方库。
- 题型：单选、判断、填空；填空题支持多答案，用 `|` 分隔（如 `H2O|H₂O`）。
- 内置 4 套七年级示例题（信息科技 / 数学 / 语文 / 英语，共 72 题），定义在 `assets/float-isle-monopoly/src/game/data.js` 的 `BUILTIN_BANKS`；直接替换该常量即可更换内置题库。

### 3. 修改玩法与视觉

所有源码位于 `assets/float-isle-monopoly/src/`，改完必须重新执行 `scripts/build_skill.py` 才会反映到成品 HTML：

| 文件 | 职责 |
|---|---|
| `src/game/data.js` | 角色 `CHARS`、28 格棋盘 `BOARD`、地产分组 `GROUPS`、道具、命运卡 `CHANCE_CARDS`、奶龙等级 `PET_LEVELS`、内置题库 `BUILTIN_BANKS` |
| `src/game/engine.js` | 存档、题库解析、WebAudio 音效、租金/升级/垄断计算、错题记录 |
| `src/game/ui.js` | 舞台缩放、答题弹窗、回合状态机、结算模拟卷与打印 |
| `src/game/style.css` | 1600×900 固定舞台、棋盘、弹窗、打印样式 |
| `src/learn/index.html` / `main.js` / `style.css` | 7 关游戏化学习拆解课、XP 存档与进度曲线 |
| `assets/opt/*.webp` | 浮岛背景、5 个角色、小奶龙素材（重建脚本 `build.py` 自动转 base64） |

关键机制与课堂落地流程见 `references/game-mechanics.md`。

### 4. 验证改动

内置 5 个 Playwright 测试脚本（`assets/float-isle-monopoly/tools/`），覆盖首页冒烟、完整自动对局、全弹窗画廊、题库解析与 DOCX/XLSX 上传、学习网页全交互与双向跳转。使用带 Playwright 的 Python 解释器运行，例如：

```bash
python tools/shot.py
python tools/play.py
python tools/gallery.py
python tools/test_upload.py
python tools/test_learn.py
```

测试脚本默认调用系统 Chrome（`C:\Program Files\Google\Chrome\Application\chrome.exe`）；换机时如路径不同，修改脚本中的 `executable_path` 或改用 Playwright 自带 Chromium。

## Notes / Pitfalls

- 两个 HTML 必须放在同一目录，且不要重命名，否则 `{{LINK_LEARN}}` / `{{LINK_GAME}}` 生成的互链会失效；`build.py` 已对中文文件名做 URL 编码。
- 题库、错题、成绩与 XP 存在浏览器 `localStorage`，更换浏览器或清理缓存会丢失；需要长期保存可用「打印模拟卷」或导出题库 JSON。
- 游戏为完全离线单文件，**不含任何 API Key、外链 CDN 或统计脚本**；分享给他人前无需脱敏额外信息。
- 修改 `{{FILE:...}}` / `{{A:...}}` 占位符时保持 `assets/opt/` 下同名 WebP 文件存在，否则 `build.py` 会报文件缺失。
- 避免重新打包时把 `.work/`、`.git/` 或 API 凭据一起打进分享包。
