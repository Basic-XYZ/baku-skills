# 可选外部 Skill 参考

`baku-coding-discipline` 已内置核心执行规则。本文件只在用户显式点名外部 skill、需要外部专属工具集，或需要核对上游版本时读取。只读 / 方案模式下不要执行安装命令，只能把命令作为建议列出。

## 内置能力与外部增强

- 已内置：`karpathy-guidelines`、`codebase-design`、`domain-modeling`、`tdd`、`diagnose`、`implement`、`review`、`to-spec`、`batch-grill-me`、`grill-with-docs`、`to-tickets`、`improve-codebase-architecture`、`resolving-merge-conflicts`、`handoff` 和通用 Git 护栏。
- `codebase-design`：外部版本提供设计两次等辅助流程；本地版本已内置深模块、接口、seam、adapter、删除测试和测试策略。
- `domain-modeling`：外部版本提供领域模型文件格式；本地版本已内置术语挑战、场景验证、代码对照、CONTEXT.md 和 ADR 门槛。
- `implement`：外部版本提供实现入口；本地版本已内置纵向循环、持续验证和完成后的 review，不自动 commit。
- `to-spec`、`batch-grill-me`、`grill-with-docs`、`to-tickets`：本地版本已内置方案、逐轮决策和 tickets 流程；外部版本只在需要其平台发布或专属工具时叠加。
- `improve-codebase-architecture`：本地版本已内置热点扫描、架构候选、设计两次和用户确认边界；不生成外部 HTML 报告。
- `resolving-merge-conflicts`：本地 Git reference 已内置冲突理解、逐块解决和验证规则。
- `git-guardrails-claude-code`：Claude 专属 hook 保持独立；通用 Git 安全原则已内置。
- `handoff`：本地已内置交接模板、证据、建议 skill、风险和敏感信息脱敏。
- `obsidian-vault`：不进入编码纪律；索引、wikilink、反向链接和知识去重原则归入 `neat-freak`。
- `edit-article`：不进入编码纪律，保持独立。

## 安装来源

- Matt Pocock skills: `https://github.com/mattpocock/skills`
- Karpathy guidelines: `https://github.com/multica-ai/andrej-karpathy-skills`

## skills.sh 风格命令

```bash
npx skills add https://github.com/mattpocock/skills --skill tdd --global --copy
npx skills add https://github.com/mattpocock/skills --skill diagnose --global --copy
npx skills add https://github.com/mattpocock/skills --skill request-refactor-plan --global --copy
npx skills add https://github.com/mattpocock/skills --skill to-spec --global --copy
npx skills add https://github.com/mattpocock/skills --skill batch-grill-me --global --copy
npx skills add https://github.com/mattpocock/skills --skill grill-with-docs --global --copy
npx skills add https://github.com/mattpocock/skills --skill to-tickets --global --copy
npx skills add https://github.com/mattpocock/skills --skill improve-codebase-architecture --global --copy
npx skills add https://github.com/multica-ai/andrej-karpathy-skills --skill karpathy-guidelines --global --copy
```

## 本仓库本地安装器命令

在 `baku-skills` 仓库根目录可使用：

```bash
node ./bin/skills.js add https://github.com/mattpocock/skills --skill tdd --scope global --method copy
node ./bin/skills.js add https://github.com/mattpocock/skills --skill diagnose --scope global --method copy
node ./bin/skills.js add https://github.com/mattpocock/skills --skill request-refactor-plan --scope global --method copy
node ./bin/skills.js add https://github.com/mattpocock/skills --skill to-spec --scope global --method copy
node ./bin/skills.js add https://github.com/mattpocock/skills --skill batch-grill-me --scope global --method copy
node ./bin/skills.js add https://github.com/mattpocock/skills --skill grill-with-docs --scope global --method copy
node ./bin/skills.js add https://github.com/mattpocock/skills --skill to-tickets --scope global --method copy
node ./bin/skills.js add https://github.com/mattpocock/skills --skill improve-codebase-architecture --scope global --method copy
node ./bin/skills.js add https://github.com/multica-ai/andrej-karpathy-skills --skill karpathy-guidelines --scope global --method copy
```

如果所在 Agent 有原生 skill 或 plugin 安装器，优先使用原生安装器。
