> 本文是 [skills/3deck/references/scene-contract.md](../../../skills/3deck/references/scene-contract.md) 的中文版，供阅读。Agent 读的是英文版；两者不一致时，以英文版为准。

# 场景接口

一个场景就是一个 JS 文件。构建时它被放在 three.js 和 `runtime.js` 之后、`stage.js` 之前。它只做一件事：注册 `window.D3SCENE`。

```js
window.D3SCENE = function (THREE, api) {
  // 1. 把世界建进 api.scene
  // 2. 说明每一页镜头站在哪里
  return {
    view: function (at) { return { x, y, z, d, yaw, pitch, fx }; },   // 必需
    travel: function (a, b, t, base) { return state; },               // 可选：两页之间自定义的路径
    tick: function (dt, time, cam, moving) { return false; }          // 可选：每帧的动画
  };
};
```

`stage.js` 负责：

- 渲染器、镜头插值和转场的计时
- 分区导轨
- 没有 WebGL 时的平面版回退，以及 `M` 动效键

场景自己不启动 `requestAnimationFrame`，也不碰幻灯片的 DOM。

## `api` 提供什么

| 字段 | 含义 |
| --- | --- |
| `THREE` | three.js r149，全局构建。没有 `examples/jsm`：没有 EffectComposer、OrbitControls、GLTFLoader 或 RoundedBoxGeometry，要用就自己写 |
| `scene` / `camera` / `renderer` | 已经创建好。场景可以改 `scene.background`、`scene.fog`、`renderer.toneMapping`、`renderer.shadowMap` 和 `renderer.outputEncoding` |
| `zones` | `[{index, label, chapters, slots, mark}]`，其中 `slots` 是分区里的页数。顺序就是用户在向导第 3 步定下的顺序：分区 0 是基础，即最低、最近或最先到达的位置。`mark` 是配置里可选的提示，指定这个分区用哪种地标 |
| `at` | 每一页站在哪里（见下） |
| `look` | 来自配置 `look` 的 `{bg, accent, accent2, dim}`。场景的主色从这里取，换品牌色就不用改代码 |
| `cfg` | 完整的运行时配置（`zones`、`look`、`variant`） |
| `rnd(seed)` | 带种子的随机数生成器。所有随机数都用它，这样每次构建画出同一幅画，截图才能对比 |
| `glowTex` | 径向渐变贴图 |
| `glow(color, size, opacity)` | 叠加混合的光晕精灵。让线条或节点发光最省的办法 |
| `lineMat(color, opacity)` | 叠加混合的线条材质 |
| `segments(pts, mat)` | 用一个扁平数组 `[x0,y0,z0, x1,y1,z1, …]` 画出许多线段。比许多个 `Line` 对象省得多 |
| `label(text, opt)` | 给标牌用的文字精灵。`opt: {height, px, color, frame, opacity, fog}` |

## `at`：每一页站在哪里

```js
{ kind: 'cover', index: 0 }
{ kind: 'page', index: 3, zone: 1, slot: 0, slots: 2, chapter: 'Approach' }
{ kind: 'page', index: 9, zone: -1, slot: 0, slots: 1 }   // 没有放进任何分区的章节
{ kind: 'end', index: 12 }
```

`view(at)` 必须处理这四种情况，包括 `zone: -1`：返回一个安全的默认镜头。

## 地标类型（mark）

场景有几种地标时，让配置按分区用 `mark` 来选。`mark` 为空或不认识时，退回默认的轮换。把场景认识的 mark 列在文件顶部的注释里；向导在第 4 步会读这份列表。

## 镜头状态

| 字段 | 含义 |
| --- | --- |
| `x, y, z` | 镜头看向的点 |
| `d` | 镜头离那个点的距离 |
| `yaw` | 绕 +Y 轴的角度；0 表示镜头在 +Z 上，朝 −Z 方向看 |
| `pitch` | 俯视那个点的角度（正值表示从上往下看） |
| `fx` | 那个点落在屏幕横向的什么位置，0–1；0.5 是正中 |

场景靠 `fx` 给文字让出位置：

- 内容页的文字在左边和中间，所以主体放在 `fx ≈ 0.70–0.76`。
- 封面标题在左边，所以封面的主体放在右边。

每个视角都按 `look.fov` 下的 16:9 画幅来构图（`api.frame` 是 `{ fov, aspect: 16/9 }`）：这个画幅就是舞台，文字在上面，`fx` 也是按舞台的宽度算。窗口换成别的比例（21:9、4:3）时，引擎让舞台上的画面保持不变，只在四周多露出一些场景，所以和文字配好的构图在哪种屏幕上都不会散。构图时不要读 `window.innerWidth` 或镜头的 `aspect`。

