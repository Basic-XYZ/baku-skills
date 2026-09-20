# 编码纪律

`baku-coding-discipline` 是一个面向 Codex 风格 Agent 的工程纪律 skill，用来让软件改动保持小、可验证、可审查。它会在实现前把编码任务路由到最轻合适流程：微小修改、行为变更、故障诊断、重构或审查。

这个 skill 有意保持流程化。它不会往你的代码库里引入框架；它约束 Agent 如何思考、编辑、验证和汇报。

Spec、Grill、Tickets、深模块设计、领域建模、实现验证、架构复盘、交接和冲突处理等核心规则已经内置在本包的 `references/` 中。Matt Pocock skills 和 Karpathy 风格编码准则只作为可选增强；未安装时不影响本包执行。

它还轻量吸收了 Loom 这类 workflow harness 的 delivery guard 思想：Agent 必须跟踪当前权威来源、证据和停止条件。这个 skill 不创建状态目录，也不引入独立协议运行时；这些护栏保留在 Agent 的执行纪律和最终汇报里。

## 适用场景

当 Agent 被要求做这些事时使用：

- 实现功能或行为变更
- 修 bug、回归、失败测试或性能问题
- 审查分支、PR、diff 或 AI 生成补丁
- 识别静默 fallback、catch-all、弱测试、假实现和调试日志误删等 AI 编码反模式
- 规划或执行重构
- 约束编码规范、命名、注释和公共接口可维护性
- 设计多模块需求、模块边界、稳定性和扩展点
- 代码变更后判断并同步受影响的项目文档
- 将 spec、plan、ticket、诊断、架构报告和 handoff 等运行期产物统一放入 `.baku-coding-discipline/`
- 提交、push、分支归属、worktree 和远端同步前的安全核对
- 先研究、只排查、先方案、不要执行的只读任务
- UI、前端实现、原型、视觉还原或设计系统相关编码任务
- 降低复杂度，避免推测性过度设计

对于错别字或一行配置这类小改，skill 允许压缩流程：做最小改动，并运行最便宜的相关检查。

## 强制约束

- 编辑前明确目标、非目标、假设和成功标准。
- 用户要求只读或先方案时，禁止改代码、跑有副作用命令或顺手修复。
- 猜测前先读相关代码、测试和项目规范。
- 为任务选择一个主模式。
- 新增模块或改变职责、契约和依赖时说明边界；普通局部修改不强制画图，不按行数、文件数或 Bean 数量决定拆分。
- 存在多种算法、外部实现或扩展变体时，评估 Strategy、Policy、State Machine、Adapter、Registry 和 Factory；禁止为炫技套模式。
- 涉及外部依赖时检查超时、重试、幂等、并发、事务、部分失败、回滚和兼容策略。
- 主流程不得写成混合校验、I/O、转换和副作用的流水账。
- 代码、配置、SQL、接口、状态或用户可见行为变更后，必须判断是否影响 README、接口契约、架构说明、运行手册或交接文档。
- 如果项目文档受影响，优先使用 `neat-freak` 做最小必要同步；不可用时按主 skill 内置文档流程执行。如果无影响，简述检查范围和理由。
- 涉及提交、push、worktree 或分支归属时，先确认仓库根目录、当前分支、upstream、工作区状态和提交范围。
- 先读取本包的内置 reference；只有用户显式点名、需要外部专属工具集或要求与上游流程一致时，才叠加外部 skill。
- 优先用满足可观察行为的最小实现。
- 每一行改动都能追溯到用户请求或验证需要。
- 用最快的相关测试、类型检查、lint、fixture 或手动检查验证。
- 当当前模式已经有明确可运行的下一步时，不停在进度总结。
- 清楚汇报改动、涉及文件和验证结果。

## 安装

推荐的 Codex 全局安装方式：

```bash
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-coding-discipline --global --copy
```

