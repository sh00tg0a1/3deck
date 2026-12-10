#!/usr/bin/env node
// Write the GitHub Pages landing pages, each one self-contained HTML file (logo and thumbnails inlined).
//
// usage: node site/make.mjs <out-dir>      writes <out-dir>/index.html (English) and <out-dir>/zh/index.html
// Thumbnails come from site/shots/<scene>.jpg; the demo decks themselves are built by skills/3deck/scripts/build.mjs.
// Each card also holds a short clip of its demo, site/clips/<scene>-<lang>.mp4 (made by site/record.mjs), inlined. With a
// mouse it plays while the pointer (or keyboard focus) is on its card; a touch screen plays it while the card is on
// screen; with reduced motion it never plays and the still thumbnail stays.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'site', 'shots');
const CLIPS = path.join(ROOT, 'site', 'clips');
const REPO = 'https://github.com/sh00tg0a1/3deck';

// scene, name en/zh, topic en/zh, where the chapters go en/zh
const SCENES = [
  [
    "tower",
    "Tower",
    "塔",
    "How a data platform is built, layer by layer",
    "数据平台是怎么一层层搭起来的",
    "Ring stations up a lattice tower, bottom-up",
    "格构塔上的环形站，自下而上"
  ],
  [
    "deepspace",
    "Deep space",
    "深空",
    "Leaving Earth: a short history of deep-space exploration",
    "走出地球：深空探测简史",
    "Bodies along a route, near to far",
    "航线上的星体，由近及远"
  ],
  [
    "meadow",
    "Meadow",
    "原野",
    "Flowers and their pollinators",
    "花与传粉者",
    "Waypoints on a meadow path",
    "原野小路边的路标"
  ],
  [
    "rain",
    "Rain",
    "雨天",
    "How a city catches a rainstorm",
    "城市怎样接住一场暴雨",
    "Lit places along a rainy street",
    "雨夜街边亮灯的地方"
  ],
  [
    "interior",
    "Interior",
    "室内",
    "Running a good retrospective",
    "开好一场复盘会",
    "Stations in a meeting room built from a description",
    "按描述生成的会议室里的几个角落"
  ],
  [
    "toon",
    "Cartoon",
    "卡通",
    "Where an island gets its energy",
    "小岛的能源从哪里来",
    "Landmarks around a small island",
    "小岛上的地标"
  ],
  [
    "garden",
    "Garden",
    "花园",
    "Turning an empty lot into a community garden",
    "把空地变成社区花园",
    "Corners of a garden built from a description",
    "按描述生成的花园里的几处角落"
  ],
  [
    "techdoc",
    "Tower · floating text",
    "塔 · 浮动文字",
    "How to write a technical design",
    "怎么写一份技术方案",
    "Words on glass panels on the left, the tower on the right",
    "文字在左侧玻璃面板上，塔在右边"
  ],
  [
    "tutorial",
    "Level map",
    "关卡地图",
    "The 3deck tutorial",
    "3deck 使用教程",
    "Level by level across a cartoon map, in a scene written for this talk",
    "卡通地图上一关一关往前走，场景是为这份讲稿专门写的"
  ]
];

