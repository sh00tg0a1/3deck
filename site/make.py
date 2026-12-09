#!/usr/bin/env python3
"""Write the GitHub Pages landing pages, each one self-contained HTML file (logo and thumbnails inlined).

usage: python3 site/make.py <out-dir>      writes <out-dir>/index.html (English) and <out-dir>/zh/index.html
Thumbnails come from site/shots/<scene>.jpg; the demo decks themselves are built by skills/3deck/scripts/build.py.
"""
import base64, html, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / "site" / "shots"
REPO = "https://github.com/sh00tg0a1/3deck"

SCENES = [  # scene, name en/zh, topic en/zh, where the chapters go en/zh
    ("tower", "Tower", "塔", "How a data platform is built, layer by layer", "数据平台是怎么一层层搭起来的",
     "Ring stations up a lattice tower, bottom-up", "格构塔上的环形站，自下而上"),
    ("deepspace", "Deep space", "深空", "Leaving Earth: a short history of deep-space exploration", "走出地球：深空探测简史",
     "Bodies along a route, near to far", "航线上的星体，由近及远"),
    ("meadow", "Meadow", "原野", "Flowers and their pollinators", "花与传粉者",
     "Waypoints on a meadow path", "原野小路边的路标"),
    ("rain", "Rain", "雨天", "How a city catches a rainstorm", "城市怎样接住一场暴雨",
     "Lit places along a rainy street", "雨夜街边亮灯的地方"),
    ("interior", "Interior", "室内", "Running a good retrospective", "开好一场复盘会",
     "Stations in a meeting room built from a description", "按描述生成的会议室里的几个角落"),
    ("toon", "Cartoon", "卡通", "Where an island gets its energy", "小岛的能源从哪里来",
     "Landmarks around a small island", "小岛上的地标"),
    ("garden", "Garden", "花园", "Turning an empty lot into a community garden", "把空地变成社区花园",
     "Corners of a garden built from a description", "按描述生成的花园里的几处角落"),
]

TEXT = {
    "en": dict(
        lang="en", title="3deck — put your slides inside a 3D world",
        tag="Put your slides inside a 3D world. Every word stays; the camera follows the chapters.",
        intro="3deck is an Agent Skill for Claude Code and other coding agents. A step-by-step wizard turns a finished "
              "slide deck into one HTML file that plays offline: a three.js world behind the slides, a place in it for "
              "each chapter, and a camera that travels there as you advance.",
        switch="中文", switch_href="zh/", switch_lang="zh-CN",
        demos="Demos", demos_note="Seven scenes, each with a themed deck of about ten slides. Every demo is a single "
                                  "HTML file. ← → navigate, G contents, M motion off.",
        open="Open", alt="中文版", alt_lang="zh-CN", own="en", other="zh",
        wizard="The wizard", wizard_note="Every step shows you something and waits for your go-ahead.",
        steps=[("Material", "HTML, PPTX or an outline becomes a flat deck"),
               ("Chapters", "a table of every slide and its chapter"),
               ("Scene", "three candidates with sketches"),
               ("Layers", "which chapters are foundations, which are goals"),
               ("Samples", "cover, zones, end and a transition filmstrip"),
               ("Verify", "text, every step, rapid presses, no WebGL, one file"),
               ("Deliver", "a single HTML file that plays offline")],
        install="Install", install_note="Needs Python 3.7+, Node.js 22+ and Chrome. Then tell your agent: "
                                        "“Use 3deck to turn my slides into a 3D version.”",
        foot="MIT licensed · three.js r149 (MIT)", up=""),
    "zh": dict(
        lang="zh-CN", title="3deck：把幻灯片放进一个 3D 世界",
        tag="把一份幻灯片放进一个 3D 世界：文字一字不改，镜头跟着章节走。",
        intro="3deck 是一个 Agent Skill，Claude Code 等编码 Agent 都能用。它用一步步的向导，把写好的幻灯片做成"
              "一个离线可放的 HTML 文件：幻灯片背后是一个 three.js 场景，每一章在场景里有自己的位置，翻页时镜头移到那里。",
        switch="English", switch_href="../", switch_lang="en",
        demos="演示", demos_note="七个场景，各配一份十页左右的主题演示，每个演示都是单个 HTML 文件。← → 翻页，G 目录，M 关掉动效。",
        open="打开", alt="English", alt_lang="en", own="zh", other="en",
        wizard="向导", wizard_note="每一步都先给你看，你点头才往下走。",
        steps=[("材料", "HTML、PPTX 或大纲，先整理成平面版"),
               ("章节", "每页属于哪一章，一张表看清"),
               ("场景", "三个候选，各附草图"),
               ("层次", "哪些章是基础，哪些是目标"),
               ("样张", "封面、各分区、结尾和转场连拍"),
               ("验收", "文字、每一步、快速连按、无 WebGL、单文件"),
               ("交付", "单个 HTML 文件，离线能放")],
        install="安装", install_note="需要 Python 3.7+、Node.js 22+ 和 Chrome。装好后对 Agent 说：「用 3deck 把我的幻灯片做成 3D 版。」",
        foot="MIT 许可 · three.js r149（MIT）", up="../"),
}

