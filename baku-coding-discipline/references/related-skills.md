# 相关 Skill 安装参考

这个文件只在需要安装、核对或解释相关 skill 时读取。只读 / 方案模式下不要执行安装命令，只能把命令作为建议列出。

## 相关 Skill

- `karpathy-guidelines`：编码底线纪律，覆盖先思考、简单优先、外科手术式修改和目标驱动验证。
- `codebase-design`：模块、接口、深度、seam、adapter、leverage、locality 和删除测试；吸收其编码与架构判断，不要求使用完整外部流程。
- `domain-modeling`：统一领域术语、识别模糊概念、验证领域边界；吸收其命名、数据模型和文档一致性规则。
- `tdd` 或 `mattpocock-skills:tdd`：功能和行为变更的测试驱动循环。
- `diagnose` 或 `mattpocock-skills:diagnose`：故障和性能回归的诊断循环。
- `implement`：小步实现、持续验证和完成后的代码审查；吸收其执行节奏，不吸收自动提交。
- `request-refactor-plan` 或 `mattpocock-skills:request-refactor-plan`：大范围重构的计划拆分。
- `review` 或 `mattpocock-skills:review`：分支、PR、diff 和 AI 生成代码审查。
- `to-spec`：复杂需求在进入实现前整理问题、目标行为、实现决策、测试决策和非目标；只读模式下只生成本地方案，不发布 issue。
- `batch-grill-me`：存在关键未决设计决策时逐轮确认；只在用户要求或确实需要时使用，不进入普通编码主链路。
- `grill-with-docs`：需要把领域术语、约束和设计决策一起确认时使用；仅作为方案模式的可选增强。
- `to-tickets`：把已确认的 spec 或计划拆成可独立验证的纵向 tickets，并声明阻塞关系；只读模式下只输出草案。
- `improve-codebase-architecture`：代码改动完成后扫描架构摩擦并提出改进候选；只报告问题、原因、方案和收益，不自动实施。
- `resolving-merge-conflicts`：冲突解决和验证；吸收通用 Git 行为，具体 skill 按需叠加。
- `git-guardrails-claude-code`：Claude 专属 hook 不吸收；通用的提交、分支和 worktree 安全原则由本 skill 内置。
- `handoff`：中断或跨 Agent 交接时的状态、证据、风险和下一步；按需叠加。
- `obsidian-vault`：不进入编码纪律；其索引、wikilink、反向链接和知识去重原则已归入 `neat-freak`。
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