const TEXT = {
  "en": {
    "lang": "en",
    "title": "3deck — put your slides inside a 3D world",
    "tag": "Put your slides inside a 3D world.",
    "intro": "3deck is an Agent Skill for Claude Code and other coding agents. A step-by-step wizard turns a finished slide deck into one HTML file that plays offline: a three.js world behind the slides, a place in it for each chapter, and a camera that travels there as you advance.",
    "tutorial": "Tutorial",
    "tutorial_note": "New here? Watch the tutorial: a 3D deck made with 3deck itself →",
    "switch": "中文",
    "switch_href": "zh/",
    "switch_lang": "zh-CN",
    "demos": "Demos",
    "demos_note": "Nine demos, each with a themed deck. Every demo is a single HTML file. ← → navigate, G contents, M motion off.",
    "open": "Open",
    "alt": "中文版",
    "alt_lang": "zh-CN",
    "own": "en",
    "other": "zh",
    "wizard": "The wizard",
    "wizard_note": "Every step shows you something and waits for your go-ahead.",
    "steps": [
      [
        "Material",
        "HTML, PPTX or an outline becomes a flat deck"
      ],
      [
        "Chapters",
        "a table of every slide and its chapter"
      ],
      [
        "Scene",
        "three candidates with sketches"
      ],
      [
        "Layers",
        "which chapters are foundations, which are goals"
      ],
      [
        "Samples",
        "cover, zones, end and a transition filmstrip"
      ],
      [
        "Verify",
        "text, every step, rapid presses, no WebGL, one file"
      ],
      [
        "Deliver",
        "a single HTML file that plays offline"
      ]
    ],
    "install": "Install",
    "install_note": "Needs Node.js 22+ and Chrome; nothing else to install. Then tell your agent: “Use 3deck to turn my slides into a 3D version.”",
    "foot": "MIT licensed · three.js r149 (MIT)",
    "up": ""
  },
  "zh": {
    "lang": "zh-CN",
    "title": "3deck：把幻灯片放进一个 3D 世界",
    "tag": "把一份幻灯片放进一个 3D 世界。",
    "intro": "3deck 是一个 Agent Skill，Claude Code 等编码 Agent 都能用。它用一步步的向导，把写好的幻灯片做成一个离线可放的 HTML 文件：幻灯片背后是一个 three.js 场景，每一章在场景里有自己的位置，翻页时镜头移到那里。",
    "tutorial": "使用教程",
    "tutorial_note": "第一次用？看使用教程，它本身就是用 3deck 做的 3D 演示 →",
    "switch": "English",
    "switch_href": "../",
    "switch_lang": "en",
    "demos": "演示",
    "demos_note": "九个演示，各配一份主题讲稿，每个都是单个 HTML 文件。← → 翻页，G 目录，M 关掉动效。",
    "open": "打开",
    "alt": "English",
    "alt_lang": "en",
    "own": "zh",
    "other": "en",
    "wizard": "向导",
    "wizard_note": "每一步都先给你看，你点头才往下走。",
    "steps": [
      [
        "材料",
        "HTML、PPTX 或大纲，先整理成平面版"
      ],
      [
        "章节",
        "每页属于哪一章，一张表看清"
      ],
      [
        "场景",
        "三个候选，各附草图"
      ],
      [
        "层次",
        "哪些章是基础，哪些是目标"
      ],
      [
        "样张",
        "封面、各分区、结尾和转场连拍"
      ],
      [
        "验收",
        "文字、每一步、快速连按、无 WebGL、单文件"
      ],
      [
        "交付",
        "单个 HTML 文件，离线能放"
      ]
    ],
    "install": "安装",
    "install_note": "需要 Node.js 22+ 和 Chrome，不用装别的。装好后对 Agent 说：「用 3deck 把我的幻灯片做成 3D 版。」",
    "foot": "MIT 许可 · three.js r149（MIT）",
    "up": "../"
  }
};

