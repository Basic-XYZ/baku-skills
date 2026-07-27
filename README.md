<div align="center">

**中文** · [English](./README.en.md)

# Baku Skills

#### 我自己在真实工作流里跑过、觉得值得留下的 Agent Skills

[![License](https://img.shields.io/badge/License-MIT-3B82F6?style=for-the-badge)](./LICENSE)
[![Skills](https://img.shields.io/badge/Skills-7-10B981?style=for-the-badge)](#skills)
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
| [**Baku-leader-global（任务书）**](#baku-leader-global任务书) | 把一句话想法拆成可直接交给 agent 执行的目标任务书 | [SKILL.md](./Baku-leader-global/SKILL.md) |
| [**baku-design-system（Baku 设计系统）**](#baku-design-systembaku-设计系统) | 用 Baku 的品牌 DNA 构建 HTML 页面、图文卡片和个人虚拟形象 | [SKILL.md](./baku-design-system/SKILL.md) |
| [**baku-illustrations（Baku 正文配图）**](#baku-illustrationsbaku-正文配图) | 为中文文章生成 Baku 个人风格的正文配图和 shot list | [SKILL.md](./baku-illustrations/SKILL.md) |
| [**baku-mind-cleaner（思路整理）**](#baku-mind-cleaner思路整理) | 把混乱需求、事项和依赖拆成分类、优先级和一个可立刻执行的小动作 | [SKILL.md](./baku-mind-cleaner/SKILL.md) |
| [**baku-skill-manager（Skill 管理）**](#baku-skill-manager-skill-管理) | 统一认领、更新、三方合并、软链接和卸载全局 Agent Skill | [SKILL.md](./baku-skill-manager/SKILL.md) |
| [**codex-history-recovery（Codex 历史恢复）**](#codex-history-recoverycodex-历史恢复) | 切换账号、API 或 provider 后，检查和恢复 Codex Desktop 本地历史可见性 | [SKILL.md](./codex-history-recovery/SKILL.md) |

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
npx skills add https://github.com/Basic-XYZ/baku-skills --skill codex-history-recovery
```

不带 `--skill` 时，安装器会让你选择要安装的 skill。带 `--skill` 时，会精确安装指定目录，比如 `baku-design-system` 或 `baku-coding-discipline`。

在 Claude Code、Codex、OpenCode、OpenClaw 等支持 Skill 的 Agent 里，也可以直接说：

```text
帮我安装这个 skill：https://github.com/Basic-XYZ/baku-skills/tree/main/<skill-name>
```

## 全局 Skill 管理

官方 `npx skills add` 仍然可以作为安装入口。安装完成后，让 Codex 使用 `baku-skill-manager` 认领现有目录：

```bash
# 在本仓库本地启用 manager CLI（只需执行一次）
npm link

# 认领官方安装的现有 Skill；默认整理为 .agents 真实目录 + Codex 软链接
skills adopt --skill <skill-name>

# 如果需要纳入上游更新，显式提供来源
skills adopt --skill <skill-name> --source <owner/repo>

# 检查和预览更新
skills status <skill-name>
skills check <skill-name>
skills diff <skill-name>

# 更新会保留本地改动；批量更新必须显式 --all
skills update <skill-name>
skills update --all

# 挂载到 Claude Code
skills link <skill-name> --agent claude

# 启动本地 Skill 管理页面
skills serve

# 从 Codex 本地会话导入结构化 Skill 使用记录（幂等）
skills usage sync
```

manager 只管理用户目录下的全局 Skill：

```text
~/.agents/skills       # 唯一真实安装目录
~/.codex/skills        # Codex 软链接
~/.claude/skills       # Claude Code 软链接
~/.agents/.manager     # registry、source cache、session 和备份
```

更新不会无脑覆盖本地修改。manager 会保存本地 commit，尝试三方合并；冲突会保留可恢复 session。卸载前会备份本地改动，默认删除所有 Agent 链接和 canonical 安装；备份需要手动清理。

`skills serve` 会启动绑定 `127.0.0.1:43127` 的本地管理页面（可用 `--port` 覆盖）：Skill 按 Codex 本地会话中的累计使用次数降序排列，分组按组内最近 60 天使用次数降序排列，并显示 GitHub/local 来源；页面支持按名称、分组和 local/remote 来源筛选，可修改分组名称、展开/收起分组、批量同步已绑定云端 Skill，以及通过 skills.sh 为本地 Skill 初始化云端来源。更新、批量操作和移除各需确认一次。Codex 使用记录同步、云端批量同步和云端初始化均立即返回并在后台任务中执行，页面刷新后会自动恢复任务状态。`skills usage sync` 会只读扫描 `~/.codex/sessions` 和 `~/.codex/archived_sessions`，导入结构化 Skill 触发事件，不用文件访问时间推断。历史 Manager 手动事件不会计入展示统计。

Codex 个人资料页中的热门 Skill 数字属于账户级分析口径，可能与本地可解析的会话事件不同，manager 不会把两种口径混在一起。

初始化扫描会排除 `.DS_Store`、`.agents`、`.claude`、`.packages`、`.playwright` 和 `.system`，避免把安装器和运行时目录误认成 Skill。

---

## Skills

<a id="skills"></a>

<table>
<tr><td>

### baku-skill-manager（Skill 管理）

> *"只维护一份真实 Skill，让多个 Agent 共享同一个可审计版本。"*

这个 skill 是全局 Skill manager 的自然语言入口。它把官方安装后的目录认领到 `~/.agents/skills`，将 Codex 和 Claude Code 的目录改成软链接，并通过本机 registry/source cache 记录来源、commit、本地改动和更新 session。

它不会猜测未知来源，也不会静默覆盖本地修改。没有准确 GitHub 来源的 Skill 只能作为 `local-only` 管理；确认来源后才允许检查和更新。

→ [SKILL.md](./baku-skill-manager/SKILL.md)

</td></tr>
</table>

<table>
<tr><td>

### baku-coding-discipline（编码纪律）

> *"先把目标、假设和验证标准讲清楚，再写最少的代码。"*

这个 skill 是写代码、修 bug、重构和 review 时的工程纪律入口。它不替项目做架构决策，也不引入框架；它约束 Agent 在动手前先理解上下文、选择最轻的执行模式，并在结束前交代验证结果。

它会优先解析相关 skill：已安装的 Matt Pocock / Karpathy 系列能力可以叠加使用；未安装但运行时支持安装时，应主动安装缺失 skill；不能安装时，则使用本 skill 内置的 TDD、诊断、重构和 review 流程继续执行。

**为什么需要它**

AI 写代码最常见的问题不是不会写，而是太容易默默假设、顺手重构、加过度抽象、改到无关文件，最后还没有一个明确的验收标准。这个 skill 把这些风险前置到流程里，让每一行改动都能追溯到用户请求或验证需要。

**它会把任务分到几类**

- Tiny Edit：错别字、明显一行配置、小文案，直接最小改动
- Feature / Behavior Change：新增行为，先定义可观察结果和验证路径
- Bug / Performance Regression：先复现和定位，再修复和补回归检查
- Refactor / Architecture Change：先确认收益、范围和回滚边界
- Review：先列风险和问题，再给摘要

**怎么触发**

```text
修这个 bug，但别越改越复杂
帮我 review 这次改动
按 TDD 加这个行为
先做一个小范围重构方案
```

**适合放在哪里**

它适合做全局 skill，因为几乎每个代码仓库都能用；也适合复制进项目 `.agents/skills`，让团队把这套工作纪律和项目代码一起维护。

→ [SKILL.md](./baku-coding-discipline/SKILL.md) · [模式路由](./baku-coding-discipline/references/mode-routing.md) · [模块边界](./baku-coding-discipline/references/module-boundary-design.md) · [设计模式](./baku-coding-discipline/references/architecture-patterns.md) · [稳定性清单](./baku-coding-discipline/references/reliability-checklist.md) · [成熟度清单](./baku-coding-discipline/references/maturity-checklist.md)

</td></tr>
</table>

<table>
<tr><td>

### Baku-leader-global（任务书）

> *"把一句话的想法，变成 agent 能独立跑完的任务书。"*

这个 skill 用于调研、拆解和编写可直接交给目标模式执行的任务书。它会先实测代码库与环境，必要时联网调研，再集中处理最多 5 个真正会改变任务书的问题，最后产出不超过 4000 字符、包含边界、验收、防作弊和断点续跑机制的 `/goal` 文本。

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
- 用 `personal-style-skill-guide.md` 说明别人如何把它复刻成自己的个人风格插图 skill

**怎么触发**

```text
用 Baku 风格给这篇文章出一组配图建议
帮我生成 3 张正文配图
把这段工程复盘画成 Baku 工作台风格插图
我也想做自己的插图 skill，参考 baku-illustrations 怎么改
```

→ [SKILL.md](./baku-illustrations/SKILL.md) · [风格 DNA](./baku-illustrations/references/style-dna.md) · [复刻指南](./baku-illustrations/references/personal-style-skill-guide.md)

</td></tr>
</table>

<table>
<tr><td>

### codex-history-recovery（Codex 历史恢复）

> *"历史不是没了，很多时候只是 provider / model 元数据不一致，侧边栏把它过滤掉了。"*

这个 skill 用来处理 Codex Desktop 本地历史记录的恢复和归档清理。它的核心判断是：`state_5.sqlite` 只是索引 / 缓存，很多线程元数据还会从 `rollout-*.jsonl` 重建，所以修复不能只改 SQLite。

**它会做什么**

- 只读检查 `~/.codex/state_5.sqlite`、active / archived rollout 文件和 provider / model 元数据
- dry-run 预览 provider / model 同步，不直接写入
- 同步 SQLite `threads` 表和 rollout JSONL 里的 `session_meta` / `turn_context`
- 修复恢复后旧线程显示成“刚刚”的时间问题
- 预览和删除 archived 历史记录，并自动创建回滚备份
- 从脚本生成的 SQLite / JSONL 备份中恢复

**边界很重要**

它不打印密钥、token、`.env` 或对话正文；不默认修改历史记录的 `cwd`；不删除 active history。涉及写入或归档删除时，必须先 dry-run，并优先让用户关闭 Codex Desktop 后再 apply。

**怎么触发**

```text
切换 API 后 Codex 历史没了
帮我看看 Codex Desktop 旧聊天还在不在
恢复一下 Codex 历史的 provider
删除归档里的 Codex 历史记录，先 dry-run
```

→ [SKILL.md](./codex-history-recovery/SKILL.md) · [README](./codex-history-recovery/README.md)

</td></tr>
</table>

---

## 仓库结构

这个仓库参考 `khazix-skills` 的 flat layout：一个 skill 一个顶层目录，根目录只放说明、许可证和安装器。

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
├── codex-history-recovery/
│   ├── SKILL.md
│   ├── README.md
│   ├── agents/
│   └── scripts/
├── bin/
│   └── skills.js
├── README.md
├── README.en.md
├── LICENSE
└── package.json
```

新增 skill 时，优先保持这个结构。新增目录和 frontmatter `name` 默认使用 `baku-` 前缀；`Baku-leader-global` 和 `codex-history-recovery` 是已确认的命名例外。不要把多个 skill 混在一个目录里，也不要把整个仓库包装成一个 skill。

---

## 关于

这个仓库是我的个人 skill 仓库。标准很简单：本地真实用过，能节省重复劳动，或者能明显减少 Agent 做错事的概率，才放进来。

如果要发布到 GitHub，建议保持每个 skill 的 `SKILL.md` 可独立阅读，根 README 只负责索引、安装和说明边界。

---

<div align="center">

[MIT License](./LICENSE) · 自由使用 / 修改 / 再分发

</div>
