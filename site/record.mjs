#!/usr/bin/env node
// Record the short clips that play in the landing pages' demo cards: site/clips/<scene>-<lang>.mp4.
// usage: node site/record.mjs [scene ...]       (default: every scene in site/make.mjs, both languages)
// Each clip is the deck as it plays: the cover, then the first page of the first three chapters (or the slides in PICK),
// each held a moment.
// Needs the demos built first (node skills/3deck/scripts/build.mjs demo/<scene>/3deck.json), Chrome and ffmpeg.
// Run it by hand when a demo changes; the clips are committed like site/shots.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'site', 'clips');
const SCENES = ['tower', 'deepspace', 'garden', 'rain', 'meadow', 'interior', 'toon', 'techdoc', 'tutorial'];
// the slides a clip stops at; by default the first page of the first STOPS zones. The tutorial's zones open on map pages,
// so its clip drives to level 1, goes into that level, and drives on to level 2.
const PICK = { tutorial: [1, 2, 3] };
const LANGS = ['en', 'zh'];
const W = 640, H = 360, FPS = 18;
const HOLD_COVER = 1300, HOLD = 1400, STOPS = 3;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const die = m => { console.error('record: ' + m); process.exit(1); };
if (spawnSync('ffmpeg', ['-version']).status !== 0) die('ffmpeg not found');
const chromePath = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find(p => fs.existsSync(p));
if (!chromePath) die('Chrome not found; set CHROME=/path/to/chrome');

const want = process.argv.slice(2);
for (const s of want) if (!SCENES.includes(s)) die(`unknown scene "${s}" (one of ${SCENES.join(', ')})`);
const jobs = [];
for (const s of want.length ? want : SCENES) for (const l of LANGS) {
  const f = path.join(ROOT, 'demo', s, 'build', `${l}.html`);
  if (!fs.existsSync(f)) die(`missing ${path.relative(ROOT, f)}: build the demo first`);
  jobs.push([s, l, f]);
}
fs.mkdirSync(OUT, { recursive: true });

const profile = fs.mkdtempSync(path.join(os.tmpdir(), '3deck-rec-'));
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
let seq = 0; const pend = {}; let frames = null;
ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
  if (m.method === 'Page.screencastFrame') {
    if (frames) frames.push({ t: m.params.metadata.timestamp, data: m.params.data });
    send('Page.screencastFrameAck', { sessionId: m.params.sessionId });
  }
});
const send = (method, params = {}) => new Promise(r => { const i = ++seq; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
const js = async expr => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

// wait until the camera has arrived and the page's words are in
const arrive = async () => {
  for (let k = 0; k < 80; k++) { await sleep(100); if (!(await js('window.__3deck && __3deck.state().moving'))) break; }
};

for (const [scene, lang, file] of jobs) {
  await send('Page.navigate', { url: pathToFileURL(file).href + '#1' });
  for (let k = 0; k < 100; k++) { await sleep(100); if (await js('!!(window.deck && document.readyState === "complete" && window.__3deck)')) break; }
  await js('deck.go(0)'); await sleep(2500);
  const at = await js('__3deck.at') || [];
  const firsts = [];
  at.forEach((a, k) => { if (a && a.kind === 'page' && a.zone >= 0 && !firsts.some(f => at[f].zone === a.zone)) firsts.push(k); });
  frames = [];
  await send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  await sleep(HOLD_COVER);
  for (const k of PICK[scene] || firsts.slice(0, STOPS)) { await js(`deck.go(${k})`); await arrive(); await sleep(HOLD); }
  await send('Page.stopScreencast');
  const got = frames; frames = null;
  if (got.length < 10) die(`${scene}/${lang}: only ${got.length} frames`);
  // the screencast sends a frame only when the picture changes: hold each one until the next, then resample to FPS
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), '3deck-frames-'));
  const list = [];
  got.forEach((f, i) => {
    const name = path.join(dir, `f${String(i).padStart(5, '0')}.jpg`);
    fs.writeFileSync(name, Buffer.from(f.data, 'base64'));
    const next = got[i + 1] ? got[i + 1].t : f.t + HOLD / 1000;
    list.push(`file '${name}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
  });
  list.push(`file '${path.join(dir, `f${String(got.length - 1).padStart(5, '0')}.jpg`)}'`);
  fs.writeFileSync(path.join(dir, 'list.txt'), list.join('\n') + '\n');
  const out = path.join(OUT, `${scene}-${lang}.mp4`);
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'),
    '-vf', `fps=${FPS},scale=${W}:${H}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '33',
    '-profile:v', 'main', '-movflags', '+faststart', '-an', out], { stdio: 'inherit' });
  fs.rmSync(dir, { recursive: true, force: true });
  if (r.status !== 0) die(`ffmpeg failed for ${scene}/${lang}`);
  const secs = (got[got.length - 1].t - got[0].t).toFixed(1);
  console.log(`${path.relative(ROOT, out)}  ${Math.round(fs.statSync(out).size / 1024)} KB  ${secs} s  ${got.length} frames`);
}
ws.close();
cleanup();
process.exit(0);