const CSS = "\n:root{--bg:#05070B;--panel:#0B111A;--line:rgba(150,200,250,.16);--ink:#EAF2FA;--mute:rgba(205,222,240,.68);--acc:#4FD8FF}\n*{box-sizing:border-box}\nhtml,body{margin:0;background:var(--bg);color:var(--ink);\n  font:16px/1.65 system-ui,-apple-system,\"PingFang SC\",\"Hiragino Sans GB\",\"Microsoft YaHei\",sans-serif}\na{color:var(--acc);text-decoration:none}a:hover{text-decoration:underline}\n.wrap{max-width:1120px;margin:0 auto;padding:0 16px}\nheader{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:20px 0}\nheader img{height:44px;width:auto}\nheader nav{display:flex;gap:18px;font-size:14px}\n.hero{padding:48px 0 40px;border-bottom:1px solid var(--line)}\n.hero h1{font-size:clamp(26px,5vw,44px);line-height:1.25;margin:0 0 18px;font-weight:700;max-width:880px}\n.hero p{color:var(--mute);max-width:760px;margin:0}\n.hero p.tut{margin-top:16px;font-size:15px}\nsection{padding:44px 0;border-bottom:1px solid var(--line)}\nh2{font-size:22px;margin:0 0 6px}\n.note{color:var(--mute);margin:0 0 22px;font-size:15px}\n.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:18px}\n.card{background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden;display:flex;flex-direction:column}\n.card .shot{display:block;aspect-ratio:16/9;background:#000;position:relative}\n.card .shot img{width:100%;height:100%;object-fit:cover;display:block}\n.card .shot video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .4s}\n.card .shot video.on{opacity:1}\n.card .body{padding:14px 16px 16px;display:flex;flex-direction:column;gap:4px;flex:1}\n.card .name{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--acc)}\n.card h3{margin:0;font-size:17px;line-height:1.4}\n.card p{margin:0;color:var(--mute);font-size:14px}\n.card .links{margin-top:auto;padding-top:10px;display:flex;gap:16px;font-size:14px}\nol.steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:10px;counter-reset:s}\n@media(max-width:1000px){ol.steps{grid-template-columns:repeat(4,minmax(0,1fr))}}\n@media(max-width:600px){ol.steps{grid-template-columns:1fr}}\nol.steps li{counter-increment:s;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px;\n  font-size:14px;color:var(--mute)}\nol.steps li b{display:block;color:var(--ink);font-size:15px;margin-bottom:2px}\nol.steps li b::before{content:counter(s) \"  \";color:var(--acc);font-variant-numeric:tabular-nums}\npre{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:14px 16px;overflow-x:auto;margin:0 0 12px;\n  font:13px/1.6 ui-monospace,\"SF Mono\",Menlo,Consolas,monospace;color:#CFE6F7}\nfooter{padding:28px 0 40px;color:var(--mute);font-size:13px}\n.brand{font-family:\"SF Pro Display\",\"Inter\",\"Helvetica Neue\",Arial,sans-serif;font-weight:700;letter-spacing:-.02em;color:var(--ink);font-size:1.06em}\n.brand span{color:var(--acc)}\n";

// the name as the logo writes it: bold, set tight, the 3 in the accent colour
const BRAND = '<span class="brand"><span>3</span>deck</span>';
const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const dataUri = (p, mime) => `data:${mime};base64,` + fs.readFileSync(p).toString('base64');

// plays a card's clip while the pointer is on it (a touch screen: while it is on screen); reduced motion keeps the still
const PLAY = `(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const load = v => {
    if (v.src) return;
    const b = atob(document.getElementById(v.dataset.clip).textContent.trim()), u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    v.preload = 'auto';
    v.src = URL.createObjectURL(new Blob([u], { type: 'video/mp4' }));
  };
  const play = v => { clearTimeout(v.t); v.want = true; load(v); v.play().catch(() => {}); };
  // fade back to the still, then rewind so the next hover starts from the top
  const stop = v => {
    v.want = false; v.pause(); v.classList.remove('on');
    clearTimeout(v.t); v.t = setTimeout(() => { if (!v.want) v.currentTime = 0; }, 400);
  };
  const vids = [...document.querySelectorAll('video[data-clip]')];
  vids.forEach(v => v.addEventListener('playing', () => { if (v.want) v.classList.add('on'); }));
  const seen = f => {
    if (!('IntersectionObserver' in window)) return vids.forEach(v => f(v, true));
    const io = new IntersectionObserver(es => es.forEach(en => f(en.target, en.isIntersecting, io)), { threshold: 0.35 });
    vids.forEach(v => io.observe(v));
  };
  if (matchMedia('(hover: hover)').matches) {
    vids.forEach(v => {
      const card = v.closest('.card');
      card.addEventListener('mouseenter', () => play(v));
      card.addEventListener('mouseleave', () => stop(v));
      card.addEventListener('focusin', () => play(v));
      card.addEventListener('focusout', e => { if (!card.contains(e.relatedTarget) && !card.matches(':hover')) stop(v); });
    });
    // decode a clip once its card comes on screen, so a hover starts at once
    seen((v, on, io) => { if (on) { load(v); if (io) io.unobserve(v); } });
  } else seen((v, on) => (on ? play(v) : stop(v)));
})();`;

