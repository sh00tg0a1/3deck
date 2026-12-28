<p align="center"><img src="logo/3deck-wordmark.svg" alt="3deck" width="420"></p>

<p align="center">Put your slides inside a 3D world.</p>

<p align="center"><b>English</b> · <a href="README.zh-CN.md">中文</a> · <a href="https://3deck.app/">Live demos</a> · <a href="https://3deck.app/demo/tutorial/en.html">Tutorial</a></p>

3deck is an Agent Skill for Claude Code and other coding agents that support skills. It is a wizard that turns a slide deck (finished, a draft or just an outline) into a 3D presentation:

- a three.js world sits behind the slides
- each chapter has its own place in that world
- the camera travels there as you advance

The result is one HTML file that plays offline and falls back to the flat deck when WebGL is unavailable.

<p align="center"><img src="docs/media/deepspace-en.webp" alt="The deep-space demo: the cover, then the camera flies to the Moon and to Mars, and callouts appear beside the probes" width="860"></p>

<p align="center"><sub>The deep-space demo: from the cover to the Moon and on to Mars. <a href="https://3deck.app/demo/deepspace/en.html">Open it</a> · <a href="https://3deck.app/">All live demos</a></sub></p>

## What makes it different

- **It starts from your deck.** HTML, PPTX or an outline. Words, slide order and build steps stay as they are. Before delivery every slide's text is compared with the original, and a single changed character fails the check.
- **The words live where they belong.** You choose. In the scene: each page's words sit on the thing the page talks about (alerts on the public screen above a bus stop, rules in an open book, a callout pinned to a drain grate) and the camera looks at it. A page on a screen or a board is a thing in the world: it is shot with its surroundings, it keeps showing its words as the camera passes, and rain or people in front of it pass over the words. Words can also be painted on the ground, written across the sky, or lean back and slide in like an opening crawl. Or floating: the words stay on translucent panels and the scene is the stage behind them.
- **Charts and words that move the world.** A table becomes a chart that grows with each press (bar, line or share), and a page's words can drive the scene: the rain gets heavier with the 20:00 bar, the water's route lights up stop by stop, a chart row lights the wind turbine it is about. Point at a row and its object lights; point at the object and its row comes forward.
- **A scene that fits your content.** Pick a ready-made scene, or name none: the agent writes a few lines describing a room, a garden, a park or a street, one corner per chapter, and the engine builds it. No scene code.
- **A calm camera.** Moves turn and travel within comfort limits, long hops fade out and in instead of flying, and the text waits until the camera has arrived. Ambient motion is clamped, so nothing shakes.
- **Built from a kit.** Lamps, windows, screens, solar arrays, wind turbines, trees, signs, books and people come from one element kit with one lighting formula, so a new scene looks right even when a smaller model writes it.
- **A wizard.** Every step shows you something first (a chapter table, scene candidates, sample screenshots) and waits for your go-ahead. You can go back to any step.
- **Verified.** One command walks the whole deck in Chrome or Edge and lays out an overview sheet. It checks:
  - the text against the original, every slide and build step, rapid key presses, WebGL switched off, one offline file
  - that nothing shakes or flickers, the subject isn't hidden behind text, the camera doesn't pass through walls or move too fast
  - that text placed in the scene is big enough to read, and that a page on a screen or board is shot in its surroundings with nothing standing in front of its words
  - that every chart drew and every cue names something the scene has
  - that every linked row and object answers the pointer

## Requirements

The agent runs the skill's scripts on your machine, so two things need to be there. The skill itself pulls in no packages.

