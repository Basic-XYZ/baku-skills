# Git 与 Worktree 护栏

## 适用范围

当任务涉及提交、push、分支、worktree、未提交改动、远端同步、回滚、stash、rebase、merge，或用户问“当前在哪个分支 / 会提交到哪里 / 是否可以推送”时使用。

目标不是教 Git 全量知识，而是避免 Agent 在错误目录、错误分支或错误 worktree 上提交和推送。

## 目录

- [只读核对](#只读核对)
- [Worktree 判断](#worktree-判断)
- [提交前门禁](#提交前门禁)
- [Push 前门禁](#push-前门禁)
- [禁止行为](#禁止行为)
- [汇报格式](#汇报格式)

## 只读核对

在任何提交、推送、合并或切分支前，先执行只读核对：

```bash
git status --short --branch
git branch --show-current
git branch -vv
git remote -v
git worktree list
```

按需补充：

```bash
git log --oneline --decorate -5
git diff --stat
git diff --cached --stat
```

如果当前目录不是用户指定项目、分支为空、处于 detached HEAD，或 `git worktree list` 显示多个相关工作树，先报告事实再继续，不要猜。

## Worktree 判断

遇到 worktree 时，必须区分四件事：

| 问题 | 核对方式 | 说明 |
| --- | --- | --- |
| 当前目录属于哪个仓库 | `git rev-parse --show-toplevel` | 不用 `pwd` 猜项目身份 |
| 当前工作树绑定哪个分支 | `git branch --show-current` 和 `git branch -vv` | commit 会落到当前分支 |
| 这个工作树从哪里来的 | `git worktree list` | 只能说明绑定关系，不能证明业务意图 |
| 远端是否已同步 | `git status --short --branch` | ahead / behind 决定是否需要同步 |

如果用户问“这里改完会提交到哪个分支”，直接回答当前分支和 upstream；如果没有 upstream，说明没有远端追踪分支。

## 提交前门禁

提交前必须做到：

1. 用 `git status --short` 列出准备提交的文件。
2. 用 `git diff --stat` 和必要的 `git diff -- <file>` 确认改动只覆盖用户请求。
3. 忽略无关未提交改动，除非用户明确要求一起提交。
4. 如果同一文件混有无关改动，先说明风险；必要时使用精确 `git add <file>` 或交互式拆分，但不要丢弃用户改动。
5. 提交信息描述结果，不描述过程；一个 commit 只表达一个可回滚意图。

推荐提交信息：

```text
Add coding discipline git worktree guardrails
```

如果项目要求 Conventional Commits，可以使用：

```text
docs(skill): add git worktree guardrails
```

## Push 前门禁

push 前必须确认：

- 当前分支名；
- upstream / 目标远端；
- 本地是否 ahead / behind；
- 最近提交是否就是本次预期提交；
- 是否存在未提交改动。

最小核对：

```bash
git status --short --branch
git log --oneline --decorate -3
```

如果 HTTPS push / fetch 不稳定，而仓库已有 SSH 远端可用，可以使用显式 SSH URL；不要改远端配置，除非用户明确要求。

## 禁止行为

除非用户明确要求，并且已经说明影响范围，不要执行：

- `git reset --hard`
- `git checkout -- <path>`
- `git clean -fd`
- `git push --force`
- `git rebase`
- `git merge`
- 删除 worktree、删除分支或改 remote URL

如果需要撤销自己的刚刚改动，优先用可审查的反向补丁；不要顺手恢复用户原本的未提交内容。

## 汇报格式

涉及 Git / worktree 的最终回复至少包含：

- 当前仓库根目录；
- 当前分支和 upstream；
- 提交哈希或未提交原因；
- push 是否完成；
- 工作区是否干净；
- 没有处理的无关改动。
