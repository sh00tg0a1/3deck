#!/usr/bin/env node
// Write the GitHub Pages landing pages, each one self-contained HTML file (logo and thumbnails inlined).
//
// usage: node site/make.mjs <out-dir>      writes <out-dir>/index.html (English) and <out-dir>/zh/index.html
// Thumbnails come from site/shots/<scene>.jpg; the demo decks themselves are built by skills/3deck/scripts/build.mjs.
// Each card also holds a short clip of its demo, site/clips/<scene>-<lang>.mp4 (made by site/record.mjs), inlined. With a
// mouse it plays while the pointer (or keyboard focus) is on its card; a touch screen plays it while the card is on
// screen; with reduced motion it never plays and the still thumbnail stays.
// Under the intro runs the opening reel, site/hero-<lang>.mp4 (node site/record.mjs --hero), inlined too: it plays on its
// own, muted and looping, with a button to pause it; with reduced motion its still (site/shots/hero-<lang>.jpg) stays.
// The share images, site/share/*.jpg (made by site/cards.mjs), are copied to <out-dir>/share/: the one place the pages
// point outside themselves, for the link previews other sites draw. Also <out-dir>/sitemap.xml and robots.txt for search
// engines.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENES, SITE, REPO } from './scenes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'site', 'shots');
const CLIPS = path.join(ROOT, 'site', 'clips');