### `subject`：这一页讲的是什么（可选）

`view(at)` 还可以返回 `subject: { x, y, z, r }`：这一页所讲的东西（灯塔、面板、门）在世界坐标中的中心和半径。它不是镜头字段。引擎把它和当前的视图放在一起，并用镜头把它投影成屏幕上的一个矩形（`__3deck.subject()`，CSS 像素），其中包含 `fx` 的偏移。

`verify.mjs` 用它做 `clear` 检查：每一页上，文字卡片至多盖住这个矩形的 30%。不返回 `subject` 的场景跳过这项检查。`r` 要取整个主体的大小，不要只取它最亮的部分。

### 镜头怎么动

每一次转场都由 `stage.js` 计算：

- 距离按对数插值，所以由远到近的最后几米不会猛冲。
- 两页看向的点相距较远（超过较近那个距离的 0.6 倍）时，镜头先拉远再推近。看向的点和距离一起变化，所以两端都在画面里。
- 时长随距离和转角而定，在 0.7 到 2.8 秒之间。
- 镜头走完约 60% 时，下一页的文字开始升起。

### 镜头移动的限制

引擎会在路径上测量每一次移动，包括场景自己的 `travel()`，并把时长拉长（绝不短于按距离算出的时长），直到满足这份演示所选节奏的限制。节奏由 `look.camera` 设定：

| 节奏 | 视角转动至多 | 镜头移动至多 | 最长飞行时间 |
| --- | --- | --- | --- |
| `gentle`（默认） | 50°/s | 每秒 2.5 个目标距离 | 3.6 s |
| `lively` | 60°/s | 每秒 3 个目标距离 | 3.2 s |

两种节奏下，目标在屏幕上的横向位置（`fx`）每秒至多变化 0.6 个屏幕宽度。一次移动需要的时间超过最长飞行时间时，不再飞行：画面淡出（250 ms），镜头跳转，再淡入（350 ms），并带一点推近。`M` 关闭或系统开启减弱动态效果时，镜头一律直接切换。所以场景的 `travel()` 应保持平滑：不翻滚，不绕圈，不突然转向，两端都有缓入缓出（调用 `base(a, b, t)` 再调整）。同一章相邻的页应是小幅移动；同一章的两页之间转半圈，会变成淡入淡出。布局决定镜头要转多少：绕着中心排成一圈的地标（岛、广场），每两个分区之间都要大幅转向，经常会淡入淡出；而沿着一条路线排布、镜头以稳定朝向跟随的地标（街道、山谷、从一侧看的塔），则一直能飞行。新做场景时优先选后一种。`verify.mjs comfort` 会按每对相邻的页报告具体数字。

只有默认路径不对时才写 `travel`：它会穿墙、应该穿过一扇门，或者该沿着一条轨道走。`travel(a, b, t, base)` 拿到两端的状态和 0–1 的进度；调用 `base(a, b, t)` 得到默认值，再在它上面调整。

## `tick(dt, time, cam, moving)`

每帧调用：

- `dt` 是秒。
- `time` 是累计的秒数。
- `cam` 是当前的看向状态（要镜头的实际位置，读 `api.camera.position`）。
- `moving` 在转场期间为 true。

用它做缓慢的环境动效：呼吸的灯、摇摆的草、落下的雨、飘动的云、跟着镜头走的车。

**运动规则：物体只通过 `api.motion` 或 `kit.walkPath` 运动。** `api.motion.sway`、`bob`、`spin`、`breathe`、`pulse` 和 `along(obj, points, speed, { loop })` 的幅度和速度都有上限（沿路线走一遍至少 6 秒）。在 `tick` 里手动旋转或移动物体是允许的，但会被测量：`calm` 检查会指出每个这样的物体、它在屏幕上移动了多远，以及应该改用哪个调用。通过 `api.motion.spin` 的旋转不受 `calm` 限制。着色器和粒子的运动不属于变换；要保持缓慢（边缘移动小于约 0.5 个单位，周期大于 8 秒），闪烁的东西周期要在 3 秒以上。

动效开着时，`stage.js` 每帧都渲染。设为 `look.camera: "lively"` 时，镜头静止时也会轻微漂移；默认的 `"gentle"` 下，镜头到位后保持不动，细边就不会蠕动。动效关掉时（`M` 键，或系统的减弱动态效果设置），只有 `tick` 返回 `true`，才会渲染一帧。所以不要为装饰返回 `true`。

## r149 里的颜色和着色器

three.js r149 在颜色管理关闭（`ColorManagement.legacyMode = true`）的情况下运行，而舞台输出的是 sRGB。由此带来两点：

