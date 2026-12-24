# 统一学习档案与跨端状态机

## 目录

- [一、存储位置与目录结构](#一存储位置与目录结构)
- [二、读写分权命令表](#二读写分权命令表)
- [三、概念级 ZPD 状态机与延迟掌握](#三概念级-zpd-状态机与延迟掌握)
- [四、跨 Agent 判题绑定与防串题](#四跨-agent-判题绑定与防串题)
- [五、去重键与复习共存规则](#五去重键与复习共存规则)
- [六、纯对话 / 只读沙盒降级格式](#六纯对话--只读沙盒降级格式)

---

## 一、存储位置与目录结构

默认落在独立于任何单一 Agent 的中性目录 `~/.baku-cognitive-expander/`（支持 `BAKU_COGNITIVE_HOME`、`--data-dir` 以及 `~/.baku-cognitive-expander/config.json` 中的 `data_dir` 重定向到个人知识库）：

```text
<data_dir>/
├── profile.json            # 用户长期目标、已掌握领域、排除方向、文章选题软偏好
├── events.jsonl            # 追加式学习事件流（幂等事实源）
├── lessons/
│   └── <lesson_id>.json    # 每篇文章的概念定位、冻结题干、选项、唯一答案与误解映射
├── state.json              # 可随时重建的概念状态、待答列表、到期复习与去重键索引
└── OVERVIEW.md             # 写入时自动派生的只读总览（方便人类直读，请勿手改状态）
```

为什么用 JSON/JSONL 而非单个 Markdown 表格作为事实源：多个 Agent 可能并发读写、跨会话回填成绩；`learning_state.py` 通过 `fcntl.flock` 文件锁 + 临时文件原子替换（`os.replace`）保证并发安全，再自动派生人类可读的 `OVERVIEW.md`。

---

## 二、读写分权命令表

| 命令 | 权限 | 说明 |
|---|---|---|
| `python3 -B scripts/learning_state.py status` | **严格只读** | 查看初始化状态、偏好、概念表、待答课程与到期复习；**不建目录、不写锁、零磁盘变更** |
| `python3 -B scripts/learning_state.py match-lesson [--lesson-id <id>]` | **严格只读** | 跨 Agent 批改前匹配待答课程及冻结判准 |
| `python3 -B scripts/learning_state.py check-dedup --concept-id ... --objective ... --difficulty ...` | **严格只读** | 检查候选主题是否与已学目标重复 |
| `python3 -B scripts/learning_state.py init` | 写入 | 显式初始化档案目录 |
| `python3 -B scripts/learning_state.py set-profile --file <json\|->` | 写入 | 更新目标、已掌握领域、排除方向、选题软偏好 |
| `python3 -B scripts/learning_state.py publish-lesson --file <json\|->` | 写入 | 冻结课程与 3 道检验题判准，校验缺漏后落盘 |
| `python3 -B scripts/learning_state.py record-grade --file <json\|->` | 写入 | 按 `submission_key` 幂等记录批改结果并更新状态机 |
| `python3 -B scripts/learning_state.py rebuild` | 写入 | 从 `lessons/` 与 `events.jsonl` 重建 `state.json` 和 `OVERVIEW.md` |

> **铁律**：目录存在不代表允许写入；只读查询和只读沙盒中严禁调用任何写入命令。

---

## 三、概念级 ZPD 状态机与延迟掌握

难度游标（`bridge` / `standard` / `advanced`）与掌握阶段按**单个 `concept_id`** 维护，不搞全局一刀切：

```text
exposed（已发文章未作答）
  ├── immediate 0–1/3 ──▶ needs_prerequisite（难度回退到 bridge，2 天后补前置）
  ├── immediate 2/3   ──▶ immediate_understood（4 天后换场景巩固）
  └── immediate 3/3   ──▶ awaiting_transfer（7 天后无提示新场景迁移复测，绝不直接毕业）
                             ├── delayed_transfer 通过 ──▶ mastered（难度升一档，30 天后远期回访）
                             └── delayed_transfer 失败 ──▶ awaiting_transfer / needs_prerequisite
```

---

## 四、跨 Agent 判题绑定与防串题

场景：用户在 Codex 里读完文章 `20261224-causal-selection-bias-a1b2`，隔天在 Claude Code 里回复 `1A，2...，3...`。

1. Claude Code 调用只读 `match-lesson`：
   - 仅 1 篇待答 → 返回 `status: "matched"` 及完整冻结题干、选项、唯一答案与干扰项误解；
   - 多篇待答且未指定 `lesson_id` → 返回 `status: "ambiguous"` 与候选清单，**只问用户一次对应哪篇**，绝不瞎猜串题。
2. 批改完成后调用 `record-grade`，传入确定性 `submission_key`（脚本也会自动按 `lesson_id + mode + results` 生成幂等键）；即使两个 Agent 重复提交同一份批改，第二次返回 `duplicate: true` 且不重复计分。

---

## 五、去重键与复习共存规则

去重键定义为：

```text
concept_id :: learning_objective :: difficulty
```

- **阻止的重复**：同一概念、同一学习目标、同一难度的换壳重讲。
- **允许的递进**：同一概念换新领域做延迟迁移测试、针对真实误解补前置（`bridge`）、或从基础原理升维到机制边界（`advanced`）。

---

## 六、纯对话 / 只读沙盒降级格式

当运行环境无法读写本地档案或用户尚未初始化档案时：

- 生成文章后，在末尾附一行紧凑标识（含 `lesson_id`、核心概念与 3 题编号），便于跨对话承接；
- 批改作答后，输出紧凑摘要供用户留存：

```text
[认知拓展记录] lesson_id:<id>｜concept:<concept_id>｜模式:<immediate/delayed_transfer>｜结果:<X/3>｜误解:<1 句话>｜下次建议:<阶段 + 方向>
```
