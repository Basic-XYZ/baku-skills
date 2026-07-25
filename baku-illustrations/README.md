# baku-illustrations

一个用于中文文章、PPT、卡片和报告的中心配图 skill。它参考了开源仓库 [op7418/guizang-material-illustration](https://github.com/op7418/guizang-material-illustration) 的人物、角色和布局方法：主体优先是概念物件、流程、机制模型或图表；人物只作为小型辅助角色，不做个人 IP 主角。

它也保留手绘方向，支持三种可切换模式：

- `handdrawn`：纸面、铅笔、马克笔、手绘线条，默认适合正文配图。
- `handdrawn-3d`：手绘线条加轻微体积和手工模型质感。
- `material-3d`：3D 中心模型布局，加 Baku Workbench 色系、黑色轮廓、暖纸/Field/Ink 材质和 Baku Yellow 主强调。

## 适合做什么

- 为中文正文、博客、知识库、教程、复盘生成配图。
- 先给 shot list，判断哪些段落值得配图。
- 把流程、循环、系统局部、前后对比、分层、机制和数据图变成可读的中心插图。
- 生成带短中文标签的解释图，并控制人物只占小比例。

## 和参考仓库的关系

本 skill 借鉴 [guizang-material-illustration](https://github.com/op7418/guizang-material-illustration) 的核心思路：图片服务内容表达，不承担整页排版；使用安全边距、完整主体、短中文标签、简洁构图和材质化中心模型。

当前版本不保留固定个人头像、程序员个人工作台叙事或任何固定角色 IP。角色只是中性的辅助操作者、观察者或比例尺；色彩默认使用 Baku Design System，避免回到纯白/灰白的通用归藏 studio 观感。

## 安装

```bash
npx skills add https://github.com/Basic-XYZ/baku-skills --skill baku-illustrations
```

## 想做自己的版本

如果你觉得这个配图 skill 好用，可以用同样方法制作个人版本：不要只改名字，而要同时替换视觉系统、角色比例、构图模式、prompt 模板、QA 标准和 README 说明。最小步骤是：

1. 收集 6-12 张你喜欢的风格参考和反例。
2. 写清楚默认画幅、用途、主体类型、角色比例和禁忌。
3. 把 `references/style-dna.md` 改成你的线条、材质、颜色和模式规则。
4. 把 `references/character-system.md` 改成你的角色规则，或明确不使用固定角色。
5. 把 `references/prompt-template.md` 和 `references/qa-checklist.md` 一起改干净，避免旧风格残留。
