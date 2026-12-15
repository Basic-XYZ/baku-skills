# baku-coding-discipline

通用、语言无关、框架无关的 AI 软件工程与编码纪律 Skill。

从真实入口检查正常、失败和并发行为，按任务选择设计、验证和 Git 指南。适用于 Java、Python、Node.js、H5、React 等技术栈，优先采用仓库原生的框架能力与约定。

## 设计与验收

- 先定位状态所有者、依赖方向、外部契约和事务边界，再按实际变化选择框架与设计模式。
- 兼顾旧数据、并发重试、部分失败、恢复与可观测性。改动应能从公开入口验证。
- 性能优化先定位瓶颈，在相同负载下报告前后测量和资源代价。审查按严重度报告行为证据与触发条件。
- 用户当前指令、项目门禁和全局授权决定操作边界。纯审查只读，已授权的常规 Git 操作无需重复确认。

## 目录结构

```text
.
├── SKILL.md
├── references/
│   ├── design-and-boundaries.md    # 框架选择、模式取舍、一致性、运行时与安全重构
│   ├── verification-and-review.md  # 故障证据、性能测量、风险验证与两轴审查
│   └── git-hygiene.md              # 分支/Worktree 核对、冲突处理、原子提交与敏感资产拦截
└── scripts/
    ├── check_code_complexity.py    # 跨语言文件/函数体量、圈复杂度与嵌套深度预警脚本
    └── validate.py                 # Skill 包结构、双向引用与敏感信息自检脚本
```

`SKILL.md` 是轻量主入口，覆盖任务路由与完成标准；`references/` 仅在对应场景按需读取，避免浪费上下文注意力。

## 安装

全局安装（推荐用于日常跨仓库开发）：

```bash
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-coding-discipline --global --copy
```

项目级安装（用于团队固定版本随仓库维护）：

```bash
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-coding-discipline --project --copy
```

也可直接复制或软链到 `~/.agents/skills/baku-coding-discipline` 或 `~/.codex/skills/baku-coding-discipline`。

## 工具校验

校验当前 Skill 包结构、链接对称性与密钥安全：

```bash
python3 scripts/validate.py
```

扫描目标代码库的复杂度与职责混杂热点信号（零第三方依赖）：

```bash
python3 scripts/check_code_complexity.py /path/to/project
```

## 许可证

MIT