上面的命令使用 [skills.sh](https://www.skills.sh/) 的安装方式，会把 skill 安装到 `~/.agents/skills/baku-coding-discipline`。

### 全局 Skill 还是项目 Skill

如果你希望所有仓库都使用同一套工程纪律，使用全局 skill。这是个人编码工作流的推荐默认值。

如果某个仓库或团队希望固定准确版本，并让规则和代码一起 review，就使用项目 skill。此时按你的 Agent 运行时规则，把 skill 安装或复制到项目内的 skill 目录。

项目内 Codex 安装：

```bash
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-coding-discipline --project --copy
```

这会安装到当前工作目录的 `./.agents/skills/baku-coding-discipline`。

如果要按 Claude Code 的目录组织安装：

```bash
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-coding-discipline --agent claude-code --global --copy
```

### 安装位置

如果运行时允许选择目标目录，安装到下面其中一个位置：

- `~/.agents/skills/baku-coding-discipline`：供读取 `.agents/skills` 的 Agent 使用。
- `~/.codex/skills/baku-coding-discipline`：供读取 `.codex/skills` 的 Codex 配置使用。
- 项目内 skill 目录：当规则需要跟随某个仓库一起维护时使用。

如果你的 Claude Code 环境不支持 installer 命令或这个 skill 格式，可以手动复制：

```bash
mkdir -p ~/.agents/skills
cp -R /path/to/baku-coding-discipline ~/.agents/skills/baku-coding-discipline
```

也可以保留一个源码 checkout，然后软链过去：

```bash
mkdir -p ~/.agents/skills
ln -s /path/to/baku-coding-discipline ~/.agents/skills/baku-coding-discipline
```

安装新 skill 后，重启 Codex，让下一次会话能发现它。

## 仓库结构

```text
.
├── SKILL.md
├── references/
│   ├── ai-coding-antipatterns.md
│   ├── code-style.md
│   ├── code-quality-review.md
│   ├── frontend-ui-work.md
│   ├── deep-module-design.md
│   ├── domain-modeling.md
│   ├── implementation-loop.md
│   ├── plan-spec-and-grill.md
│   ├── architecture-improvement-review.md
│   ├── handoff-and-delivery.md
│   ├── runtime-artifacts.md
│   ├── architecture-patterns.md
│   ├── module-boundary-design.md
│   ├── reliability-checklist.md
│   ├── readability-review.md
│   ├── git-worktree-guardrails.md
│   ├── maturity-checklist.md
│   ├── related-skills.md
│   └── mode-routing.md
└── scripts/
    ├── check_code_complexity.py
    └── validate.py
```

`SKILL.md` 是入口。`references/` 放更长的路由规则、代码质量审查和成熟度门禁，Agent 只有在任务需要时再加载。

非微小代码改动完成主行为验证后，使用 `references/code-quality-review.md` 做一次提交前质量审查。它会单独检查正确性、职责、契约、失败处理、测试质量、可读性和交付状态；它不把架构候选自动变成重构，也不把推送或部署当成运行验证。

质量检查按风险触发：转换检查字段、精度和输入副作用；查询检查 N+1、分页和无界读取；异步检查重复、乱序和终态；资源检查释放及取消传播。纯重构用前后均通过的特征测试保护行为。最终 diff 默认由当前 Agent 单独复核，不自动委派，不强制输出整套状态标签或架构候选。

## 校验

运行轻量仓库检查：

```bash
python3 scripts/validate.py
```

脚本会检查必需文件、skill frontmatter、本地 Markdown 链接、关键协议段落和明显的疑似密钥。

检查业务源码的文件、类、方法和复杂度信号：

```bash
python3 scripts/check_code_complexity.py /path/to/project --strict
```

按项目实际情况排除生成代码、模板和工具脚本；这个脚本是复杂度预警，不替代职责和模块边界审查。

## 设计说明

这个 skill 刻意保守：

- 偏向小 diff，而不是大范围改写。
- 把测试和反馈循环当成实现的一部分，而不是收尾清理。
- 只有当前代码库真的能受益时才添加抽象。
- 成功标准薄弱或含糊时，先澄清。

## 许可证

MIT
