#!/usr/bin/env node
// Give each demo page in the built site a title that says what it is, a description, its address and the other language's
// for search engines, and share tags (Open Graph and an X card), so a link to a demo shows its own picture,
// site/share/<scene>-<lang>.jpg (made by site/cards.mjs, copied into the site by make.mjs).
// usage: node site/share.mjs <site-dir>     after the demos are copied to <site-dir>/demo/<scene>/<lang>.html
// The title replaces the deck's own and the tags go after it; a page that has them already is left alone.
import fs from 'node:fs';
import path from 'node:path';
import { SCENES, SITE } from './scenes.mjs';

const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const die = m => { console.error('share: ' + m); process.exit(1); };
const WORDS = {
  en: {
    title: topic => `${topic} · 3D slides made with 3deck`,
    desc: topic => `${topic}. A slide deck inside a 3D world, made with 3deck: one HTML file that plays offline.`,
    alt: (name, where) => `${name} demo: ${where}`,
    locale: 'en_US'
  },
  zh: {
    title: topic => `${topic} · 用 3deck 做的 3D 演示`,
    desc: topic => `${topic}。用 3deck 做的 3D 幻灯片：一个 HTML 文件，离线能放。`,
    alt: (name, where) => `${name}演示：${where}`,
    locale: 'zh_CN'
  }
};

if (process.argv.length !== 3) die('usage: node site/share.mjs <site-dir>');
const dir = process.argv[2];
for (const [s, nEn, nZh, tEn, tZh, wEn, wZh] of SCENES) for (const l of ['en', 'zh']) {
  const f = path.join(dir, 'demo', s, `${l}.html`);
  if (!fs.existsSync(f)) die(`missing ${f}`);
  const html = fs.readFileSync(f, 'utf8');
  if (html.includes('property="og:')) { console.log(`${f}  has share tags already`); continue; }
  const from = html.indexOf('<title>'), at = html.indexOf('</title>');
  if (from < 0 || at < 0) die(`${f} has no <title>`);
  const w = WORDS[l], [name, topic, where] = l === 'zh' ? [nZh, tZh, wZh] : [nEn, tEn, wEn];
  const tags = [
    `<meta name="description" content="${e(w.desc(topic))}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="3deck">`,
    `<meta property="og:url" content="${SITE}demo/${s}/${l}.html">`,
    `<meta property="og:title" content="${e(w.title(topic))}">`,
    `<meta property="og:description" content="${e(w.desc(topic))}">`,
    `<meta property="og:image" content="${SITE}share/${s}-${l}.jpg">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${e(w.alt(name, where))}">`,
    `<meta property="og:locale" content="${w.locale}">`,
    `<meta property="og:locale:alternate" content="${WORDS[l === 'zh' ? 'en' : 'zh'].locale}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<link rel="canonical" href="${SITE}demo/${s}/${l}.html">`,
    `<link rel="alternate" hreflang="en" href="${SITE}demo/${s}/en.html">`,
    `<link rel="alternate" hreflang="zh-CN" href="${SITE}demo/${s}/zh.html">`,
    `<link rel="alternate" hreflang="x-default" href="${SITE}demo/${s}/en.html">`
  ];
  const title = `<title>${e(w.title(topic))}</title>`;
  fs.writeFileSync(f, html.slice(0, from) + title + '\n' + tags.join('\n') + html.slice(at + '</title>'.length));
  console.log(`${f}  share tags`);
}