const page = t => {
  const up = t.up;
  const clips = [];
  const cards = SCENES.map(([s, nEn, nZh, tEn, tZh, wEn, wZh]) => {
    const zh = t.own === 'zh';
    const [name, topic, where] = zh ? [nZh, tZh, wZh] : [nEn, tEn, wEn];
    const shot = path.join(SHOTS, `${s}.jpg`);
    if (!fs.existsSync(shot)) { console.error(`make: missing thumbnail ${shot}`); process.exit(1); }
    const own = `${up}demo/${s}/${t.own}.html`, other = `${up}demo/${s}/${t.other}.html`;
    const clip = path.join(CLIPS, `${s}-${t.own}.mp4`), hasClip = fs.existsSync(clip);
    if (hasClip) clips.push(`<script type="application/octet-stream" id="clip-${s}">${fs.readFileSync(clip).toString('base64')}</script>`);
    else console.error(`make: no clip ${path.relative(ROOT, clip)}; the card shows the still only`);
    const video = hasClip ? `<video muted loop playsinline preload="none" aria-hidden="true" data-clip="clip-${s}"></video>` : '';
    return `      <article class="card">
        <a class="shot" href="${own}"><img src="${dataUri(shot, 'image/jpeg')}" alt="${e(name)}" width="640" height="360">${video}</a>
        <div class="body">
          <span class="name">${e(name)}</span>
          <h3>${e(topic)}</h3>
          <p>${e(where)}</p>
          <div class="links"><a href="${own}">${t.open} →</a><a href="${other}" lang="${t.alt_lang}">${t.alt}</a></div>
        </div>
      </article>`;
  });
  const tut = `${up}demo/tutorial/${t.own}.html`;
  const steps = t.steps.map(([a, b]) => `      <li><b>${e(a)}</b>${e(b)}</li>`).join('\n');
  const icon = dataUri(path.join(ROOT, 'logo', '3deck.svg'), 'image/svg+xml');
  const mark = dataUri(path.join(ROOT, 'logo', '3deck-wordmark.svg'), 'image/svg+xml');
  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(t.title)}</title>
<meta name="description" content="${e(t.tag)}">
<link rel="icon" href="${icon}" type="image/svg+xml">
<style>${CSS}</style>
</head>
<body>
<div class="wrap">
  <header>
    <img src="${mark}" alt="3deck" width="141" height="44">
    <nav><a href="${tut}">${t.tutorial}</a><a href="${t.switch_href}" lang="${t.switch_lang}">${t.switch}</a><a href="${REPO}">GitHub</a></nav>
  </header>
  <div class="hero">
    <h1>${e(t.tag)}</h1>
    <p>${e(t.intro).replace(/^3deck/, BRAND)}</p>
    <p class="tut"><a href="${tut}">${e(t.tutorial_note)}</a></p>
  </div>
  <section>
    <h2>${t.demos}</h2>
    <p class="note">${e(t.demos_note)}</p>
    <div class="grid">
${cards.join('\n')}
    </div>
  </section>
  <section>
    <h2>${t.wizard}</h2>
    <p class="note">${e(t.wizard_note)}</p>
    <ol class="steps">
${steps}
    </ol>
  </section>
  <section>
    <h2>${t.install}</h2>
    <pre>npx skills add sh00tg0a1/3deck</pre>
    <p class="note">${e(t.install_note)}</p>
  </section>
  <footer>${e(t.foot)} · <a href="${REPO}">github.com/sh00tg0a1/3deck</a></footer>
</div>
${clips.join('\n')}
<script>${PLAY}</script>
</body>
</html>
`;
};

if (process.argv.length !== 3) { console.error('usage: node site/make.mjs <out-dir>'); process.exit(1); }
const out = process.argv[2];
for (const [key, rel] of [['en', 'index.html'], ['zh', 'zh/index.html']]) {
  const f = path.join(out, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, page(TEXT[key]));
  console.log(`${f}  ${Math.round(fs.statSync(f).size / 1024).toLocaleString('en-US')} KB`);
}