- 十六进制颜色被当作线性值，出来比写的更亮。需要精确颜色时，用 `new THREE.Color(hex).convertSRGBToLinear()`，自己着色器里的颜色也一样处理。
- 场景也可以改设 `renderer.outputEncoding = THREE.LinearEncoding`，按写的颜色用。这时贴图颜色（`CanvasTexture`、`api.label`）要做对应的处理。

每个场景选定一种做法，一直用下去。

自定义的 `ShaderMaterial` 不会自动带雾和输出编码。要引入雾的代码块和 `<encodings_fragment>`，或者手动计算这两项。

天空穹顶永远不会靠近，它的顶点着色器里写 `gl_Position = (projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0)).xyww;`，就不需要每帧跟踪镜头。

## 性能底线

- 在普通笔记本上，2 倍像素比下达到 60 fps。大致预算：绘制调用不超过约 300 次，三角面不超过约 50 万。
- 任何重复的东西（草、花、雨、星星、窗）都放进 `InstancedMesh`、`Points` 或一个合并的 `BufferGeometry`，绝不一个一个建 `Mesh`。
- 阴影只用在需要的场景（室内）：一盏投影灯，1024–2048 的贴图。
- 所有贴图都在加载时画在画布上，或者在着色器里计算。不要加载任何东西。

## 套件：标准元素和有界运动

`api.kit`（来自 `engine/kit.js`，在 `runtime.js` 之后注入）是每个场景都能复用的元素库：灯、窗、太阳能板阵列、树、人物等。`api.motion` 是引擎自带的环境动效。两者都是附加的；不使用它们的场景，行为和以前一样。如果构建时没有带上这个文件，`api.kit` 为 `null`。

### API

```js
var lamp = api.kit.build('lamp', { variant: 'street', style: 'real', scale: 1, position: [x, 0, z], yaw: 90 });
api.scene.add(lamp);
var parts = api.kit.parts('tree', { kind: 'cone', height: 6 });   // [{ geometry, role, matrix, color, map, joint }]
var forest = api.kit.instanced('tree', { style: 'toon' }, [{ x: 4, z: 2, ry: 1.2, s: 1.1 }, ...]);
```

| 调用 | 返回 |
| --- | --- |
| `kit.build(name, opts)` | 一个现成的 `THREE.Group`；`group.userData` 里有 `halo`、`pool`、`light`、`joints`、`surfaces` |
| `kit.parts(name, opts)` | `[{ geometry, role, matrix, color, map, joint }]`，供自己合并网格、自己画轮廓线的场景使用（卡通管线）。几何体是共享的；`matrix` 带位置、旋转和缩放。`color` 是十六进制的颜色提示；`map` 是带贴图的面（太阳能电池、屏幕、标牌）所用的贴图。数组上还有 `.fx`（光晕、光池和灯光的描述）和 `.surfaces` |
| `kit.instanced(name, opts, placements)` | 一组 `InstancedMesh`，每个材质桶一个。`placements`：`{x, y, z, rx, ry, rz, s}` 或 `Matrix4`；`kit.matrices(list)` 给出这些矩阵。发光风格只画面（没有边线） |
| `kit.names` | `lamp window screen solarArray tree sign bench frame board book plaque sticky person turbine battery tank generator` |
| `kit.style` | 默认风格（`'glow'`）；场景只设一次 |
| `kit.walkPath(person, points, speed, {loop})` | 让一个人沿 `[[x,y,z], ...]` 行走。`loop`：`'pingpong'`（默认）、`'loop'` 或 `false`（走到终点停下，并调用 `onEnd(person)`） |

通用选项：`style`、`scale`、`variant`、`position`、`yaw`（度）、`materials`（`{ role: material }`，覆盖该角色的默认材质）、`outline: false`（卡通）。单位是米，`scale` 乘到所有尺寸上，供按其他比例搭建的场景使用（塔用的是很大的单位）。元素站在 y = 0 上，朝向 +Z。墙上的元素从下边缘算起（`window`、`sign`），或者居中（`frame`、`board`、`plaque`）；它们的背面贴在 z = 0 上，所以墙要放在 z <= 0 处，或者在同一个平面上。

各元素和它们的选项：

