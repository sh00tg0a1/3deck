#!/usr/bin/env node
// Make the share images, the pictures other sites show when someone posts a link to the site (Open Graph / X cards):
//   site/share/<scene>-<lang>.jpg   each demo as it plays, on the first page of its first chapter (or the page in PICK)
//   site/share/3deck-<lang>.jpg     the landing pages': the name, the line under it, and one demo in a frame (LEAD)
// All 1200x630. usage: node site/cards.mjs [scene ...]    (default: every scene, and the landing pages' card)
//                     node site/cards.mjs --lead           the landing pages' card alone
// Needs the demos built first (node skills/3deck/scripts/build.mjs demo/<scene>/3deck.json) and Chrome.
// Run it by hand when a demo changes; the images are committed like site/shots. make.mjs copies them into the site,
// and share.mjs points each demo page at its own.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SCENES } from './scenes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'site', 'share');
const LANGS = ['en', 'zh'];
const W = 1200, H = 630;
// a page other than the first of the first chapter: the tutorial's chapters open on map pages, so its card is level 1
const PICK = { tutorial: 2 };
// the demo in the landing pages' card, and its words: each entry is one line
const LEAD = 'tower';
const CARD = {
  en: { tag: ['Put your slides', 'inside a 3D world.'], sub: ['An Agent Skill for Claude Code', 'and other coding agents.', 'One HTML file that plays offline.'] },
  zh: { tag: ['把幻灯片放进', '一个 3D 世界。'], sub: ['Claude Code 等编码 Agent 都能用的 Skill。', '做出来是一个 HTML 文件，离线能放。'] }
};

const sleep = ms => new Promise(r => setTimeout(r, ms));
const die = m => { console.error('cards: ' + m); process.exit(1); };
const chromePath = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find(p => fs.existsSync(p));
if (!chromePath) die('Chrome not found; set CHROME=/path/to/chrome');

const names = SCENES.map(([s]) => s);
const only = process.argv[2] === '--lead', want = only ? [] : process.argv.slice(2);
for (const s of want) if (!names.includes(s)) die(`unknown scene "${s}" (one of ${names.join(', ')})`);
const scenes = only ? [] : want.length ? want : names;
const lead = !want.length;
for (const s of lead ? [...scenes, LEAD] : scenes) for (const l of LANGS) {
  const f = path.join(ROOT, 'demo', s, 'build', `${l}.html`);
  if (!fs.existsSync(f)) die(`missing ${path.relative(ROOT, f)}: build the demo first`);
}
fs.mkdirSync(OUT, { recursive: true });

const profile = fs.mkdtempSync(path.join(os.tmpdir(), '3deck-cards-'));
const chrome = spawn(chromePath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
  '--hide-scrollbars', '--mute-audio', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
const cleanup = () => { try { chrome.kill('SIGKILL'); } catch {} try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 50 }); } catch {} };
process.on('exit', cleanup);
let port = 0;
for (let k = 0; k < 100 && !port; k++) { await sleep(100); try { port = +fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
if (!port) die('Chrome did not start');
const target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pend = {};
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; } });
const send = (method, params = {}) => new Promise(r => { const i = ++seq; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
const js = async expr => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
const shoot = async (quality = 84) => Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality })).result.data, 'base64');
await send('Page.enable');

// a demo on its card's page, the camera arrived and the words in
const demo = async (scene, lang) => {
  await send('Page.navigate', { url: pathToFileURL(path.join(ROOT, 'demo', scene, 'build', `${lang}.html`)).href });
  for (let k = 0; k < 100; k++) { await sleep(100); if (await js('!!(window.deck && document.readyState === "complete" && window.__3deck)')) break; }
  await sleep(1500);
  const at = await js('__3deck.at') || [];
  const k = PICK[scene] ?? at.findIndex(a => a && a.kind === 'page' && a.zone >= 0);
  if (k < 0) die(`${scene}/${lang}: no chapter page`);
  await js(`deck.go(${k})`);
  for (let i = 0; i < 80; i++) { await sleep(100); if (!(await js('__3deck.state().moving'))) break; }
  await sleep(1800);
};

await size(W, H);
for (const s of scenes) for (const l of LANGS) {
  await demo(s, l);
  const f = path.join(OUT, `${s}-${l}.jpg`);
  fs.writeFileSync(f, await shoot());
  console.log(`${path.relative(ROOT, f)}  ${Math.round(fs.statSync(f).size / 1024)} KB`);
}

// the landing pages' card: the name and its line on the left, the LEAD demo in a frame on the right
if (lead) {
  const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const mark = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(ROOT, 'logo', '3deck-wordmark.svg')).toString('base64');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), '3deck-card-'));
  for (const l of LANGS) {
    await size(1280, 720);
    await demo(LEAD, l);
    const frame = 'data:image/jpeg;base64,' + (await shoot(90)).toString('base64');
    const html = `<!doctype html><html lang="${l === 'zh' ? 'zh-CN' : 'en'}"><meta charset="utf-8"><style>
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#05070B}
body{position:relative;font-family:system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;color:#EAF2FA}
.glow{position:absolute;inset:0;background:radial-gradient(70% 90% at 78% 50%,rgba(79,216,255,.16),transparent 70%)}
.frame{position:absolute;left:520px;top:135px;width:640px;height:360px;border-radius:14px;border:1px solid rgba(150,200,250,.28);
  box-shadow:0 30px 90px rgba(0,0,0,.65);object-fit:cover}
.text{position:absolute;left:64px;top:0;bottom:0;width:420px;display:flex;flex-direction:column;justify-content:center}
.text img{width:192px;height:60px;margin-left:-14px}
h1{font-size:44px;line-height:1.2;font-weight:700;margin:26px 0 18px;letter-spacing:-.01em}
p{font-size:20px;line-height:1.5;color:rgba(205,222,240,.74);margin:0}
.url{position:absolute;left:64px;bottom:44px;font:500 18px ui-monospace,"SF Mono",Menlo,monospace;color:#4FD8FF}
</style><div class="glow"></div><img class="frame" src="${frame}" alt="">
<div class="text"><img src="${mark}" alt="3deck"><h1>${CARD[l].tag.map(e).join('<br>')}</h1><p>${CARD[l].sub.map(e).join('<br>')}</p></div>
<div class="url">github.com/sh00tg0a1/3deck</div></html>`;
    const page = path.join(tmp, `card-${l}.html`);
    fs.writeFileSync(page, html);
    await size(W, H);
    await send('Page.navigate', { url: pathToFileURL(page).href });
    for (let k = 0; k < 50; k++) { await sleep(100); if (await js('document.readyState === "complete"')) break; }
    await js('document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.decode())))');
    const f = path.join(OUT, `3deck-${l}.jpg`);
    fs.writeFileSync(f, await shoot(88));
    console.log(`${path.relative(ROOT, f)}  ${Math.round(fs.statSync(f).size / 1024)} KB`);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}
ws.close();
cleanup();
process.exit(0);