| What | Version | Check | If it's missing |
| --- | --- | --- | --- |
| Node.js | 22+ (for its built-in WebSocket) | `node --version` | [nodejs.org](https://nodejs.org/), or `nvm install 22` |
| Chrome, Edge or Chromium | a recent one | — | the check script drives it headless. It is found in the usual places on macOS, Linux and Windows (Edge, which every Windows has, works too); anywhere else, set `CHROME=/path/to/browser` |

## Install

```bash
npx skills add sh00tg0a1/3deck          # pick the agents to install to; -g installs for your user
```

As a Claude Code plugin:

```
/plugin install 3deck --marketplace sh00tg0a1/3deck
```

On Claude Code before 2.1.275, add the marketplace first: `/plugin marketplace add sh00tg0a1/3deck`, then `/plugin install 3deck@3deck`.

Or by hand:

```bash
git clone https://github.com/sh00tg0a1/3deck.git
cp -r 3deck/skills/3deck ~/.claude/skills/        # Claude Code, personal
# or per project: cp -r 3deck/skills/3deck <project>/.claude/skills/
mkdir -p ~/.dsh/skills && cp -r 3deck/skills/3deck ~/.dsh/skills/   # DeepSeek Harness, personal ($DSH_HOME/skills if set)
# or per project: cp -r 3deck/skills/3deck <project>/.dsh/skills/
```

## Use

Tell your agent what you have and what you want. Some ways to start:

| You have | Say |
| --- | --- |
| an HTML deck | Use 3deck to turn `slides/q3-review.html` into a 3D version. |
| a PowerPoint file | Use 3deck to make a 3D presentation from `talk.pptx`. Keep every word as it is. |
| only an outline | Here is my outline in `outline.md`. Use 3deck to write the slides, then put them in a 3D scene that fits the topic. |
| a scene in mind | Use 3deck with the rainy-street scene, and put each page's words on the things in the street. |
| a room in mind | Use 3deck. The talk is about running a design workshop; build a daytime studio for it. |
| a 3D version already | Continue the 3D version. · On slide 5 of the 3D version the callouts cover the title; fix it. · Add an English variant. |

The wizard starts at step 0. Answers are saved in `3deck.json` next to your deck, so "continue the 3D version" picks up where you left off.

The scripts also work on their own:

```bash
S=~/.claude/skills/3deck/scripts
node $S/outline.mjs deck.html --init 3deck.json        # chapter table + draft config
node $S/build.mjs 3deck.json                           # build
node $S/verify.mjs build/deck-3d.html --source deck.html --out 3deck-verify   # verify + overview sheet
```

Presenting: ← → navigate (PageUp/PageDown too, so clickers work), Shift skips a slide, G contents, F full screen, M motion on/off, B or . black screen. A second press while the camera is still moving lands it at once instead of skipping a page. On a phone, swipe to turn pages; held upright, the deck asks to be turned sideways, since a 16:9 slide is too small to read across a portrait screen.

Slide text is real HTML text, placed in the scene with CSS 3D transforms. It stays sharp on a projector and can be selected. If the system asks for reduced motion, the deck starts with motion off; M turns it on.

## The wizard

| Step | What happens | What you see |
| --- | --- | --- |
| 0 | Get the material: HTML, PPTX or an outline, turned into a "flat deck" | screenshots of the flat deck |
| 1 | List the chapters | a table: each slide's chapter, builds, length |
| 2 | Choose a scene, a style, and where the text lives (in the scene or floating) | three candidates, each with an ASCII sketch |
| 3 | Order the layers: which chapters are foundations (bottom), which are goals (top); with text in the scene, which object each page sits on | a zone mapping and a placement table |
| 4 | Samples | cover, zones, end and a transition filmstrip |
| 5 | Build the whole deck and verify it | the overview sheet and check results |
| 6 | Deliver | one HTML file |

## Demo scenes

Each scene comes with a themed ~10-slide demo in English and Chinese; each one is a single HTML file. [Open them in your browser](https://3deck.app/).

<p align="center"><a href="https://3deck.app/"><img src="site/shots/gallery.jpg" alt="The demo scenes" width="860"></a></p>

| Scene | Demo topic | Where chapters go | Text |
| --- | --- | --- | --- |
| `tower` | How a data platform is built, layer by layer | ring stations up a lattice tower, bottom-up | station screens and callouts |
| `deepspace` | Leaving Earth: a short history of deep-space exploration | bodies along a route, near to far | callouts on planets and probes |
| `meadow` | Flowers and their pollinators | waypoints on a meadow path | trail panels and callouts |
| `rain` | How a city catches a rainstorm | lit places along a rainy street | a public screen above the bus stop, notices, callouts along the drains |
| `interior` | Running a good retrospective | stations in a night meeting room built from a description (no scene code) | wall display, whiteboards, sticky-note wall, kanban, a timeline on the floor |
| `toon` | Where an island gets its energy | landmarks around a small island | turbine nameplate, harbour board, callouts |
| `garden` | Turning an empty lot into a community garden | corners of a garden built from a description (no scene code) | notice, sign post, words painted on the lawn and written on the sky, callouts |

The wizard can also build a new metaphor for your content: a space elevator, a factory line, a metro map.

## Build the demos locally

```bash
for c in demo/*/3deck.json; do node skills/3deck/scripts/build.mjs "$c"; done
open demo/tower/build/en.html
```

## Layout

```text
skills/3deck/
  SKILL.md                 the wizard
  scripts/                 outline.mjs · build.mjs · lint.mjs · verify.mjs
  assets/engine/           slide runtime, 3D stage, element kit, text on objects
  assets/scenes/           ready-made scenes + _template.js
  assets/deck-starter.html starting style for a flat deck
  assets/vendor/           three.js r149 (MIT)
  references/              deck format, config, metaphors, visual rules, scene contract, pitfalls, verification
docs/zh-CN/                Chinese translation of the skill docs
docs/media/                the README demo clip
demo/<scene>/              themed demo decks (en, zh) and their config
evals/                     test cases for the skill (run them with a smaller model too)
site/                      the GitHub Pages landing page
logo/                      logo
```

## License

MIT. `skills/3deck/assets/vendor/three.min.js` is [three.js](https://github.com/mrdoob/three.js) r149, MIT licensed; its license is in `THREE-LICENSE.txt` next to it.
