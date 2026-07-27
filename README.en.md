<div align="center">

[中文](./README.md) · **English**

# Baku Skills

#### Personal Agent Skills extracted from real workflows

[![License](https://img.shields.io/badge/License-MIT-3B82F6?style=for-the-badge)](./LICENSE)
[![Skills](https://img.shields.io/badge/Skills-7-10B981?style=for-the-badge)](#skills)
[![AgentSkills](https://img.shields.io/badge/AgentSkills-Standard-8B5CF6?style=for-the-badge)](https://agentskills.io)

</div>

This repository follows a flat skill layout similar to `khazix-skills`: each skill lives in a top-level directory and owns its `SKILL.md`, `references/`, `scripts/`, or `examples/`.

## Skills

| Name | Summary |
|---|---|
| [**baku-coding-discipline**](./baku-coding-discipline/SKILL.md) | Engineering discipline for coding, debugging, refactoring, review, and AI-generated code |
| [**Baku-leader-global**](./Baku-leader-global/SKILL.md) | Turn a one-line idea into a self-contained task brief for an AI agent |
| [**baku-design-system**](./baku-design-system/SKILL.md) | Build Baku-branded HTML pages, social cards, and a personal virtual avatar |
| [**baku-illustrations**](./baku-illustrations/SKILL.md) | Generate Baku-style Chinese article illustrations and shot lists |
| [**baku-mind-cleaner**](./baku-mind-cleaner/SKILL.md) | Turn messy requests, tasks, and dependencies into categories, priorities, and one immediate next action |
| [**baku-skill-manager**](./baku-skill-manager/SKILL.md) | Adopt, link, update, merge, and safely remove global Agent Skills |
| [**codex-history-recovery**](./codex-history-recovery/SKILL.md) | Recover Codex Desktop local history visibility after account, API, provider, or model switches |

## Install

Use the [skills.sh](https://www.skills.sh/) command shape:

```bash
# Choose a skill interactively
npx skills add https://github.com/Basic-XYZ/baku-skills

# Install one skill directly
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-coding-discipline
npx skills add https://github.com/Basic-XYZ/baku-skills --skill Baku-leader-global
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-design-system
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-illustrations
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-mind-cleaner
```

Ask an agent that supports `SKILL.md` to install a skill directory:

```text
Install this skill: https://github.com/Basic-XYZ/baku-skills/tree/main/baku-coding-discipline
```

After using the official installer, ask `baku-skill-manager` to adopt the existing global install:

```bash
# Enable the local manager CLI once from this repository
npm link

skills adopt --skill <skill-name> --source <owner/repo>
skills check <skill-name>
skills update <skill-name>
```

The manager keeps the canonical files in `~/.agents/skills`, links Codex and Claude Code from
`~/.codex/skills` and `~/.claude/skills`, and preserves local edits during three-way updates.

Run `skills serve` for the local dashboard at `127.0.0.1:43127` by default (override with `--port`).
It sorts skills by usage reconstructed from local Codex
session events, groups them by capability sorted by each group's last-60-day usage, shows the
last-60-day count and GitHub/local source, and
exposes confirmed update/remove actions. The dashboard also supports group filtering, name
search, group/source filtering, group renaming, expanding/collapsing groups, batch sync for already-bound cloud Skills, and initializing
cloud sources for local Skills through skills.sh. Codex usage sync and cloud batch operations return
immediately and run as background jobs; their status resumes after a dashboard reload. Run `skills usage sync` to read structured Skill events from
`~/.codex/sessions` and `~/.codex/archived_sessions` into the manager usage log. Historical manual
manager events are retained for auditability but are excluded from usage counts; the dashboard never
infers usage from file access times.
Codex's profile page reports account-level analytics, so its popular-skill numbers may differ from the
locally reconstructable session events.

## Layout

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
├── baku-skill-manager/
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

For new skills, keep one top-level directory per skill and use the `baku-` prefix for both the directory and frontmatter `name`. `Baku-leader-global` and `codex-history-recovery` are confirmed naming exceptions.