| 元素 | 变体和选项 |
| --- | --- |
| `lamp` | `variant`：`street`（灯杆、灯臂、镜头朝下发光的灯具）、`wall`（支架和灯罩）、`desk`（底座、灯臂、灯罩）、`path`（路桩灯）、`floor`（落地灯，带发光的鼓形灯罩；`height`，默认 1.6）、`pendant`（吊在天花板两根线缆上的条形灯具；天花板 `height` 为 3.7，`drop` 为 1.1，`length` 为 1.9）。`color`、`power`、`on: false`、`pool`、`light` |
| `window` | `w`、`h`、`lit`、`tone: 'warm'\|'cool'`、`curtains`（`true` 或一个颜色）、`figure`、`cols`、`rows`、`color`、`view`（true：只有清玻璃，没有背板，这样洞口后面的场景会透出来；用于窗外是城市或天空的室内）。含窗框、窗棂、窗台、过梁 |
| `screen` | `w`、`stand`、`content: 'dashboard'\|'chart'\|'doc'\|'blank'`、`color`、`color2` |
| `solarArray` | `rows`、`cols`、`tilt`（限制在 30–35 度）、`inverter`。深蓝色的电池格面板（一张缓存的画布贴图）、铝框、A 字形支架、逆变器和线缆 |
| `tree` | `kind: 'round'\|'cone'\|'broad'`、`height`、`leaf`、`leaf2` |
| `sign` | `variant: 'post'\|'wall'`、`text`、`lit`、`h`、`fg`、`bg`。文字用演示自己的字体栈绘制。`glow`（0–1，仅发光风格）：牌面和字的亮度，默认 1；0.5 左右给出一块安静的描边牌。`base`：立柱牌下边缘的高度（默认 1.9 m；0.9 是公园的信息牌）。有 `surface` 而没有 `text` 时，牌面是空白的，`w` 设定它的宽度 |
| `bench` | `length` |
| `frame` | `w`、`h`、`art: 'abstract'\|'blank'`、`seed`、`frameColor` |
| `board` | `w`、`h`。带笔托和马克笔的白板 |
| `sticky` | 一簇平贴在墙或玻璃上的便利贴（背面在 z = 0）：`n`（12）、`cols`（4）、`size`（0.1 m）、`seed`、`colors`。可以用 `api.point` 在上面钉一个 `data-at` 引线标注 |
| `plaque` | `w`、`h`。带边框和螺丝的金属铭牌 |
| `book` | `w`、`h`、`open`（0–1）、`coverColor`。`group.open(t)` 让封面绕书脊翻开 |
| `turbine` | 风力发电机：带门的锥形塔筒、机舱、轮毂、整流罩，以及 `group.rotor` 上的三片叶片（关节 `rotor`，绕 +Z），前面有一块带支腿的铭牌。`height`（轮毂高度，默认 12）、`blade`、`spin`（rad/s，负值表示从正面看是顺时针；也可以调用 `api.motion.spin(g.rotor, {axis: 'z', speed: -0.8})`）、`stripe`、`plate: false`、`plateW`、`plateH`、`plateZ`、`plateY`（抬高它，挂在塔筒上）、`plateX`（横向移动，立在支腿上）、`surface`（`plaque` 表面的名字；浅色金属面，所以 plaque 皮肤的深色文字读得清） |
| `battery` | 储能柜：柜门、通风口、一条显示电量格的状态条、线管和柔和的绿色光晕。`w`、`h`、`d`、`level`（0–1，点亮多少格） |
| `tank` | 山上的水塔，四条带斜撑的腿：分节的罐体、穹顶盖、液位计、梯子，以及一根向下并向远处延伸的管道（`pipe: false` 则不要）。`radius`、`height`、`legs`（腿高） |
| `generator` | 备用发电机：管架里的橙色机身，带排气管、一块小面板和指示灯。`w` |
| `person` | `pose: 'stand'\|'sit'\|'walk'\|'point'\|'umbrella'`、`variant: 'astronaut'`、`seat`（`sit` 的座面高度）、`target`（`point` 用的 `[x,y,z]`）、`seed`、`shirt`、`pants`、`skin`、`hair`、`speed`、`umbrella`（颜色）、`walk: true`（打伞的人在 `kit.walkPath` 下腿会摆动）。约 1.75 m，用简单的基本几何体；衣服的颜色通过 `api.rnd(seed)` 从一组柔和的色板里取 |

工厂、仓库和装卸口的元素放在一个单独的包里（`kit-industry.js`）。只有场景在调用里写出元素名，如 `kit.build('conveyor', ...)`（`kit.parts`、`kit.instanced` 同样），`build.mjs` 才会把它打进去；名字放在变量里时看不到，调用会因为元素不存在而停下。它们接受通用选项，三种风格都能用：

