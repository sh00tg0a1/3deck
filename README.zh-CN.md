<p align="center"><img src="logo/3deck-wordmark.svg" alt="3deck" width="420"></p>

<p align="center">把一份幻灯片放进一个 3D 世界。</p>

<p align="center"><a href="README.md">English</a> · <b>中文</b> · <a href="https://3deck.app/zh/">在线演示</a> · <a href="https://3deck.app/demo/tutorial/zh.html">使用教程</a></p>

3deck 是一个 Agent Skill，Claude Code 等支持 Skill 的编码 Agent 都能用。它以向导的方式，把一份幻灯片（写好的、草稿，或者只有大纲都行）做成 3D 演示：

- 幻灯片背后是一个 three.js 场景
- 每一章在场景里有自己的位置
- 翻页时镜头移到那里

成品是一个 HTML 文件，离线能放；没有 WebGL 时自动退回平面版。

<p align="center"><img src="docs/media/deepspace-zh.webp" alt="深空演示：从封面飞到月球、再到火星，引线标注出现在探测器旁边" width="860"></p>

<p align="center"><sub>深空演示：从封面飞到月球，再到火星。<a href="https://3deck.app/demo/deepspace/zh.html">打开这份演示</a> · <a href="https://3deck.app/zh/">全部在线演示</a></sub></p>

## 和别的幻灯片工具有什么不同

- **从你已有的幻灯片开始。** HTML、PPTX 或大纲都行。文字、页面顺序、分步出现的节奏都不动。交付前逐页比对文字，差一个字都不能通过。
- **文字放在该放的地方。** 两种方式由你选：
  - 融进场景：每页的文字落在它讲的那个东西上，镜头看着它。比如预警显示在公交站上方的公共大屏上，规则写在翻开的书里，引线标注钉在雨水箅子上。屏幕、告示板这类载体就是场景里的一个物体：取景时把它连同周围环境一起拍进来；镜头经过时它一直显示着自己那页的内容；雨和行人从它前面经过时会挡在文字前面。文字还可以印在地上、写在天上，或者像片头字幕那样向后仰着滑进来。
  - 浮在面板上：文字放在半透明面板里，场景是背后的舞台。
- **图表和联动。** 表格画成随每次翻页长出来的图表（柱状、折线、占比），文字还能带动场景：20:00 的柱子一出来雨就变大，雨水路线一站一站亮起来，图表的一行点亮它讲的那台风机。鼠标指向一行，对应的物件亮起；指向物件，对应的那一行突出出来。
- **场景贴合内容。** 可以选现成的场景；也可以不指定，由 Agent 用几行文字描述一个房间、花园、公园或街道，每章一个角落，引擎照着搭出来，不用写场景代码。
- **镜头平稳。** 转动和移动都有速度上限；太远的跳转用淡出淡入代替硬飞；文字等镜头到位再出现。环境动效有幅度上限，画面不晃。
- **元素库搭建。** 路灯、窗、屏幕、太阳能板、风机、树、指示牌、书、人物都出自同一个元素库，用同一套打光公式。即使是能力弱一些的模型来写新场景，效果也有保证。
- **向导式。** 每一步先给你看东西：章节表、场景候选、样张截图。你点头才往下走，中途可以回到任意一步。
- **有验收。** 一条命令用 Chrome 或 Edge 把整份演示走一遍，最后拼一张总览图。检查的内容：
  - 文字和原稿逐字一致；每页每步都能走到；快速连按不出错；关掉 WebGL 能退回平面版；成品是一个离线文件
  - 画面不晃、不闪；主体不被文字挡住；镜头不穿墙、不超速
  - 放进场景的文字够大、看得清；屏幕、告示板上的页面连同周围环境一起入画，文字前面没有东西挡着
  - 每张图表都画出来了，每个联动都指向场景里有的东西
  - 每个联动的行和物件都回应鼠标

## 环境准备

skill 的脚本由 Agent 在你的电脑上运行，所以需要先装好下面两样。skill 本身不依赖任何第三方包。