CSS = """
:root{--bg:#05070B;--panel:#0B111A;--line:rgba(150,200,250,.16);--ink:#EAF2FA;--mute:rgba(205,222,240,.68);--acc:#4FD8FF}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--ink);
  font:16px/1.65 system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif}
a{color:var(--acc);text-decoration:none}a:hover{text-decoration:underline}
.wrap{max-width:1120px;margin:0 auto;padding:0 16px}
header{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:20px 0}
header img{height:44px;width:auto}
header nav{display:flex;gap:18px;font-size:14px}
.hero{padding:48px 0 40px;border-bottom:1px solid var(--line)}
.hero h1{font-size:clamp(26px,5vw,44px);line-height:1.25;margin:0 0 18px;font-weight:700;max-width:880px}
.hero p{color:var(--mute);max-width:760px;margin:0}
section{padding:44px 0;border-bottom:1px solid var(--line)}
h2{font-size:22px;margin:0 0 6px}
.note{color:var(--mute);margin:0 0 22px;font-size:15px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:18px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden;display:flex;flex-direction:column}
.card .shot{display:block;aspect-ratio:16/9;background:#000}
.card .shot img{width:100%;height:100%;object-fit:cover;display:block}
.card .body{padding:14px 16px 16px;display:flex;flex-direction:column;gap:4px;flex:1}
.card .name{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--acc)}
.card h3{margin:0;font-size:17px;line-height:1.4}
.card p{margin:0;color:var(--mute);font-size:14px}
.card .links{margin-top:auto;padding-top:10px;display:flex;gap:16px;font-size:14px}
ol.steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;counter-reset:s}
ol.steps li{counter-increment:s;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px;
  font-size:14px;color:var(--mute)}
ol.steps li b{display:block;color:var(--ink);font-size:15px;margin-bottom:2px}
ol.steps li b::before{content:counter(s) "  ";color:var(--acc);font-variant-numeric:tabular-nums}
pre{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:14px 16px;overflow-x:auto;margin:0 0 12px;
  font:13px/1.6 ui-monospace,"SF Mono",Menlo,Consolas,monospace;color:#CFE6F7}
footer{padding:28px 0 40px;color:var(--mute);font-size:13px}
"""


def data_uri(path, mime):
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode()


def page(t):
    e = html.escape
    up = t["up"]
    cards = []
    for s, n_en, n_zh, t_en, t_zh, w_en, w_zh in SCENES:
        zh = t["own"] == "zh"
        name, topic, where = (n_zh, t_zh, w_zh) if zh else (n_en, t_en, w_en)
        shot = SHOTS / f"{s}.jpg"
        if not shot.is_file():
            sys.exit(f"make: missing thumbnail {shot}")
        own, other = f"{up}demo/{s}/{t['own']}.html", f"{up}demo/{s}/{t['other']}.html"
        cards.append(f"""      <article class="card">
        <a class="shot" href="{own}"><img src="{data_uri(shot, 'image/jpeg')}" alt="{e(name)}" width="640" height="360"></a>
        <div class="body">
          <span class="name">{e(name)}</span>
          <h3>{e(topic)}</h3>
          <p>{e(where)}</p>
          <div class="links"><a href="{own}">{t['open']} →</a><a href="{other}" lang="{t['alt_lang']}">{t['alt']}</a></div>
        </div>
      </article>""")
    steps = "\n".join(f"      <li><b>{e(a)}</b>{e(b)}</li>" for a, b in t["steps"])
    icon = data_uri(ROOT / "logo" / "3deck.svg", "image/svg+xml")
    mark = data_uri(ROOT / "logo" / "3deck-wordmark.svg", "image/svg+xml")
    return f"""<!doctype html>
<html lang="{t['lang']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(t['title'])}</title>
<meta name="description" content="{e(t['tag'])}">
<link rel="icon" href="{icon}" type="image/svg+xml">
<style>{CSS}</style>
</head>
<body>
<div class="wrap">
  <header>
    <img src="{mark}" alt="3deck" width="141" height="44">
    <nav><a href="{t['switch_href']}" lang="{t['switch_lang']}">{t['switch']}</a><a href="{REPO}">GitHub</a></nav>
  </header>
  <div class="hero">
    <h1>{e(t['tag'])}</h1>
    <p>{e(t['intro'])}</p>
  </div>
  <section>
    <h2>{t['demos']}</h2>
    <p class="note">{e(t['demos_note'])}</p>
    <div class="grid">
{chr(10).join(cards)}
    </div>
  </section>
  <section>
    <h2>{t['wizard']}</h2>
    <p class="note">{e(t['wizard_note'])}</p>
    <ol class="steps">
{steps}
    </ol>
  </section>
  <section>
    <h2>{t['install']}</h2>
    <pre>git clone {REPO}.git
cp -r 3deck/skills/3deck ~/.claude/skills/</pre>
    <p class="note">{e(t['install_note'])}</p>
  </section>
  <footer>{e(t['foot'])} · <a href="{REPO}">github.com/sh00tg0a1/3deck</a></footer>
</div>
</body>
</html>
"""


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    out = pathlib.Path(sys.argv[1])
    for key, rel in (("en", "index.html"), ("zh", "zh/index.html")):
        f = out / rel
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(page(TEXT[key]), encoding="utf-8")
        print(f"{f}  {f.stat().st_size / 1024:,.0f} KB")


if __name__ == "__main__":
    main()