| 元素 | 选项 |
| --- | --- |
| `conveyor` | 带支腿的皮带输送机，沿 x 方向，带驱动电机和急停按钮。`len`（3）、`w`（带宽，0.6）、`h`（带面高度，0.85）、`goods: 'box'\|'part'\|'none'`、`gap`（货物间距，0.9） |
| `machine` | 加工单元：带观察窗的推拉门、装在摆臂上的控制面板、三色灯。`w`（1.8）、`h`（2.1）、`d`（1.5）、`status: 'run'\|'wait'\|'stop'`（绿、黄、红）。`tunnel: true`：改成罩在输送带上的设备罩，两端开口挂着软帘（`belt`：带面高度，0.85） |
| `robot` | 底座上的六轴机械臂，朝 +Z 伸出。`reach`（1.3；工具端约在 1.2 米高、前方 0.85 米处，正好在前面输送带的上方）、`pose: 'reach'\|'up'`、`color` |
| `rack` | 托盘货架：蓝色立柱、橙色横梁，每层放着装纸箱的托盘。`bays`（2，每格 2.7 米）、`levels`（3，含地面一层）、`fill`（0-1，0.75）。进深约 1.1 米 |
| `pallet` | 装着纸箱的木托盘。`layers`（2）、`wrap`（true：缠绕膜）、`load: false` 为空托盘 |
| `forklift` | 平衡重式叉车，货叉朝 +Z，顶上一盏黄色警示灯。`load`（货叉上放一个托盘）、`lift`（货叉高度，0.15）、`color` |
| `truck` | 厢式货车，约 7.6 米：车头朝 +Z，装卸门在 -Z。`open`（车门向两侧打开，里面有纸箱，车厢里亮着灯）、`color`、`stripe` |
| `workbench` | 钢制工作台，带洞洞板和灯条。`w`（1.6）、`kind: 'assembly'\|'inspect'`（导轨上的零件盒和一把电批；或者平板、百分表、放大镜和测量屏） |
| `bin` | 敞口塑料周转箱，0.6 x 0.4 x 0.3。`color`（蓝色；不良品用红色）、`label`、`w`、`d`、`h` |
| `cart` | 拣货车，两层放着周转箱，推把在 -X 端。`bins`（每层 3 个） |

套件里没有的设备（分析仪、扫描设备、取号机、储罐）用主体加零件拼出来：`api.kit.compose({ name, body, w, h, d, color, parts, plate, position, yaw, style })` 返回一个组，并登记 `api.point(name)`、`name.<零件>` 和 `name.plate`（见 [`compose.md`](compose.md)）。场景里写了 `kit.compose(` 时，`build.mjs` 会打包这个零件包。

### 内容表面

能承载幻灯片内容的元素带有 `surface: '<name>'`（`frame`、`board`、`book`、`screen`、`plaque`、`sign`）。这时它画一个空白的面，并通过 `api.surface(name, object3D, { w, h, kind })` 注册一个矩形（`api.surface` 不存在时跳过）。矩形居中在物体的局部空间里，朝向 +Z。`kind` 是 `frame`、`board`、`screen`、`plaque` 或 `paper`。书会注册两个页面表面，`<name>.L` 和 `<name>.R`，各带一个 `reveal(t)`，它调用 `book.open(t)`。

### 角色和风格

每个部件都有一个 `role`：`body`、`frame`、`glass`、`emit`、`dark` 或 `accent`。`build` 按角色类别（实体、玻璃、发光、带贴图）合并部件，所以一个元素只占几次绘制调用。传入 `materials[role]` 会把该角色拆出来，改用你的材质。

| 风格 | 外观 |
| --- | --- |
| `glow` | 工程风格：半透明的面，`look.accent` / `look.dim` / `look.accent2` 色的细边线，叠加混合的光晕。除了发光部件，部件的颜色提示一律忽略。深色背景上，舞台会加泛光（见下文） |
| `real` | 标准受光材质；颜色按写的用（输出为 sRGB 时转成线性）。每种角色有自己的表面，仍是一次绘制：`body` 缎面漆，`frame` 拉丝金属，`dark` 橡胶和粉末喷涂，`accent` 亮面，`glass` 透明，带贴图的面像盖了一层玻璃。一个只画一次的影棚光照探针（`kit.env()`）只提供反射，物体多亮仍由场景自己的灯决定。方块部件按实际尺寸做圆角边（最大 2 厘米） |
| `toon` | 带 4 级色阶的 `MeshToonMaterial`，每个元素带一个屏幕空间的轮廓外壳；方块部件同样有圆角边。有自己卡通管线的场景改用 `kit.parts` |

发光风格里，人物是线框剪影。卡通风格里，颜色是带轮廓线的平涂色带；真实风格里，人物是缎面的。

