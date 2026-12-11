> 本文是 [skills/3deck/references/compose.md](../../../skills/3deck/references/compose.md) 的中文版，供阅读。Agent 读的是英文版；两者不一致时，以英文版为准。

# 拼装：目录里没有的东西

页面讲到分析仪、离心机、CT 机、取号机、储罐或中控台，而空间目录（[`space.md`](space.md)）和元素套件（[`scene-contract.md`](scene-contract.md)）里都没有。这时改为描述它：用一个**主体**定整体外形，加上几个说明它是什么的**零件**，再加一块**铭牌**。3D 的部分由引擎完成。它确定每个零件的尺寸，把零件放到对的那一面上，让零件互不重叠，让铭牌顺着弧面弯曲，并为演示可能钉标注的每个零件登记一个点。

目录物品或套件元素合适时就用它们；只拼缺的那一件。

## 在空间里：物品 `thing`

```json
{ "type": "thing", "name": "analyser", "body": "cabinet", "w": 1.4, "h": 1.7, "plate": "上机检测",
  "parts": [ { "type": "screen" }, { "type": "slot", "name": "inlet" }, { "type": "tray" },
             { "type": "panel" }, { "type": "lights", "status": "run" }, { "type": "vent" } ] }
```

它靠后墙站（位置 `side`）；写 `"slot": "front"` 则站在墙边物品前面的房间里。可钉的点：

- `analyser`：这件东西本身
- `analyser.<name>`：每个带 `name` 的零件（`analyser.inlet`）
- `analyser.<type>`：没起名、且同类型只有这一个的零件（`analyser.screen`、`analyser.lights`）；有两块屏幕时，给它们起名
- `analyser.plate`：有铭牌时

`node scripts/build.mjs 3deck.json --names` 会列出这些名字。只有站点里有 `thing` 时，演示才带上拼装零件（约 30 KB）。

## 在自己写的场景里：`kit.compose`

```js
var an = api.kit.compose({ name: 'analyser', body: 'cabinet', w: 1.4, h: 1.7, plate: '上机检测', style: 'real',
  parts: [{ type: 'screen' }, { type: 'slot', name: 'inlet' }, { type: 'lights', status: 'run' }],
  position: [2, 0, -1], yaw: 0 });
```

它返回一个立在 y = 0、正面朝 +Z 的 `THREE.Group`，并通过 `api.point` 登记同样的点。场景里写了 `kit.compose(` 时，`build.mjs` 会打包这个零件包（零件用到某个包里的元素时，例如 `kit: 'robot'`，也会带上那个包）。

## 做法

1. **按外形选主体：**

   | 主体 | 默认宽 × 高 × 深（米） | 样子 | 适合 |
   | --- | --- | --- | --- |
   | `box` | 0.8 × 1.0 × 0.6 | 一个方块 | 台式仪器、离心机、打印机、取号机（又高又窄） |
   | `cabinet` | 0.8 × 1.8 × 0.6 | 带底座、顶沿和门缝的高柜 | 分析仪、冰箱、服务器机柜、控制柜 |
   | `console` | 1.4 × 1.1 × 0.8 | 斜面台面加后部搁板的台子 | 中控台、接待台、调音台 |
   | `cylinder` | 0.8 × 1.6 × 0.8 | 立式圆罐，带箍 | 储罐、反应釜、塔、料仓、热水器 |
   | `drum` | 1.8 × 1.1 | 卧式圆罐，架在两个鞍座上 | 压力容器、发酵罐、锅炉、搅拌筒 |
   | `ring` | 高 2.0 | 底座上的圆环，内孔亮着 | CT 或核磁共振、拱门、闸门 |
   | `dome` | 1.6 × 1.6 × 1.6 | 圆形底座上加圆顶 | 雷达、观测台、罩子、喷泉 |
   | `frame` | 1.2 × 2.0 × 0.6 | 带隔板的开放框架（`shelves`，默认 3） | 样本架、服务器机架、货架 |
   | `table` | 1.4 × 0.9 × 0.7 | 四条腿、带底层隔板的桌子 | 实验台、接待桌、工作台 |

   用真实尺寸，单位是米（`w`、`h`、`d`）：台式仪器宽 0.5–0.9 米，落地设备 1.2–1.8 米，取号机宽 0.5–0.7 米、高 1.5–1.8 米。`color` 是主体的漆色（默认浅灰 `#d9dcdf`；实验室白用 `#eef1f3`，钢板喷漆用 `#5b6b7a`）。

