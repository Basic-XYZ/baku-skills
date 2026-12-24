<div align="center">

**中文** · [English](./README.en.md)

# Baku Skills

#### 我自己在真实工作流里跑过、觉得值得留下的 Agent Skills

[![License](https://img.shields.io/badge/License-MIT-3B82F6?style=for-the-badge)](./LICENSE)
[![Skills](https://img.shields.io/badge/Skills-6-10B981?style=for-the-badge)](#skills)
[![skills.sh](https://skills.sh/b/Basic-XYZ/baku-skills)](https://skills.sh/Basic-XYZ/baku-skills)
[![AgentSkills](https://img.shields.io/badge/AgentSkills-Standard-8B5CF6?style=for-the-badge)](https://agentskills.io)

![Codex](https://img.shields.io/badge/Codex-Skill-10B981?style=flat-square&logo=openai&logoColor=white)
![Claude Code](https://img.shields.io/badge/Claude_Code-Skill-D97706?style=flat-square&logo=anthropic&logoColor=white)
![OpenCode](https://img.shields.io/badge/OpenCode-Skill-3B82F6?style=flat-square)
![OpenClaw](https://img.shields.io/badge/OpenClaw-Skill-8B5CF6?style=flat-square)

</div>

都是我自己做事时真的需要，整理成 `SKILL.md` 之后能反复用上的东西。这个仓库不追求数量，主要放两类 skill：一种是能直接帮我完成具体任务的，一种是能约束 Agent 工作方式、减少返工的。

这里的每个 Skill 都是 Agent 可以直接加载的结构化指令集，按 [Agent Skills](https://agentskills.io) 的目录习惯组织。Claude Code、Codex、OpenCode、OpenClaw 这类支持 `SKILL.md` 的工具都可以按目录安装。

关键词：`agent-skills`、`codex-skills`、`claude-code-skills`、`coding-agent`、`ai-agents`、`skills.sh`。

---

## 目录

| 名字 | 一句话 | 入口 |
|---|---|---|
| [**baku-coding-discipline（编码纪律）**](#baku-coding-discipline编码纪律) | 写代码、修 bug、重构、审查时先收束目标和验证标准，避免 AI 乱猜和过度设计 | [SKILL.md](./baku-coding-discipline/SKILL.md) |
| [**Baku-leader-global（任务书）**](#baku-leader-global任务书) | 对齐需求、编写或修改 Agent 任务书、验收交付成果 | [SKILL.md](./Baku-leader-global/SKILL.md) |
| [**baku-design-system（Baku 设计系统）**](#baku-design-systembaku-设计系统) | 用 Baku 的品牌 DNA 构建 HTML 页面、图文卡片和个人虚拟形象 | [SKILL.md](./baku-design-system/SKILL.md) |
| [**baku-illustrations（Baku 正文配图）**](#baku-illustrationsbaku-正文配图) | 为中文文章生成 Baku 个人风格的正文配图和 shot list | [SKILL.md](./baku-illustrations/SKILL.md) |
| [**baku-mind-cleaner（思路整理）**](#baku-mind-cleaner思路整理) | 把混乱需求、事项和依赖拆成分类、优先级和一个可立刻执行的小动作 | [SKILL.md](./baku-mind-cleaner/SKILL.md) |
| [**baku-cognitive-expander（认知拓展）**](#baku-cognitive-expander认知拓展) | 结合最近发展区与探索预算，主动发现认知盲区并生成带 3 道检验题的拓展文章 | [SKILL.md](./baku-cognitive-expander/SKILL.md) |

---

## 安装方式

对外安装方式使用 [skills.sh](https://www.skills.sh/) 的命令形态：

```bash
# 交互选择要安装的 skill
npx skills add https://github.com/Basic-XYZ/baku-skills

# 精确安装单个 skill
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-coding-discipline
npx skills add https://github.com/Basic-XYZ/baku-skills --skill Baku-leader-global
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-design-system
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-illustrations
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-mind-cleaner
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-cognitive-expander
```

不带 `--skill` 时，安装器会让你选择要安装的 skill。带 `--skill` 时，会精确安装指定目录，比如 `baku-design-system` 或 `baku-coding-discipline`。

在 Claude Code、Codex、OpenCode、OpenClaw 等支持 Skill 的 Agent 里，也可以直接说：

```text
帮我安装这个 skill：https://github.com/Basic-XYZ/baku-skills/tree/main/<skill-name>
```

---

## Skills

<a id="skills"></a>

<table>
<tr><td>

### baku-coding-discipline（编码纪律）

> *"先把目标、假设和验证标准讲清楚，再写最少的代码。"*

这个 skill 用于设计接口、实现跨模块功能、修复缺陷、重构、优化性能和审查代码。它会按任务选读设计与边界、验证与评审或 Git 协作指南。纯文案和不改变行为的机械编辑不触发。

**为什么需要它**

AI 写代码最常见的问题不是不会写，而是顺着有缺陷的前提盲目叠补丁、单边改协议却只拿自造 mock 验证、用粗糙布尔状态制造分支迷宫，或者留下静默吞错兜底。这个 skill 把这些工程不变量前置到编码全链路，同时按需加载精简参考，控制上下文开销。

**它会把任务分到几类**

- 只读 / 方案：要求先分析、只排查、给方案时不改任何代码
- 缺陷 / 性能诊断：先建立复现或测量基线定根因，禁止未明根因加保护性分支或盲目重试
- 功能 / 行为变更：先定公共接口与状态边界，按可验证行为切片推进
- 重构 / 边界收敛：特征测试保护下小步迁移，收尾彻底清理旧路径
- 代码审查：按「需求契约 × 结构与失败语义」两轴分级输出问题

**怎么触发**

```text
修这个 bug，但别越改越复杂
先排查原因给方案，不要改代码
帮我 review 这次改动
评估并收敛这个热点模块的边界
```

**适合放在哪里**

它适合做跨仓库通用的全局 skill，也适合复制进项目 `.agents/skills` 与团队代码一起维护。

→ [SKILL.md](./baku-coding-discipline/SKILL.md) · [接口与边界设计](./baku-coding-discipline/references/design-and-boundaries.md) · [复现验证与审查](./baku-coding-discipline/references/verification-and-review.md) · [Git 与提交卫生](./baku-coding-discipline/references/git-hygiene.md)

</td></tr>
</table>

<table>
<tr><td>

### Baku-leader-global（任务书）

> *"把一句话的想法，变成 agent 能独立跑完的任务书。"*

要求先对齐时，它会复述目标、限制和完成标准，等你确认。需要交接时，它会把核实过的事实、授权边界和验收条件写成不超过 4000 字符的 `/goal` 任务书。已有任务要求执行时，直接按授权范围开工；只要求验收时，只读核对交付证据。

→ [SKILL.md](./Baku-leader-global/SKILL.md)

</td></tr>
</table>

<table>
<tr><td>

### baku-mind-cleaner（思路整理）

> *"先把脑子里的东西分出来，再只抓一个能立刻开始的小动作。"*

这个 skill 用来处理需求和事项太多、思路很乱、不知道先做什么的状态。它不做完整项目管理，也不接管代码实现或调试任务；它先接住用户的杂乱输入，再把内容分成可行动、需澄清、等待依赖、项目块、噪音/担忧和可暂缓项，最后推荐一个 5-30 分钟内能推进的下一步。

**它会做什么**

- 把一大段杂乱描述拆成可行动、需澄清、等待依赖和可暂缓项
- 按紧急性、重要性、阻塞性、能量匹配和完成成本判断优先级
- 找出最值得先动的一件事
- 给出动作、原因、完成标准和预计时间
- 在用户明确要求导出时，输出结构化待办 JSON

**怎么触发**

```text
我脑子很乱，不知道先做什么
帮我把这些事整理成待办
我卡住了，帮我拆一下下一步
把这段话整理成优先级和行动清单
```

→ [SKILL.md](./baku-mind-cleaner/SKILL.md)

</td></tr>
</table>

<table>
<tr><td>

### baku-cognitive-expander（认知拓展）

> *"背景跟人走、不跟单个 Agent 走；顺着最近发展区持续发现真正改变判断的盲区。"*

这个 skill 把「近况采集、统一学习档案、ZPD 教学决策」拆成三层。它内置零依赖只读脚本，按本机白名单从 Orca、Codex、Claude Code、Antigravity、Mira、本地笔记、Git 仓库及未来新 Agent 聚合近期独立活动，过滤噪音并反查反证后生成拓展文章；每篇按 `lesson_id` 冻结 3 道迁移检验题到中性档案目录（默认 `~/.baku-cognitive-expander/`，支持重定向到个人知识库），支持跨 Agent 批改、幂等计分与延迟无提示迁移掌握判定。

**它会做什么**

- 用 `scripts/harvest_context.py` 安全采集跨工具近期独立判断信号（7→30 天自适应、跨源去重、密钥脱敏、≤ 4 KiB 预算与覆盖缺口报告）
- 用 `scripts/learning_state.py` 维护独立于宿主的学习档案、概念级难度游标、`lesson_id` 冻结判准与到期复习队列
- 严守读写分权：查看档案严格只读，未授权不写文件、不扫凭据与原始混合日志
- 每篇只推进一个核心判断，附带“主张→来源→原文位置→支持程度”引用契约与 Q1 辨析 / Q2 换域迁移 / Q3 单条件翻转三题
- 即时 3/3 进入 `awaiting_transfer` 待复习，通过延迟无提示迁移后才标记 `mastered`

**怎么触发**

```text
结合我最近的跨工具近况，写一篇今天的认知拓展文章
这是我对上次 3 个检验题的回答：1... 2... 3...
只读查看我的认知拓展档案和到期复习队列
把我的探索偏好调成多看产品定价和组织决策，少看纯算法
```

→ [SKILL.md](./baku-cognitive-expander/SKILL.md) · [ZPD 选题与检验细则](./baku-cognitive-expander/references/zpd-method.md) · [跨 Agent 采集协议](./baku-cognitive-expander/references/context-sources.md) · [统一学习档案](./baku-cognitive-expander/references/learning-log.md)

</td></tr>
</table>

<table>
<tr><td>

### baku-design-system（Baku 设计系统）

> *"把颜色、字体、页面模板和虚拟形象收束成同一个人的视觉语言。"*

这个 skill 是 Baku/Basic-XYZ 的个人品牌设计系统。它复刻了 `esther-design-system` 的工作方式：先读品牌 DNA，再按场景选择教程页、landing、App 工具或图文卡片模板，最后用 checklist 验收；但默认颜色、字体、气质关键词和头像都换成 Baku 自己的方向。

**它会做什么**

- 用 `brand-dna.md` 统一颜色、字体、气质关键词、禁忌和头像规则
- 从 HTML 模板开始生成教程页、landing page、App 型工具界面和图文卡片
- 通过场景参考文件约束布局、组件和自检标准
- 使用 `assets/avatar.jpg` 作为兼容默认头像，并从 `assets/avatars/` 多头像库里按场景选择合适的个人 IP 形象

**怎么触发**

```text
用 Baku 的视觉风格做一个 landing page
把这篇文章转成图文卡片
设计一下我的个人虚拟形象
调整 baku-design-system 的 brand-dna.md
```

→ [SKILL.md](./baku-design-system/SKILL.md) · [Brand DNA](./baku-design-system/brand-dna.md) · [头像库](./baku-design-system/assets/avatars)

</td></tr>
</table>

<table>
<tr><td>

### baku-illustrations（Baku 正文配图）

> *"把文章里的判断、流程和证据链，画成像 Baku 工作台上长出来的正文配图。"*

这个 skill 面向中文文章、博客、知识库、教程和复盘的正文配图。它借鉴 `ian-xiaohei-illustrations` 的结构，但 Baku 版本把角色、颜色、线条质感、prompt 模板和 QA 标准全部换成了自己的个人风格。

**它会做什么**

- 先读文章，找出真正值得配图的认知锚点，而不是平均配图
- 输出 1-9 张 shot list，说明放置位置、核心意思、构图类型和中文标注
- 生成 16:9 横版暖纸手绘正文配图
- 使用 Baku 个人 IP 参与核心动作，表达证据链、流程、系统局部、前后对比和方法分层
- 用 `prompt-template.md` 组织单张配图的提示词

**怎么触发**

```text
用 Baku 风格给这篇文章出一组配图建议
帮我生成 3 张正文配图
把这段工程复盘画成 Baku 工作台风格插图
我也想做自己的插图 skill，参考 baku-illustrations 怎么改
```

→ [SKILL.md](./baku-illustrations/SKILL.md) · [风格 DNA](./baku-illustrations/references/style-dna.md) · [提示词模板](./baku-illustrations/references/prompt-template.md)

</td></tr>
</table>

---

## 仓库结构

这个仓库参考 `khazix-skills` 的 flat layout：每个 skill 占一个顶层目录，分组信息由 `skills.sh.json` 维护。

```text
baku-skills/
├── baku-coding-discipline/
│   ├── SKILL.md
│   ├── references/
│   └── scripts/
├── Baku-leader-global/
│   ├── SKILL.md
│   └── references/
├── baku-design-system/
│   ├── SKILL.md
│   ├── brand-dna.md
│   ├── agents/
│   ├── assets/
│   └── references/
├── baku-illustrations/
│   ├── SKILL.md
│   ├── README.md
│   ├── agents/
│   ├── assets/
│   └── references/
├── baku-mind-cleaner/
│   └── SKILL.md
├── baku-cognitive-expander/
│   ├── SKILL.md
│   ├── README.md
│   ├── agents/
│   ├── references/
│   ├── scripts/
│   └── tests/
├── README.md
├── README.en.md
├── LICENSE
└── skills.sh.json
```

新增 skill 时，目录和 frontmatter `name` 默认使用 `baku-` 前缀，`Baku-leader-global` 是命名例外。不要把多个 skill 混在一个目录里，也不要把整个仓库包装成一个 skill。

---

## 关于

这个仓库是我的个人 skill 仓库。标准很简单：本地真实用过，能节省重复劳动，或者能明显减少 Agent 做错事的概率，才放进来。

如果要发布到 GitHub，建议保持每个 skill 的 `SKILL.md` 可独立阅读，根 README 只负责索引、安装和说明边界。

---

<div align="center">

[MIT License](./LICENSE) · 自由使用 / 修改 / 再分发

</div>