const TEXT = {
  "en": {
    "lang": "en",
    "title": "3deck — turn your slides into a 3D presentation | Agent Skill for Claude Code",
    "tag": "Put your slides inside a 3D world.",
    "intro": "3deck is an Agent Skill for Claude Code and other coding agents. A step-by-step wizard turns a finished slide deck into one HTML file that plays offline: a three.js world behind the slides, a place in it for each chapter, and a camera that travels there as you advance.",
    "tutorial": "Tutorial",
    "tutorial_note": "New here? Watch the tutorial: a 3D deck made with 3deck itself →",
    "share": "An Agent Skill for Claude Code and other coding agents: it turns a finished slide deck into one HTML file, with a three.js world behind the slides and a camera that travels as you advance. Nine demos to try.",
    "reel": "Recorded from four of the demos below.",
    "reel_label": "Four demo decks playing: each cover gives way and the camera flies to the first chapter",
    "pause": "Pause",
    "play": "Play",
    "locale": "en_US",
    "keywords": "3D presentation, 3D slides, PowerPoint to 3D, PPTX, three.js, WebGL, Agent Skill, Claude Code, AI presentation",
    "switch": "中文",
    "switch_href": "zh/",
    "switch_lang": "zh-CN",
    "demos": "Demos",
    "demos_note": "Nine demos, each with a themed deck. Every demo is a single HTML file. ← → navigate, G contents, M motion off.",
    "star": "Star on GitHub",
    "star_note": "Like what you see? Star 3deck on GitHub",
    "open": "Open",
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
    "title": "3deck：把幻灯片和 PPT 做成 3D 演示 | Claude Code Agent Skill",
    "tag": "把一份幻灯片放进一个 3D 世界。",
    "intro": "3deck 是一个 Agent Skill，Claude Code 等编码 Agent 都能用。它用一步步的向导，把写好的幻灯片做成一个离线可放的 HTML 文件：幻灯片背后是一个 three.js 场景，每一章在场景里有自己的位置，翻页时镜头移到那里。",
    "tutorial": "使用教程",
    "tutorial_note": "第一次用？看使用教程，它本身就是用 3deck 做的 3D 演示 →",
    "share": "一个 Agent Skill，Claude Code 等编码 Agent 都能用：把写好的幻灯片做成一个 HTML 文件，幻灯片背后是 three.js 场景，翻页时镜头在里面移动。九个演示可以直接看。",
    "reel": "录自下面的四个演示。",
    "reel_label": "四个演示放映的样子：封面退开，镜头飞到第一章",
    "pause": "暂停",
    "play": "播放",
    "locale": "zh_CN",
    "keywords": "3D 演示, 3D 幻灯片, PPT 转 3D, PPTX, three.js, WebGL, Agent Skill, Claude Code, AI 做 PPT",
    "switch": "English",
    "switch_href": "../",
    "switch_lang": "en",
    "demos": "演示",
    "demos_note": "九个演示，各配一份主题讲稿，每个都是单个 HTML 文件。← → 翻页，G 目录，M 关掉动效。",
    "star": "GitHub 点星",
    "star_note": "喜欢的话，去 GitHub 点个 star",
    "open": "打开",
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

const CSS = "\n:root{--bg:#05070B;--panel:#0B111A;--line:rgba(150,200,250,.16);--ink:#EAF2FA;--mute:rgba(205,222,240,.68);--acc:#4FD8FF}\n*{box-sizing:border-box}\nhtml,body{margin:0;background:var(--bg);color:var(--ink);\n  font:16px/1.65 system-ui,-apple-system,\"PingFang SC\",\"Hiragino Sans GB\",\"Microsoft YaHei\",sans-serif}\na{color:var(--acc);text-decoration:none}a:hover{text-decoration:underline}\n.wrap{max-width:1120px;margin:0 auto;padding:0 16px}\nheader{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:20px 0}\nheader img{height:44px;width:auto}\nheader nav{display:flex;gap:18px;font-size:14px}\nheader nav a{white-space:nowrap}\n@media(max-width:480px){header{flex-wrap:wrap}}\n.hero{padding:48px 0 40px;border-bottom:1px solid var(--line)}\n.hero h1{font-size:clamp(26px,5vw,44px);line-height:1.25;margin:0 0 18px;font-weight:700;max-width:880px;text-wrap:balance}\n:lang(zh) .hero h1{word-break:keep-all}\n.hero p{color:var(--mute);max-width:760px;margin:0}\n.hero p.tut{margin-top:16px;font-size:15px}\n.reel{margin:28px 0 0;max-width:max(560px,calc((100vh - 360px) * 16 / 9))}\n.reel .screen{position:relative;aspect-ratio:16/9;background:#000;border:1px solid var(--line);border-radius:14px;overflow:hidden}\n.reel video{display:block;width:100%;height:100%;object-fit:cover}\n.reel button{position:absolute;right:12px;bottom:12px;width:40px;height:40px;padding:0;border-radius:50%;cursor:pointer;\n  border:1px solid rgba(234,242,250,.32);background:rgba(5,7,11,.62);color:var(--ink);display:grid;place-items:center}\n.reel button:hover{background:rgba(5,7,11,.86)}\n.reel button:focus-visible{outline:2px solid var(--acc);outline-offset:2px}\n.reel button svg{width:14px;height:14px;fill:currentColor}\n.reel button[data-state=pause] .i-play,.reel button[data-state=play] .i-pause{display:none}\n.reel figcaption{color:var(--mute);font-size:13px;margin-top:8px}\nsection{padding:44px 0;border-bottom:1px solid var(--line)}\nh2{font-size:22px;margin:0 0 6px}\n.note{color:var(--mute);margin:0 0 22px;font-size:15px}\n.star{margin:24px 0 0;font-size:15px}\n.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:18px}\n.card{background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden;display:flex;flex-direction:column}\n.card .shot{display:block;aspect-ratio:16/9;background:#000;position:relative}\n.card .shot img{width:100%;height:100%;object-fit:cover;display:block}\n.card .shot video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .4s}\n.card .shot video.on{opacity:1}\n.card .body{padding:14px 16px 16px;display:flex;flex-direction:column;gap:4px;flex:1}\n.card .name{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--acc)}\n.card h3{margin:0;font-size:17px;line-height:1.4}\n.card p{margin:0;color:var(--mute);font-size:14px}\n.card .links{margin-top:auto;padding-top:10px;display:flex;gap:16px;font-size:14px}\nol.steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:10px;counter-reset:s}\n@media(max-width:1000px){ol.steps{grid-template-columns:repeat(4,minmax(0,1fr))}}\n@media(max-width:600px){ol.steps{grid-template-columns:1fr}}\nol.steps li{counter-increment:s;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px;\n  font-size:14px;color:var(--mute)}\nol.steps li b{display:block;color:var(--ink);font-size:15px;margin-bottom:2px}\nol.steps li b::before{content:counter(s) \"  \";color:var(--acc);font-variant-numeric:tabular-nums}\npre{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:14px 16px;overflow-x:auto;margin:0 0 12px;\n  font:13px/1.6 ui-monospace,\"SF Mono\",Menlo,Consolas,monospace;color:#CFE6F7}\nfooter{padding:28px 0 40px;color:var(--mute);font-size:13px}\n.brand{font-family:\"SF Pro Display\",\"Inter\",\"Helvetica Neue\",Arial,sans-serif;font-weight:700;letter-spacing:-.02em;color:var(--ink);font-size:1.06em}\n.brand span{color:var(--acc)}\n";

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

// the opening reel: plays on its own while it is on screen, until the button pauses it; reduced motion keeps the still
const REEL = `(() => {
  const v = document.getElementById('reel-video'), b = document.getElementById('reel-button');
  let loaded = false, seen = true, held = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const load = () => {
    if (loaded) return;
    loaded = true;
    const s = atob(document.getElementById('reel').textContent.trim()), u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    v.src = URL.createObjectURL(new Blob([u], { type: 'video/mp4' }));
  };
  const show = () => {
    b.dataset.state = v.paused ? 'play' : 'pause';
    b.setAttribute('aria-label', v.paused ? b.dataset.play : b.dataset.pause);
  };
  const go = () => { if (held || !seen) return v.pause(); load(); v.play().catch(() => {}); };
  v.addEventListener('play', show);
  v.addEventListener('pause', show);
  b.addEventListener('click', () => { held = !v.paused; if (!held) seen = true; go(); });
  if ('IntersectionObserver' in window)
    new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; go(); }, { threshold: 0.2 }).observe(v);
  show();
  go();
})();`;

const page = t => {
  const up = t.up;
  const clips = [];
  const cards = SCENES.map(([s, nEn, nZh, tEn, tZh, wEn, wZh]) => {
    const zh = t.own === 'zh';
    const [name, topic, where] = zh ? [nZh, tZh, wZh] : [nEn, tEn, wEn];
    const shot = path.join(SHOTS, `${s}.jpg`);
    if (!fs.existsSync(shot)) { console.error(`make: missing thumbnail ${shot}`); process.exit(1); }
    const own = `${up}demo/${s}/${t.own}.html`;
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
          <div class="links"><a href="${own}">${t.open} →</a></div>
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
<meta name="description" content="${e(t.share)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="3deck">
<meta property="og:url" content="${SITE}${up ? 'zh/' : ''}">
<meta property="og:title" content="${e(t.title)}">
<meta property="og:description" content="${e(t.share)}">
<meta property="og:image" content="${SITE}share/3deck-${t.own}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${e(t.tag)}">
<meta property="og:locale" content="${t.locale}">
<meta property="og:locale:alternate" content="${TEXT[t.other].locale}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${SITE}${up ? 'zh/' : ''}">
<link rel="alternate" hreflang="en" href="${SITE}">
<link rel="alternate" hreflang="zh-CN" href="${SITE}zh/">
<link rel="alternate" hreflang="x-default" href="${SITE}">
<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'SoftwareSourceCode', name: '3deck', url: `${SITE}${up ? 'zh/' : ''}`,
    description: t.share, inLanguage: t.lang, codeRepository: REPO, programmingLanguage: 'JavaScript',
    license: 'https://opensource.org/licenses/MIT', image: `${SITE}share/3deck-${t.own}.jpg`,
    keywords: t.keywords
  }).replace(/</g, '\\u003c')}</script>
<link rel="icon" href="${icon}" type="image/svg+xml">
<style>${CSS}</style>
</head>
<body>
<div class="wrap">
  <header>
    <img src="${mark}" alt="3deck" width="141" height="44">
    <nav><a href="${tut}">${t.tutorial}</a><a href="${t.switch_href}" lang="${t.switch_lang}">${t.switch}</a><a href="${REPO}">★ ${e(t.star)}</a></nav>
  </header>
  <div class="hero">
    <h1>${e(t.tag)}</h1>
    <p>${e(t.intro).replace(/^3deck/, BRAND)}</p>
    <figure class="reel">
      <div class="screen">
        <video id="reel-video" muted loop playsinline preload="none" width="960" height="540" aria-label="${e(t.reel_label)}"
          poster="${dataUri(path.join(SHOTS, `hero-${t.own}.jpg`), 'image/jpeg')}"></video>
        <button type="button" id="reel-button" data-state="play" data-play="${e(t.play)}" data-pause="${e(t.pause)}" aria-label="${e(t.play)}"><svg class="i-pause" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h3.6v12H3zM9.4 2H13v12H9.4z"/></svg><svg class="i-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1.5 14 8 4 14.5z"/></svg></button>
      </div>
      <figcaption>${e(t.reel)}</figcaption>
    </figure>
    <p class="tut"><a href="${tut}">${e(t.tutorial_note)}</a></p>
  </div>
<script type="application/octet-stream" id="reel">${fs.readFileSync(path.join(ROOT, 'site', `hero-${t.own}.mp4`)).toString('base64')}</script>
<script>${REEL}</script>
  <section>
    <h2>${t.demos}</h2>
    <p class="note">${e(t.demos_note)}</p>
    <div class="grid">
${cards.join('\n')}
    </div>
    <p class="star"><a href="${REPO}">★ ${e(t.star_note)}</a></p>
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
const share = path.join(ROOT, 'site', 'share');
const cards = ['3deck-en.jpg', '3deck-zh.jpg', ...SCENES.flatMap(([s]) => [`${s}-en.jpg`, `${s}-zh.jpg`])];
for (const c of cards) if (!fs.existsSync(path.join(share, c))) { console.error(`make: missing share image site/share/${c}; run node site/cards.mjs`); process.exit(1); }
fs.mkdirSync(path.join(out, 'share'), { recursive: true });
for (const c of cards) fs.copyFileSync(path.join(share, c), path.join(out, 'share', c));
// the sitemap lists every page with its other language; robots.txt points to it
const pair = (en, zh) => [en, zh].map(loc => `  <url><loc>${SITE}${loc}</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${SITE}${en}"/>
    <xhtml:link rel="alternate" hreflang="zh-CN" href="${SITE}${zh}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${en}"/>
  </url>`).join('\n');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[pair('', 'zh/'), ...SCENES.map(([s]) => pair(`demo/${s}/en.html`, `demo/${s}/zh.html`))].join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
for (const [key, rel] of [['en', 'index.html'], ['zh', 'zh/index.html']]) {
  const f = path.join(out, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, page(TEXT[key]));
  console.log(`${f}  ${Math.round(fs.statSync(f).size / 1024).toLocaleString('en-US')} KB`);
}