**落地。** `group.userData.feet` 列出每个落到元素自身 y = 0 的部件的占地 `[x0, z0, x1, z1, 高度]`。`kit.contact(list)` 把世界坐标里的占地（`[{ x, z, w, d, h, yaw }]`）做成一个接触阴影网格：物体与地面相接处最暗，向外按缓动曲线淡出，淡出宽度随物体大小变化（椅子腿几厘米，柜子一掌宽）。`space` 场景对地面上的每个部件和元素都这样做；自己写的场景放好元素后也可以这样做。`kit.probe(material)` 把光照探针加到你自己的标准材质上。

**泛光。** `api.bloom = { strength: 0.5, threshold: 0.55 }` 在明亮、有颜色的像素（强调色线条、灯）周围加一圈柔光，白色和灰色的像素加得少。发光风格在深色背景上默认打开，`space` 房间在夜晚和黄昏也默认打开，但弱一些（`{ strength: 0.3, threshold: 0.7 }`）；在别处要用就设成一个对象，设成 `null` 关闭。画面本身照原样画，光晕叠在上面，其他像素不变。只在 WebGL 2 下生效。

### 光照逻辑（所有灯都一样）

一盏亮着的灯具由外壳、发光的镜头或面（`emit` 角色，颜色限制在 1 以内，`toneMapped: false`）、一个柔和的光晕精灵，可选的地面光池，以及可选的真实灯光组成。所有尺寸都由一个 `power` 值通过 `kit.light` 算出：

| 公式 | |
| --- | --- |
| 光晕大小 | `1.4 * sqrt(power) * scale` 米；不透明度 `clamp(0.28 + 0.07 * power, 0.3, 0.55)` |
| 地面光池 | 叠加混合的径向贴花；半径 `0.9 * sqrt(power) * (0.6 + 0.35 * height) * scale`，不透明度 `clamp(0.32 * sqrt(power) / (1 + 0.18 * height), 0.08, 0.5)` |
| 真实灯光 | `PointLight`，强度 `0.9 * sqrt(power)`，距离 `9 * sqrt(power) * scale`，衰减 2 |

真实灯光是限额的：`kit.lightBudget`（`max` 默认为 6，还有 `used`、`reset()`）。`real` 风格每个灯具要一盏，`glow` 和 `toon` 只在 `light: true` 时才要。超出限额后，灯具只靠光晕和光池来照亮。光晕和光池的贴图是只画一次的平滑衰减；不用粒子，发光的东西上不加噪点或抖动，也没有小于一个像素的发光。光晕按颜色和不透明度共用材质，所以对一个光晕材质做 `pulse`，会让这个颜色的所有灯一起呼吸。

### 运动的上限

`api.motion` 掌管环境动效，使每个场景有相同的限制。这些辅助函数返回 `{ stop() }`；由 `stage.js` 驱动。动效关闭（`M` 键或减弱动态效果）时它们冻结，页面隐藏时也不会驱动。

| 辅助函数 | 上限 |
| --- | --- |
| `sway(obj, {axis, amp, speed})` | amp <= 0.03 rad，speed <= 0.6 rad/s。`axis` 可以是 `'xz'` |
| `bob(obj, {amp, speed, size})` | amp <= 物体大小的 2%（取它的包围盒，或者 `size`），speed <= 0.6 rad/s |
| `spin(obj, {axis, speed})` | speed <= 1.2 rad/s |
| `pulse(material, {amp, period})` | 相对不透明度 amp <= 0.15，period >= 3 s |
| `breathe(obj, {amp, speed})` | 缩放变化 <= 1% |
| `each(fn, rest)` | 动效开着时运行 `fn(dt, motionTime)`；动效关掉时运行一次 `rest()` |

超出上限的请求会被截断，并用 `console.info` 记录一次，不会是警告或错误。行走的人（`pose: 'walk'`、`kit.walkPath`）使用固定的 0.35 rad 肢体摆幅，速度至多 1 m/s（乘以人物的缩放）；`M` 关闭时，四肢回到静止姿势，人物停下。

## 表面和点位：幻灯片内容在场景里

场景为幻灯片的文字提供世界里的位置。平面版用 `data-on="<surface>"`（物件展示这些文字）和 `data-at="<point>"`（文字描述这个物件）来请求它们；用哪一种见 [`deck-format.md`](deck-format.md)。两者都不注册的场景不受影响。

### `api.surface(name, object3D, opts)`

```js
if (api.surface) api.surface('painting', mesh, { w: 3.8, h: 2.8, kind: 'frame', tone: 'light', reveal: function (t) { /* 0..1 */ } });
```

