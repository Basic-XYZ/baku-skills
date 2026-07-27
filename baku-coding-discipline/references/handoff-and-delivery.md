# 交接与交付状态

这份 reference 内置 `handoff` 的核心能力，用于任务中断、跨 Agent 继续、用户要求交接，或当前工作已经产生明确但未完成的下一步。普通小修改不需要专门创建交接文档，最终回复即可承载状态。

## 交接位置

交接文档默认写入项目根目录的 `.baku-coding-discipline/handoffs/`，不直接写入项目根目录，避免把一次性会话状态混进产品代码或正式文档。若项目规则明确规定了更严格的位置，遵守项目规则。

创建前先检查 `.baku-coding-discipline/` 中已有的 spec、plan、ticket、ADR、issue、commit、diff 和日志，引用它们，不重复复制全文。

## 交接内容

交接必须区分事实、判断和待决事项：

- **Suggested skills**：下一位执行者需要的 skill，以及为什么需要；
- **目标**：用户要求的行为和明确非目标；
- **当前状态**：已完成、进行中、未开始；
- **改动范围**：涉及的模块、接口和未触碰的相关区域；
- **证据**：测试、命令、复现结果、日志或 review 结论；
- **决策**：已经确认的方案、被放弃的方案和原因；
- **下一步**：按依赖顺序列出下一项可执行动作；
- **风险**：未验证项、环境限制、兼容债和用户需要确认的事项；
- **工作区事实**：仓库根目录、分支、worktree、未提交改动和临时产物；
- **外部引用**：spec、ticket、issue、PR、commit 或报告的路径和 URL。

## 交接模板

```md
# Handoff: <task>

## Suggested skills
- `<skill>` — <reason>

## Goal and scope
- Goal: <what the user needs>
- Out of scope: <what is intentionally unchanged>

## Current state
- Done: <verified work>
- In progress: <active work>
- Not started: <remaining work>

## Evidence
- <command / test / log / review result>

## Decisions
- Accepted: <decision and reason>
- Rejected: <alternative and reason>

## Next step
1. <next executable action>

## Risks and pending decisions
- <risk or explicit user decision>

## Workspace
- Root: <repository root>
- Branch / worktree: <verified git facts>
- Uncommitted changes: <verified list>
```

## 交接边界

- 不把推测写成已验证事实；
- 不重复已有 README、spec、ADR、issue 或 diff 中的完整结论；
- 不把敏感信息、token、私有配置或无授权绝对路径写入交接内容；
- 不为了交接顺手提交、push、删除、清理或修改产品代码；
- 有用户未确认的删除、发布、提交或架构改造时，明确标成待决；
- 下一位执行者必须重新读取当前代码和 Git 状态，交接文本不能替代验证。
