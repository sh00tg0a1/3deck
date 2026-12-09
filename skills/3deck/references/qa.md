# Verification

```bash
node scripts/verify.mjs build/<variant>.html --source <flat.html> --out 3deck-verify [--headed] [--shots-only] [--all] [--dpr N] [--skip calm,depth,clear,contrast,path,comfort,place,read,carrier,sync,focus]
```

The script starts Chrome itself (set `CHROME=/path/to/chrome` if it can't find one) and needs no packages. It writes to the `--out` folder:

- `report.json`, with the result of every check
- `sheet.png`, the overview sheet
- each screenshot

`--all` screenshots every slide instead of only the first page of each zone.

`--dpr N` renders at device pixel ratio N (default 1). Use `--dpr 2` to see what a Retina GPU draws: some faults (speckles around lights, shimmering edges) only show at 2×. The sheet still lays out at 480×270 tiles.

`--skip calm,depth,clear,contrast,path,comfort,place,read,carrier,sync,focus` leaves those checks out (each is listed as SKIP). Each of them prints how long it took; on a 10-slide deck `calm` takes about 28 s, `focus` about 12 s, `path` about 7 s, and the others under 2 s. `--only calm,path` runs just those checks and nothing else, which is handy while tuning a scene.

A build made before `verify.mjs` last changed fails at once with "this build is older than verify.mjs; rebuild it with build.mjs" (the engine stamps `__3deck.v`), instead of crashing partway.

## Automatic checks

| Check | What it verifies | Usually fails because |
| --- | --- | --- |
| `text` | Every slide's words equal the flat deck's, after applying `renumber`. Elements 3deck adds carry `data-3deck` and are ignored. On failure it prints the words around the first difference | the words changed while importing or restyling; a `renumber` pair is missing |
| `walk` | Pressing only → from the first slide reaches every slide and every build step, with no console errors | a gap in `data-step` numbers; a scene error |
| `link` | After the walk: every `data-cue` is `name` or `name:number` and names a cue the scene registered (`api.cue`) or one of its points; every `table[data-chart]` was read and drew one mark per row. SKIP when the deck has neither | a cue name the scene does not have (each scene lists its cues in its header); a chart cell with no number or a negative value, which leaves the table showing as a table |
| `settle` | After the walk, exactly one slide is showing, none is stuck leaving, and the camera is at rest | transition and leave timings disagree |
| `rapid` | 25 presses 40 ms apart, then the same as `settle` | state not cleaned up when a transition is interrupted |
| `fallback` | With WebGL switched off, the flat deck shows and navigates without errors | the scene used three.js before WebGL was probed |
| `fps` | Frame rate during a long camera move | too many draw calls; no instancing; an oversized shadow map |
| `calm` | Ambient motion is small. For the cover and the first page of each zone, with camera drift off and `api.motion.spin` frozen, over 2.4 s. **A, scene-graph audit:** every visible object that moves by itself (not through `api.motion` or `kit.walkPath`) and travels more than 3 px on screen (at 1280×720) fails. The message names the object (its `name`, else its geometry and world position), where it is on screen, how far it moves, and the call to use instead: back and forth → `api.motion.sway`, up and down → `api.motion.bob`, one direction → `api.motion.spin`, along a route → `api.motion.along` (things) or `kit.walkPath` (people). **B, pixels (3D only, 160×90, 3×3 blur, 7 frames, first dropped):** fails when a connected patch over 3% of the frame changes by more than 6 levels (shader motion: sliding bands, a fading light), or more than 1% of the frame blinks (≥2 direction reversals, range over 5 levels), which means something flickers faster than once every 3 s: use `api.motion.pulse` with period ≥ 3 s. **C, slow drift:** `__3deck.advance` moves the scene clock 4 s and 5 s on in one step (all `api.motion` frozen, object transforms put back) and compares three frames; a connected patch over 4% of the frame that changes by more than 16 levels fails (a shader moving a large area too far). `lint.mjs` also warns about shader clocks (`uniform float uTime` multiplied by a number over 0.8) unless the line says `// lint: small` | hand-rolled ambient motion; use `api.motion` (spin is exempt, sway/bob are measured). Rotation animated by hand in `tick` counts. A shader that slides colour bands, or an opacity that flickers faster than every 3 s |
| `depth` | On every slide, settled: no two faces fight for the same depth. The view is rendered twice with near planes 5% apart; a patch that changes (8×8 cells with 12+ changed pixels, over 0.02% of the frame) fails, named by world position and the two colours | a flat panel placed exactly on a face; ground meeting water at a grazing angle; both flicker in blocks on real GPUs |
| `clear` | The subject is not hidden behind text. For every slide: all build steps revealed, the subject rectangle from `view(at).subject` (see `scene-contract.md`) against the DOM boxes of `.glass, .card, h1, h2, p, ul, ol, table`. Fails above 30% covered and names the slide and the coverage. SKIP when the scene gives no `subject` | the camera's `fx` puts the subject under the text column; a card taller than the slide's text needs; `subject.r` too large |
| `contrast` | Words that stand on the scene with no card stand clear of it: all of the cover's and the end's, and a page's own title (`h1`/`h2` straight under the slide, not on a carrier, as on a page of callouts). The engine lays a soft shade under the cover's and end's words; once the camera has arrived it reads the picture behind every such line and deepens the shade (or adds one under a bare title) until the line reaches 3.6:1. The check measures each line's colour against the mean of the picture behind it (letters hidden, the shade kept), as a WCAG ratio, after any entrance has finished. Fails under 3:1 and names the slide and the line | the line is still too faint at the deepest shade (a pale grey or a mid colour on a bright sky); a deck style that removed the shade (`.d3-shade`) |
| `path` | Camera moves stay continuous. For the cover → first page, each zone → next zone, last zone → end, and the filmstrip move: three samples (t = 0.25, 0.5, 0.75) with the slide layer hidden, on a 64×36 grid, each judged against the move's own two end views. A move too far to fly (it dissolves when played) is sampled as played: the camera jumps, so the samples show the two ends, never the empty space between. Fails when a sample is much flatter than both ends (std-dev under 35% of the flatter end's, or 70%+ of cells in one band and 25 points more than either end), or its average colour is more than 60 away from the colour range of both ends while it also shows less detail (std-dev under 55% of the flatter end's; a pan along a dark wall between two white boards is not a wall pass). The message gives the move and the t | the camera passes through a wall or into a solid; a `travel` that is missing where the default path crosses geometry |
| `comfort` | The camera is easy on the eye. For every page turn, both directions, it asks the engine for the move's duration (`stage.js` samples the path, a scene's own `travel()` included) and checks the peak angular speed of the view direction (limit 60°/s), the peak camera travel (3 target-distances/s), the swing of the subject across the screen (0.6 widths/s) and the pitch (under 80°). A move that would take more than about 3.2 s at those limits does not fly: it dissolves (fade out 250 ms, jump, fade in 350 ms) and counts as passing; the line says how many dissolve | a custom `travel()` that spins or swoops; a view that turns the camera through most of a circle between neighbouring pages (pages of one chapter should be small moves) |
| `place` | With `"text": "world"` in `3deck.json`, every content page has a `[data-on]` or `[data-at]` element, leans back (`data-lean`), holds a chart (`data-chart`) or a cue (`data-cue`), or its section says `data-float`; the message lists the pages that float. In either mode, every `data-on` / `data-at` name is one the scene registered, and each sits directly in its `<section>`, not inside a row of cards or a list | words left floating over a scene that has an object they belong to; a typo or a missing point that silently leaves a flat card; callouts tangled with a wrapper's layout |
| `read` | Text anchored to a surface is still readable once settled: the smallest text is at least 14 px at 1280×720 (measured by `anchor.js`). With every build step shown, no callout overlaps another callout, the slide's title or a pinned thing (the circle of a point's `r` on screen, its own point's included). Words that lean back (`data-lean`) read at 14 px on their farthest line at the tilt the engine chose. SKIP when nothing is anchored or leaning | too much text for the surface; a surface seen too small or too obliquely; a leaning block too long to tilt; labels piled on each other when the pins are close together on screen |
| `carrier` | Each page on a carrier (`data-on`), settled with all builds shown: its words cover at most half the frame, and at most 8% of them are hidden by something opaque that stays in front (read back from the occlusion layer; when over the limit, the scene clock moves on 2 s twice and the smallest share counts, so a passer-by does not fail it). The message lists how much of the frame each page's words cover. SKIP when no page is on a carrier | a close-up that reads as a flat slide in a frame (the scene's own `view` for that page, or a carrier too small for its text); a post, lamp or tree between the camera and the words |
| `sync` | Arriving at up to 4 callout pages from the page before, frame by frame: each callout without a build step passes half opacity no more than 400 ms before its first line of text does. SKIP when there is no callout page | a callout that fades in while the camera is still flying and hangs empty until the words come (the engine holds callouts until the slide's hold; a deck style that animates `.d3-call` itself can break that) |
| `focus` | On up to 4 pages with linked elements (`data-cue` the scene knows, chart rows), every step shown, with real mouse events: pointing at each element focuses it, its cues aim at its values and a chart row becomes the current row; pointing at its point in the scene focuses the same element (points that lie under the page's own words are counted, not pointed at); a click pins the first one while the pointer hovers another and leaves, and a click on nothing lets it go. SKIP without `data-cue` or `data-chart` | an element the pointer cannot reach (another block lies over it); a deck style that turns off `pointer-events` on cards; a scene point registered far from the thing it names |
| `single` | While the built file plays, the browser requests nothing but the file itself | a scene that loads a texture, model or font by URL (draw it on a canvas or embed it as a data URI); a reference `build.mjs` could not see |

A headless frame rate is only indicative. Run `--headed` on the machine that will present; the target is 60. `--headed` needs a screen that is awake: without one Chrome cannot draw, and verify stops after 90 s with a message instead of waiting. A verify that is stopped (Ctrl-C, a timeout) closes its Chrome; none is left running.

`--only` names the checks to run; the others are listed as `SKIP … not asked for by --only`.

## What the sheet shows

In order:

1. the cover
2. the first page of each zone (every page with `--all`)
3. the end
4. a 5-frame filmstrip of the longest move (progress 0.1, 0.3, 0.5, 0.7, 0.9)
5. the no-WebGL fallback

## By hand

The checks say "it plays"; whether it looks good takes eyes. Go through the sheet with the table at the end of `look.md`, then open the result and click through:

- Does any page's text overlap the subject? `clear` checks this only for scenes that give a `subject`; otherwise use `--all`, or click through yourself.
- Press `M`: the picture should stop and slide changes become cuts.
- Press `G`, jump to the last slide and back: the camera's route should make sense.
- Resize to a phone shape, then to an ultra-wide: the text and the subject should still sit well.