| 选项 | 含义 |
| --- | --- |
| `name` | 全局查找，所以名字在整个场景里唯一。演示里的 `data-on` 用同一个字符串 |
| `object3D` | 矩形居中在这个物体的局部空间里，朝向 +Z，+Y 向上。任何父级都可以移动或旋转；引擎每帧读取世界矩阵 |
| `w`、`h` | 矩形在物体局部单位下的大小 |
| `kind` | `frame`、`book`、`paper`、`board`、`screen`、`plaque` 或 `sign`。它决定默认的皮肤：`paper`（一张纸，用于 frame）、`page`（只有墨迹，用于 book 和 paper）、`board`、`screen`、`plaque` |
| `tone` | 可选，`'light'` 或 `'dark'`：面的颜色，决定墨色。不写时，引擎自己读这个面：向表面投射一条射线，取射中的东西的颜色（贴图、顶点色或材质），取不到就退回 kind。面是着色器、射线打不中它时，给出 `tone` |
| `reveal(t)` | 可选。表面自己的动画，`t` 从 0（合上）到 1（展示）。引擎按移动的进度驱动它：移向这一页的过程中，在后三分之二打开；离开这一页时，在移动的前一段合上。`t` 够高时内容才出现，所以没打开的封面不会遮住什么 |
| `offset` | 可选，世界单位的 `[dx, dy, dz]`：微调引擎自己那个镜头的看向点（表面留在原处；内容仍在表面上） |
| `shot` | 可选，`{ fill, yaw, pitch, eye, fx, keep, with }`，每项都可选：引擎怎样拍这个表面。`fill` 是它占画面的比例（默认 0.5），`yaw` 是偏离表面正面的角度，单位为度（默认：引擎依次试 ±12、±6 和 0），`pitch` 是在表面自身角度上增加的度数（默认 3），`eye` 是以世界单位给出的镜头高度，代替 `pitch`（用于需要仰视的广告牌），`fx` 是它的中心落在屏幕横向的位置，`keep` 用于平铺在地面上的字：一个世界坐标点 `[x, y, z]`（立在字后面那件东西的顶部），会保持在画面里（`space` 会自动设置）；`with`：这一页讲的东西，每件以世界坐标的 `[x, y, z, r]` 或一个盒子 `[x, y, z, 半宽, 半高]` 给出：引擎让其中一件和文字一起入镜（最多转 24 度，文字放到一侧，在字仍然够大的前提下往后退），`verify carrier` 会检查（`space` 按站点给每个载体自动设置） |

名为 `<name>.L` 和 `<name>.R` 的两个表面（套件里的书就是这样做的）也会让 `<name>` 作为整个展开页可用，它位于右页所在的平面上。

对于一张落在载体上的幻灯片，引擎会这样做：

- **镜头：载体和它的周围。** 这一页是世界里的一件东西，所以镜头里要有它周围的世界。表面占画面的一半（高度，宽表面则按宽度）；只有它最小的文字否则会小于 16 px 时，才多占一些（至多 80%）。镜头站在偏离表面正面 12° 的位置，表面略微偏离中心，使它旁边的场景露出来。引擎在两侧都试这个角度，然后试 8° 和正对，再试更近的距离，取第一个“表面和镜头之间没有任何不透明物体”的位置（载体自己的套件元素不算）。俯仰角取表面自身的角度再加 3°，或者来自 `shot.eye`。俯仰角上限为 80°。移动沿用普通路径。视图带有 `subject`（`{x, y, z, r}`，即这个表面）。
- **始终显示。** 载体只要在视野里就显示它的页面，无论当前是哪一页：去下一站的路上，镜头经过公交站的屏幕，屏幕上已经显示着它的告示。距离远时，文字连同物体一起淡入雾中。轮到这一页自己时，已经可见的文字保持不动；否则文字随着镜头移动淡入。这一页的其他元素（浮动的备注、页脚）照常出现和淡出。
- **在文字前面。** 挡在表面前面的东西会画在文字上面：雨、柱子、路人、玻璃。每一帧之前，引擎在各载体的屏幕区域内再渲染一次场景，把每块文字区域当作遮罩，使对应像素保持透明，再把结果叠在文字之上（`#d3-fg`）。文字被遮住的部分超过 8%，或者文字占了画面的一半以上（等于在画框里放了一张平面幻灯片）时，`carrier` 检查会判这一页失败。
- **接管。** 调用 `view(at)` 时会带上 `at.surface`（名字）和 `at.auto`（引擎自己的视图）。要接管，就返回一个带 `surface: at.surface` 的视图；其他任何返回值，对这一页都被忽略。例如 `return Object.assign({}, at.auto, { surface: at.surface, d: at.auto.d * 1.2 })`。
- **适配。** 内容按表面的宽高比重新排版并适配（见 [`deck-format.md`](deck-format.md)）。`__3deckAnchor.items()` 会报告每个元素的 `surface`、`tone`、`minPx`（720p 下稳定后最小的文字）和 `promoted`（被移到展开页的页面）。