| 需要 | 版本 | 怎么查 | 没有的话 |
| --- | --- | --- | --- |
| Node.js | 22+（要用到它内置的 WebSocket） | `node --version` | [nodejs.org](https://nodejs.org/)，或 `nvm install 22` |
| Chrome、Edge 或 Chromium | 较新的版本 | — | 检查脚本用无界面模式驱动它。macOS、Linux、Windows 的常见安装位置都能自动找到（Windows 自带的 Edge 也行）；装在别处时设置 `CHROME=/path/to/browser` |

## 安装

```bash
npx skills add sh00tg0a1/3deck          # 选择装到哪些 Agent；加 -g 装到用户级
```

作为 Claude Code 插件安装：

```
/plugin install 3deck --marketplace sh00tg0a1/3deck
```

Claude Code 2.1.275 之前的版本要先添加市场：`/plugin marketplace add sh00tg0a1/3deck`，再 `/plugin install 3deck@3deck`。

也可以手动装：

```bash
git clone https://github.com/sh00tg0a1/3deck.git
cp -r 3deck/skills/3deck ~/.claude/skills/        # Claude Code，个人级
# 或者放进某个项目：cp -r 3deck/skills/3deck <项目>/.claude/skills/
mkdir -p ~/.dsh/skills && cp -r 3deck/skills/3deck ~/.dsh/skills/   # DeepSeek Harness，个人级（设置了 $DSH_HOME 就放到 $DSH_HOME/skills）
# 或者放进某个项目：cp -r 3deck/skills/3deck <项目>/.dsh/skills/
```

## 使用

把你手上有什么、想要什么告诉 Agent。几种常见的开场：

| 你手上有 | 可以这样说 |
| --- | --- |
| 一份 HTML 幻灯片 | 用 3deck 把 `slides/q3-review.html` 做成 3D 版。 |
| 一份 PPT | 用 3deck 把 `talk.pptx` 做成 3D 演示，文字一个字都不要改。 |
| 只有大纲 | 这是我的大纲 `outline.md`，用 3deck 先写成幻灯片，再放进一个贴合主题的 3D 场景。 |
| 想好了场景 | 用 3deck，场景用雨夜街道，每页的文字放在街上的东西上。 |
| 想好了房间 | 用 3deck。这场讲的是怎么办设计工作坊，给它搭一间白天的工作室。 |
| 已经做好了 3D 版 | 接着做 3D 版。·3D 版第 5 页的引线标注挡住了标题，修一下。·再出一个英文版。 |

向导从第 0 步开始。答案存在材料旁边的 `3deck.json`，下次说「接着做 3D 版」就从上次那一步继续。Skill 的完整说明见[中文文档](docs/zh-CN/SKILL.md)。

也可以直接用脚本：

```bash
S=~/.claude/skills/3deck/scripts
node $S/outline.mjs deck.html --init 3deck.json        # 章节表 + 草拟配置
node $S/build.mjs 3deck.json                           # 构建
node $S/verify.mjs build/deck-3d.html --source deck.html --out 3deck-verify   # 验收 + 总览图
```

放映快捷键：
- ← → 翻页（PageUp/PageDown 也行，翻页笔能直接用）
- Shift 跳页
- G 目录
- F 全屏
- M 动效开关
- B 或句号：黑屏，再按一次或按翻页键恢复
- 手机上左右滑动翻页；竖着拿时会提示横过来看，因为竖屏上 16:9 的页面太小，看不清字

镜头还在移动时再按一次翻页，会直接到达这一页，不会多翻一页。

页面文字是真正的 HTML 文字，用 CSS 3D 变换放进场景，投影时依然清晰，也能选中复制。系统开启了“减少动态效果”时，演示默认关闭动效，按 M 可以打开。

## 向导

| 步 | 做什么 | 给你看什么 |
| --- | --- | --- |
| 0 | 拿到材料：HTML、PPTX、大纲都行，先整理成「平面版」 | 平面版截图 |
| 1 | 列出章节 | 章节表：每页属于哪章、几步、多少字 |
| 2 | 选场景比喻、风格，以及文字放哪（融进场景或浮在面板上） | 三个候选，各附 ASCII 草图 |
| 3 | 定层次和顺序：哪些章是基础、放最底层，哪些是目标、放最高处；文字融进场景时，定每页落在哪个物体上 | 分区对应表、落位表 |
| 4 | 出样张 | 封面、各分区、结尾和转场连拍 |
| 5 | 做全片，跑验收 | 总览图和验收结果 |
| 6 | 交付 | 一个 HTML 文件 |

## 演示场景

每个场景配一份 10 页左右的主题演示，有中英两版，每一版都是单个 HTML 文件。[在浏览器里打开](https://3deck.app/zh/)。

<p align="center"><a href="https://3deck.app/zh/"><img src="site/shots/gallery.jpg" alt="演示场景" width="860"></a></p>

| 场景 | 演示主题 | 章节落位 | 文字 |
| --- | --- | --- | --- |
| `tower` 塔 | 数据平台是怎么一层层搭起来的 | 格构塔上的环形站，自下而上 | 站点屏幕、引线标注 |
| `deepspace` 深空 | 走出地球：深空探测简史 | 航线上的星体，由近及远 | 行星和探测器上的引线标注 |
| `meadow` 原野 | 花与传粉者 | 原野小路边的路标 | 步道解说牌、引线标注 |
| `rain` 雨天 | 城市怎样接住一场暴雨 | 雨夜街边亮灯的地方 | 公交站上方的公共大屏、告示、沿排水设施的引线标注 |
| `interior` 室内 | 开好一场复盘会 | 按描述生成的夜间会议室里的几个角落（不写场景代码） | 墙上显示屏、白板、便利贴墙、看板、铺在地上的时间线 |
| `toon` 卡通 | 小岛的能源从哪里来 | 小岛上的地标 | 风机铭牌、码头告示板、引线标注 |
| `garden` 花园 | 把空地变成社区花园 | 按描述生成的花园里的几处角落（不写场景代码） | 告示牌、立柱牌、印在草地上和写在天上的字、引线标注 |

向导也可以按你的内容新做一个比喻，比如太空电梯、工厂产线、地铁线路图。

## 在本地构建演示

```bash
for c in demo/*/3deck.json; do node skills/3deck/scripts/build.mjs "$c"; done
open demo/tower/build/zh.html
```

## 目录

```text
skills/3deck/
  SKILL.md                 向导本身
  scripts/                 outline.mjs · build.mjs · lint.mjs · verify.mjs
  assets/engine/           翻页运行时、3D 舞台、元素库、场景内文字
  assets/scenes/           现成场景 + _template.js
  assets/deck-starter.html 平面版起始模板
  assets/vendor/           three.js r149（MIT）
  references/              平面版格式、配置、场景比喻、视觉规则、场景接口、常见问题、验收（英文）
docs/zh-CN/                 skill 文档的中文版（SKILL.md 和 references）
docs/media/                 README 里的演示动图
demo/<场景>/                各场景的主题演示（中、英）和配置
evals/                     skill 的测试用例（也要用小模型跑）
site/                      GitHub Pages 首页
logo/                      标志
```

## 许可证

MIT。`skills/3deck/assets/vendor/three.min.js` 是 [three.js](https://github.com/mrdoob/three.js) r149，MIT 许可，许可证文本见同目录的 `THREE-LICENSE.txt`。