2. **列出说明它是什么的零件**，两到六个，不写 `at`。引擎把每种零件放到它该在的位置，并避开已经放好的零件：

   | 零件 | 是什么 | 不写 `at` 时放在哪 | 选项 |
   | --- | --- | --- | --- |
   | `screen` | 带边框的亮屏 | 正面中上（中控台：后部搁板上；桌子：台面上） | `w`、`h`、`content`：`dashboard` / `chart` / `doc` / `blank`，`color`、`color2` |
   | `window` | 观察窗 | 正面中部 | `w`、`h` |
   | `door` | 门缝和把手 | 正面，从地面往上 | `w`、`h` |
   | `panel` | 控制面板：一块小屏加三个按钮 | 正面右侧（中控台：斜面上） | `w`、`h` |
   | `lights` | 三色灯塔，亮一盏 | 顶面右后 | `status`：`run`（绿）、`wait`（黄）、`stop`（红） |
   | `lamp` | 小圆指示灯 | 正面上角 | `color` |
   | `slot` | 带唇边的暗口：进样口、插卡口、出票口 | 正面中部 | `w`、`h` |
   | `tray` | 抽拉托盘 | 正面中部下方 | `w`、`d` |
   | `vent` | 百叶散热口 | 正面下部 | `w`、`h` |
   | `handle` | 条形把手 | 正面右边缘 | `h` |
   | `stripe` | 横贯这一面的色带（圆形主体上绕一整圈） | 正面下部 | `h`、`color` |
   | `label` | 浅色小贴纸 | 正面左上 | `w`、`h`、`color` |
   | `box`、`cylinder`、`sphere` | 方块、圆柱（`up: true` 时立起来）、球 | 顶面 | `w`、`h`、`d`、`color` |
   | `pipe` | 从侧面伸出、向下弯到地面的管子（`down: false` 时停在弯头） | 右侧高处 | `len`、`w`（管径）、`color` |
   | `wheels` | 主体底下四个脚轮 | 底下 | |
   | `kit: '<元素>'` | 一个套件元素：`bin`、`sign`、`lamp`、`person`（站着）、`robot`、`conveyor` 等 | 地面上，贴着正面（写 `face: "top"` 时放在顶面） | 该元素的选项，`yaw` |

   同一类型的几个零件都不写 `at` 时（例如两块屏幕），它们在这一面上并排，每个都缩窄到放得下。

3. **给页面讲到的零件起名**（`"name": "inlet"`），并加一块**铭牌**，用演示里已经有的词。最好用幻灯片里对这件东西的叫法（`离心机`、`生化分析仪`）：观众靠铭牌认出它是什么。幻灯片里没有它的名字时，用站点名或步骤名。铭牌放在正面高处；那一带被零件占了，就往下放；在圆形主体上，铭牌顺着侧面弯曲。铭牌上的字是场景里的文字，没征得作者同意，不要另起新词。

## 手动指定

- `face`：`front`、`back`、`left`、`right` 或 `top`。
- `at: [u, v]`，两个数都在 0 到 1 之间。在侧面上，u 是面对这一面时从左到右，v 是从地面到主体顶端。在顶面上，u 从左到右，v 从后到前。写了 `at` 的零件就放在那里；和别的零件重叠时，引擎会给出提示。
- `out`：零件离开表面的距离，单位是米（例如装在支臂上的屏幕）。
- `plate: { "text": "...", "face": "left", "at": [0.5, 0.8] }` 用来挪动铭牌；`fg`、`bg` 用来改铭牌的颜色。

## 例子

```json
{ "type": "thing", "name": "centrifuge", "body": "box", "w": 0.7, "h": 0.9, "d": 0.6, "slot": "front", "plate": "前处理",
  "parts": [ { "type": "cylinder", "name": "lid", "face": "top", "up": true, "w": 0.5, "h": 0.06, "color": "#9fc4e0" },
             { "type": "screen", "w": 0.26 }, { "type": "panel" } ] }

{ "type": "thing", "name": "ct", "body": "ring", "h": 2.0, "plate": "CT",
  "parts": [ { "type": "panel" }, { "type": "box", "name": "bed", "face": "front", "at": [0.5, 0.25], "w": 0.6, "h": 0.12, "d": 1.6, "color": "#e8ecef" } ] }

{ "type": "thing", "name": "kiosk", "body": "box", "w": 0.6, "h": 1.6, "d": 0.45, "plate": "自助取号",
  "parts": [ { "type": "screen", "w": 0.42 }, { "type": "slot", "name": "ticket" }, { "type": "lamp" }, { "type": "stripe" } ] }

{ "type": "thing", "name": "tank", "body": "cylinder", "w": 1.1, "h": 2.4, "plate": "原料罐 A",
  "parts": [ { "type": "pipe", "len": 0.4 }, { "type": "screen" }, { "type": "panel" }, { "type": "stripe" }, { "type": "lights", "status": "wait" } ] }

{ "type": "thing", "name": "control", "body": "console", "w": 1.6, "plate": "中控台",
  "parts": [ { "type": "screen" }, { "type": "screen", "content": "chart", "name": "trend" }, { "type": "panel" } ] }

{ "type": "thing", "name": "samples", "body": "frame", "w": 1.0, "h": 1.8, "plate": "样本架",
  "parts": [ { "kit": "bin", "face": "top", "color": "#2f6fa8" } ] }
```

## 检查

- 遇到未知的主体、零件类型、面或套件元素，`at` 超出 0–1，或者一个零件名用了两次，`build.mjs` 会停下。每条消息都列出可用的写法。
- 铭牌上的字不在演示里时，`build.mjs` 会给出警告，演示照常构建。
- 零件和别的零件重叠、找不到空位、或者比它所在的那一面还大时，引擎会提示，提示出现在 verify 的 engine notes 里。
- 这些问题在描述里改。镜头和标注会自己跟着这些点走。

## 限制

- 拼出来的东西是一个主体加上贴在各个面上的零件。有活动关节的东西（机械臂、叉车）或正在工作的人，是套件元素：直接用它，或者作为 `kit` 零件加进来。
- 套件里没有椅子，所以 `person` 零件是站着的；空间里坐着的操作员用 `desk` 物品。
- 只放能认出它是什么的零件。在镜头保持的距离上，十个小零件看起来很杂乱。
