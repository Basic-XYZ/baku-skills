# baku-cognitive-expander

Agent 无关的个人认知拓展 Skill：结合维果茨基「最近发展区（ZPD）」、跨工具近期活动聚合与统一学习档案，帮你持续发现“不知道自己该问什么”的认知盲区，并通过延迟迁移复测验证真正掌握。

## 为什么不只是一个 Prompt

- **背景跟人走，不跟单个 Agent 走**：内置零依赖只读脚本 `scripts/harvest_context.py`，按本机白名单从 Orca、Codex、Claude Code、Antigravity、Mira、本地笔记、Git 仓库以及未来任意新 Agent（`sanitized_jsonl`）聚合近期独立活动信号，自动跨源去重、脱敏并严控 ≤ 4 KiB 预算。
- **跨 Agent 批改不串题**：每篇文章按 `lesson_id` 冻结题干、唯一答案与干扰项误解到统一档案（默认 `~/.baku-cognitive-expander/`，支持通过 `config.json` 重定向到个人知识库）。你在 Codex 读文章，转身在 Claude Code 里答 `1A 2B 3C` 也能精准匹配判准且幂等计分。
- **即时答对不等于掌握**：当场 3/3 只进入 `awaiting_transfer`（待 7 天后无提示新场景迁移复测），通过延迟迁移才标记 `mastered`；难度游标按单个概念/领域维护。
- **读写严格分权**：查看档案零写入；配置白名单外绝不静默扫描主目录或凭据文件。

## 目录结构

```text
baku-cognitive-expander/
├── SKILL.md
├── README.md
├── agents/
│   └── openai.yaml
├── references/
│   ├── zpd-method.md         # 独立判断蒸馏、候选证据结构、Q1/Q2/Q3 硬标准与引用契约
│   ├── context-sources.md    # 跨 Agent 白名单采集、本机重定向与未来新工具接入协议
│   └── learning-log.md       # 统一学习档案结构、状态机、lesson_id 绑定与幂等契约
├── scripts/
│   ├── harvest_context.py    # 零依赖只读跨工具近况采集脚本
│   └── learning_state.py     # 零依赖统一学习档案与状态机管理脚本
└── tests/
    ├── test_harvest.py       # 安全拦截、脱敏、去重、窗口扩展与字节上限测试
    └── test_learning_state.py # 只读零写入、重定向、防串题、幂等计分与延迟掌握测试
```

## 快速开始

```bash
# 1. 安装 Skill
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-cognitive-expander

# 2. 只读探测本机可用工具（不读取任何内容）
python3 -B scripts/harvest_context.py --discover

# 3. 确认后生成默认白名单与档案目录（默认 ~/.baku-cognitive-expander/）
python3 -B scripts/harvest_context.py --init-sources
python3 -B scripts/learning_state.py init
```

如需将学习档案放到自己的知识库（如 Obsidian），在本机 `~/.baku-cognitive-expander/config.json` 中设置 `"data_dir"` 即可，所有 Agent 自动共享同一份档案。

## 校验测试

```bash
python3 -B -m unittest discover -s tests -v
```
