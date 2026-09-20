# Runtime 产物目录

## 唯一落点

项目运行期产生的中间产物，统一放在项目根目录：

```text
<project-root>/.baku-coding-discipline/
```

禁止把以下内容直接放在项目根目录：

- `PLAN.md`
- `SPEC.md`
- `TODO.md`
- `IMPLEMENTATION-NOTES.md`
- 临时诊断脚本、日志、报告、截图或快照；
- ticket 草案、grill 记录、handoff 文档和架构复盘报告。

项目根目录只保留项目正式代码、正式文档和项目既有约定允许的文件。

## 分组目录

按产物类型分组，按需创建，不为没有使用的类型预先创建空目录：

```text
.baku-coding-discipline/
├── specs/          # spec、需求澄清和验收口径
├── plans/          # 方案、重构计划和实施计划
├── tickets/        # ticket 草案、依赖关系和验收清单
├── grill/          # 逐轮决策记录和设计树
├── architecture/  # 架构复盘、候选和对比报告
├── handoffs/       # 跨 Agent 或中断交接
├── diagnostics/    # 复现脚本、诊断日志和一次性证据
├── reports/        # 只读审查和验证报告
└── tmp/            # 可删除的短期中间文件
```

文件名使用稳定的任务 slug，必要时加 `YYYYMMDD`，例如：

```text
.baku-coding-discipline/specs/20260727-order-retry.md
.baku-coding-discipline/plans/20260727-order-retry.md
.baku-coding-discipline/architecture/order-intake-review.md
```

## 生命周期

1. 开始写入前确认项目根目录；Git 项目使用 `git rev-parse --show-toplevel`，不要用当前 shell 目录猜。
2. 只有确实需要产物时才创建 `.baku-coding-discipline/` 和对应分组目录。
3. 在最终回复、交接或报告中引用产物的绝对路径或相对项目根路径。
4. 产物是否提交由项目规则和用户决定；不要自动修改 `.gitignore`，也不要自动删除未确认的产物。
5. 完成任务时检查是否有重复、过期或无主产物；删除候选交给用户确认，仍有效的内容合并到正式文档后再处理。

## 硬边界

- 不因工具默认要求就把产物写到根目录、`/tmp` 或 `.scratch`；如果工具只能输出到临时位置，完成后将需要保留的结果转入对应分组。
- 不在该目录保存 token、密钥、密码、个人隐私或完整私有配置。
- 不把 `.baku-coding-discipline/` 里的中间状态误当成正式项目文档；正式文档同步使用 `neat-freak`，不可用时遵守主 skill 的内置文档同步流程。
- 任何需要外部发布、删除、清理或提交的动作，仍需要独立授权。