### `api.point(name, target, opts)`

```js
if (api.point) {
  api.point('inlet', new THREE.Vector3(-4, 0.4, 2), { r: 0.7 });          // 固定位置
  api.point('bee', beeMesh, { r: 0.25 });                                  // 跟随物体的世界位置
  api.point('pipe', pipeMesh, { at: [0, 0.8, 0.12], r: 0.5 });            // 物体局部空间里的一个点
}
```

| 选项 | 含义 |
| --- | --- |
| `target` | 一个 `Vector3`（世界空间）或一个 `Object3D`（标注点跟随它，它移动时也跟着动） |
| `at` | 配合物体使用：它局部空间里的 `[x, y, z]`（默认是它的原点） |
| `r` | 被标注的东西有多大，世界单位（默认 0.6）。它决定镜头靠多近，也决定鼠标离点位多远还能选中它（屏幕上至少 28 px） |

对于 `data-at` 元素指向这些点的幻灯片：

- **镜头。** 引擎把这一页所有的点取进画面，并给标签留出空间，范围是幻灯片标题下面的那一带（每个点和它的 `r`，都在这一带半高的 60% 和半宽的 60% 以内），`fx` 为 0.5。角度来自你的 `view(at)`（它的 `yaw` 和 `pitch`）；目标和距离由引擎决定。`at.points` 列出点的名字，`at.frame` 是它们的包围球 `{x, y, z, r}`，所以 `view` 可以用它们。视图把这个球作为 `subject`。
- **接管。** 返回一个带 `points: at.points` 的视图，就能接管整个镜头。
- **混合页。** 同时有 `data-on` 和 `data-at` 的页面，以表面为主取景，并拉宽到所有点都入镜。
- **限制。** 标注是 DOM，画在画布上方：点前面的物体不会遮住它的标注点或标签。要保持视线畅通。

### 两者共同的规则

- **每帧。** `api.onFrame` 是一组回调 `(dt, cam, moving, progress)`；动效关闭时，返回 `true` 可以强制渲染一次。
- **何时隐藏。** 表面背对镜头、在屏幕之外，或者小于画面的约 4% 时，它的内容隐藏；引线标注在它的点位于镜头后面或屏幕之外、它所在页的标注点在屏幕上很小，或者它所在的页已经不在时隐藏（页面离开时，标签淡出，引线收回到标注点）。

## 联动：演示的文字带动场景

```js
// route 0..4：雨水路线一站一站亮起来
var cue = api.cue && api.cue('route', function (level, target) {
  stops.forEach(function (m, s) { m.uniforms.uFill.value = Math.max(0, Math.min(1, level - s)); });
}, { rate: 1.4 });
```

演示里带 `data-cue="route:3"` 的元素显示时，设定这个联动的目标值（见 deck-format.md）。引擎把 `level` 匀速推向目标（每秒 `rate` 个单位，默认 1.5；关掉动效时立即到位），变化期间每帧调用 `fn(level, target)`，到位后不再调用。本页没有显示的名字回到 0，所以 **level 为 0 时必须是场景原本的样子**。返回的句柄有 `level()` 和 `target()`，供需要它们的场景 `tick` 使用。

- **名字和范围。** 按文字所讲的东西起名（`storm`、`route`、`solar`），在场景文件开头写明每个名字的范围和每个值显示什么。可以用负值（`storm` −1 是小雨）。
- **联动可以改什么。** uniform、透明度、可见性、颜色、灯光强度：场景里已有东西的状态。所有东西在加载时建好；联动从不新建物体，也不加载任何东西。
- **运动。** 联动让东西动起来时（沿电缆流动的电流光点），用 `api.motion.each` 去动，这样 M 键和减少动态效果会冻结它；并给它的组标上 `userData.d3motion = 'cue'`，verify `calm` 不把它算进去。沿细线流动的着色器属于小运动（`// lint: small`）。
- **点位就是联动。** 每个点位本来就是联动：`data-cue="rotor"` 会在它上面亮起标记，并把它框进镜头。只有变化不止是标出一件东西时，才注册自己的联动。
- **静止时读得出。** 变化在静止画面里要看得出（更亮、更密、亮起来），也不能是信息唯一的出处：页面上的文字同样要说出来。

## 不要

- 加载外部模型、贴图、字体或网络资源。成品必须离线可放。
- 抄第三方代码。借思路，自己写代码。
- 往世界里放大段文字。标牌只写章节名，几个字。
- 让主体落在文字底下。截图检查文字区是安静的。
