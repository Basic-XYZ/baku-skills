# Prompt Template

每张图单独生成。先选择构图模式和渲染模式，再填模板。不要把多张图拼在一张里。

## Base Shell

```text
Use case: stylized-concept
Asset type: {16:9 / wide horizontal 1.9:1 / 1:1} labeled supporting illustration for {article / PPT / report / social card / documentation}.

Primary request:
{用英文清楚描述这张图的概念、机制、流程、图表或场景隐喻。主角必须是概念物件、流程关系、图表、机制模型或文本场景，不是人物。}

Visual mode:
{handdrawn / handdrawn-3d / material-3d}

Chinese labels:
Add {3-5} short Simplified Chinese labels as clean horizontal callouts inside the illustration: "{标签1}", "{标签2}", "{标签3}", "{标签4}", "{可选标签5}". Place each label near the matching object; keep labels large, high-contrast, readable, and away from edges. No other text.

Style/medium:
{粘贴对应 mode snippet}

Composition/framing:
Use a {构图模式：cycle / pipeline / hub-and-spoke / before-after / layer stack / data-first scene / scientific mechanism / text scene}. The main concept object or relationship carries most visual weight, about 55%-75% of the composition. Full subject visible, centered vertically, generous safe margins on all sides, no crop. Designed as a central illustration asset, not a full slide or poster.

Character use:
Characters are optional and must be small neutral helper figures only. If a character appears, keep it at the side/bottom, about 5%-12% of the canvas, never more than 15%, performing a useful action such as pointing, checking, moving a card, pulling a line, or observing scale. No fixed personal IP, no avatar, no portrait.

Baku color system:
Use Baku Design System colors instead of a white Guizang studio palette. Default background is warm Paper #F7F4EA or a dark Ink #161A22 workbench surface, not pure white. Use Ink #161A22 for outlines/text, Field #E9E2D0 for panels and bases, Warm White #FFFDF6 only for small label plates or paper cards, Baku Yellow #F6D21F as the main memory accent, Work Blue #2563EB for action/system focus, Signal Green #18A058 for success, Amber #D97706 for risk/time, and Vermilion #D64B3A only for small warnings. Keep the ratio close to Ink/Paper/Warm White/Field 70%, Baku Yellow 15%, Blue/Green 10%, Amber/Vermilion 5%.

Constraints:
No personal avatar, no fixed IP character, no large person, no logo, no watermark, no fake app chrome, no page title, no decorative blobs, no gradient background, no dense legend, no paragraph text, no unrelated English words. Do not make the image dominated by pure white or generic gray-white 3D surfaces. Do not make a full PPT page, dashboard, UI screenshot, marketing poster, cute mascot scene, or abstract decoration. The illustration must explain this specific source content.
```

## Mode Snippets

### handdrawn

```text
Style/medium: clean hand-drawn explanatory illustration using the Baku palette: warm Paper #F7F4EA or Ink #161A22 paper surface, black pencil and fine marker line art, slightly imperfect strokes, light paper texture, Field #E9E2D0 blocks, Baku Yellow #F6D21F highlights, small Work Blue #2563EB / Signal Green #18A058 status marks. Keep it readable and structured, not white, not messy, not childish.
```

### handdrawn-3d

```text
Style/medium: hand-drawn 3D Baku workbench model illustration, black sketch outlines over simple physical forms, paper-cut / foam board / clay / wood block material feeling, soft contact shadows, warm Paper #F7F4EA or dark Ink #161A22 tabletop background, Field #E9E2D0 model bases, Baku Yellow #F6D21F as the main accent. Keep the hand-drawn line quality visible; avoid white studio look and toy-like mascot rendering.
```

### material-3d

```text
Style/medium: clean Baku Workbench material 3D illustration, warm Paper #F7F4EA or dark Ink #161A22 workbench background, black ink outlines, Field #E9E2D0 and Warm White #FFFDF6 physical surfaces, Baku Yellow #F6D21F as the main accent with small Work Blue #2563EB or Signal Green #18A058 state marks, soft studio light, mild contact shadows, calm analytical mood. Diagram objects feel like small physical models, not flat app UI, and the image must not read as a white generic studio render.
```

## Pattern Inserts

### Cycle

```text
Primary request: {Concept} shown as a simple cycle. Arrange {object A}, {object B}, {object C}, and {object D} around a circular arrow path so the viewer sees how work repeats and returns to the start.
```

### Pipeline

```text
Primary request: {Concept} shown as a left-to-right pipeline. A clear input object enters on the left, passes through {step 1 object}, {step 2 object}, and {step 3 object}, then exits as a completed result on the right.
```

### Hub-and-Spoke

```text
Primary request: {Concept} shown as a central routing hub. Incoming items arrive from the left, the hub splits them into several branches, and the branches merge into a reviewed output on the right.
```

### Before/After

```text
Primary request: {Concept} shown as a before-and-after transformation. The left side shows {old state} as messy or unresolved, the center shows {intervention}, and the right side shows {new state} as organized and complete.
```

### Layer Stack

```text
Primary request: {Concept} shown as a vertical stack of physical layers. Each layer is a material slab, sheet, drawer, or plate with one short Chinese label beside it.
```

## Repair Prompts

### 缩小人物

```text
Regenerate the same illustration with the same concept and labels, but make every character much smaller. Characters should be optional small helper figures at the side or bottom, about 5%-12% of the canvas and never more than 15%. Give the main visual weight to the concept object, mechanism, flow, chart, or material model. Keep labels readable and preserve generous safe margins.
```

### 去掉个人 IP 感

```text
Regenerate the illustration without any fixed personal IP, avatar, portrait, recognizable influencer/programmer character, or mascot. Use only neutral small helper figures if needed, and make the main subject a clear explanatory model or flow.
```

### 切换为手绘

```text
Regenerate this illustration in handdrawn mode using the Baku palette: Paper #F7F4EA or Ink #161A22 background, black pencil and marker lines, Field #E9E2D0 blocks, Baku Yellow #F6D21F highlights, slightly imperfect hand-drawn strokes, short readable Chinese labels, no white studio look, no 3D toy look, no personal avatar.
```

### 切换为手绘 3D

```text
Regenerate this illustration in handdrawn-3d mode: a small Baku workbench physical model with paper-cut, foam board, clay, or wood block forms, Paper #F7F4EA or Ink #161A22 background, Field #E9E2D0 bases, Baku Yellow #F6D21F main accents, visible hand-drawn black outlines, soft contact shadows, short Chinese labels, and no large character.
```

### 切换为材质 3D

```text
Regenerate this illustration in material-3d mode: clean Baku Workbench 3D material model, Paper #F7F4EA or Ink #161A22 workbench background, black ink outlines, Field #E9E2D0 and Warm White #FFFDF6 surfaces, Baku Yellow #F6D21F as the main accent, soft studio light, full subject visible, no crop, no personal avatar, no white generic studio render.
```

### 修中文标签

```text
Regenerate the same illustration with the same composition and style, but make the Chinese labels exactly: "{标签1}", "{标签2}", "{标签3}", "{标签4}". Use large horizontal callouts on quiet white areas, high contrast, readable, away from all edges. No other text.
```
