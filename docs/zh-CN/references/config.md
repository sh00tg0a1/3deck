> 本文是 [skills/3deck/references/config.md](../../../skills/3deck/references/config.md) 的中文版，供阅读。Agent 读的是英文版；两者不一致时，以英文版为准。

# `3deck.json`

放在平面版旁边。它既是构建配置，也是向导的状态。路径都相对于这个文件。

```json
{
  "source": "deck.html",
  "zones": [
    { "label": "Basics", "chapters": ["Principles", "Background"] },
    { "label": "Solution", "chapters": ["Solution", "Rollout"], "mark": "station" },
    { "label": "Outlook", "chapters": ["Outlook"] }
  ],
  "order": ["Principles", "Background", "Solution", "Rollout", "Outlook"],
  "renumber": [["02 Principles", "01 Principles"], ["<div class=\"foot\">01 Background</div>", "<div class=\"foot\">02 Background</div>", 3]],
  "text": "world",
  "look": { "bg": "#04060A", "accent": "#4FD8FF", "accent2": "#3BE0A0", "dim": "#8FA3B8", "frame": 0.72, "fog": 0.0016, "fov": 42 },
  "rail": true,
  "variants": [
    { "name": "tower", "scene": "builtin:tower", "out": "build/deck-tower.html", "title_suffix": " · 3D" },
    { "name": "zh", "source": "deck.zh.html", "scene": "scenes/my-space.js", "out": "build/deck-zh.html",
      "zones": [{ "label": "基础", "chapters": ["原则", "背景"] }] }
  ],
  "wizard": {
    "step": 4,
    "notes": ["user: principles belong at the bottom", "user: change the order in the 3D version only"]
  }
}
```

| 字段 | 含义 |
| --- | --- |
| `source` | 平面版。变体可以自己指定（例如每种语言一份） |
| `zones` | **分区 0 是基础：最低、最近或最先到达的位置。** `label` 显示在分区导轨和场景的标牌上；`chapters` 是放进这个分区的章节；`mark`（可选）向场景要某种特定的地标（各场景在文件顶部列出自己支持的 mark） |
| `order` | 可选。3D 版里的章节顺序。封面始终在最前，结尾始终在最后；一章的各页一起移动 |
| `renumber` | 可选。跟着新顺序变化的章节编号。`[old, new]` 要求 `old` 在平面版里恰好出现一次；`[old, new, n]` 要求恰好出现 n 次（例如一章三页共用的页脚）。次数对不上，构建就失败。这是唯一允许的文字改动 |
| `look` | 颜色和镜头的默认值。`bg` 是背景色，也是雾的颜色；`accent`/`accent2` 是主色；`dim` 用于次要线条；`frame` 是默认的 `fx`；`fog` 是雾的浓度（0 表示没有）；`fov` 是视场角；`theme`（`dark`/`light`）会写入 `<html data-theme>`，供平面版的样式使用；`camera` 是镜头移动的节奏，取 `"gentle"`（默认）或 `"lively"`（见 [`scene-contract.md`](scene-contract.md) 的「镜头移动的限制」）。在空间里，地点和它的光线决定世界的颜色；`look` 只给光线条、屏幕的强调色、导轨和引线着色，所以明亮的菜园保留演示的强调色，不需要别的 look |
| `text` | 文字放在哪里：`"world"`（放在页面所讲的物件上，通过 `data-on` 表面和 `data-at` 引线标注）或 `"float"`（场景前方的玻璃面板）。在第 2 步询问；`"scene": "space"` 时默认为 `"world"`（空间就是为承载页面而搭的），其他情况默认为 `"float"`。使用 `"world"` 时，`verify.mjs` 会列出仍然浮动的内容页 |
| `rail` | 是否在右侧显示分区导轨。默认 true |
| `variants` | 一份平面版可以出几个 3D 版本。变体可以覆盖 `source`、`scene`、`look`、`zones`、`order`、`renumber`、`out` 和 `title_suffix` |
| `scene` | 在第 2 步选定的场景：`space` 表示由 `space` 描述搭出的房间，`builtin:<name>` 表示 skill 自带的场景，否则写场景文件的相对路径。`outline.mjs --init` 把它留空，设好之前 `build.mjs` 会停下。在顶层设一次；`variants[].scene` 只对一个变体覆盖它 |
| `space` | `"scene": "space"` 用的地点（一个房间或一处室外场地）：`room`、`light`，以及每个分区一个站点和它的物品（见 [`space.md`](space.md)）。变体可以覆盖它。`build.mjs --names` 会列出它提供的名字 |
| `strip_scripts` | 可选。为 true 时，删掉平面版里所有的 `<script>` |
| `wizard` | 向导状态：已走到的 `step`，以及 `notes`，用用户自己的话记录范围和品味上的决定 |

用 `node scripts/build.mjs 3deck.json` 构建所有变体，或者用 `--only <name>` 只构建一个。每个变体写到它的 `out`，相对于 `3deck.json`（默认是 `build/<name>.html`）；有交付路径时，把 `out` 设为交付路径。
