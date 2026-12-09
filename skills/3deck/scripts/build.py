#!/usr/bin/env python3
"""Build a 3D deck: the flat deck + the 3deck engine + a scene -> one self-contained HTML file.

The result is always a single file that plays offline: stylesheets, scripts, images, fonts and
videos are inlined; anything loaded from the network or missing on disk stops the build.

usage:
  python3 build.py <3deck.json>                 build every variant, each to its "out" (default build/<name>.html,
                                                relative to 3deck.json)
  python3 build.py <3deck.json> --only tower    build one variant
  python3 build.py <3deck.json> --names         list the names a "space" offers (for data-on / data-at), then stop

The flat deck's words are never edited here. The only text changes allowed are the exact `renumber`
pairs in the config (chapter numbers that follow a new order), each matching exactly as many times as stated.
See references/config.md for the config format.
"""
import base64, collections, difflib, html.parser, json, mimetypes, pathlib, re, sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import lint  # noqa: E402  (static checks on the scene, scripts/lint.py)

SKILL = pathlib.Path(__file__).resolve().parent.parent
ENGINE = SKILL / "assets" / "engine"
VENDOR = SKILL / "assets" / "vendor"
SCENES = SKILL / "assets" / "scenes"


def die(msg):
    sys.exit(f"build: {msg}")


class Slides(html.parser.HTMLParser):
    """Find the top-level <section class="slide"> elements inside #stage, as character spans."""

    def __init__(self, text):
        super().__init__(convert_charrefs=False)
        self.text, self.lines = text, [0]
        for m in re.finditer("\n", text):
            self.lines.append(m.end())
        self.depth = 0          # <section> depth inside #stage
        self.in_stage = None    # div depth at which #stage opened
        self.div = 0
        self.spans, self.start = [], None
        self.feed(text)

    def pos(self):
        line, col = self.getpos()
        return self.lines[line - 1] + col

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "div":
            self.div += 1
            if a.get("id") == "stage":
                self.in_stage = self.div
        if tag == "section" and self.in_stage:
            if self.depth == 0 and "slide" in (a.get("class") or "").split():
                self.start = self.pos()
            self.depth += 1

    def handle_endtag(self, tag):
        if tag == "section" and self.in_stage:
            self.depth -= 1
            if self.depth == 0 and self.start is not None:
                end = self.text.index(">", self.pos()) + 1
                self.spans.append((self.start, end))
                self.start = None
        if tag == "div":
            if self.in_stage == self.div:
                self.in_stage = None
            self.div -= 1


def slide_meta(chunk):
    m = re.match(r"<section\b([^>]*)>", chunk)
    attrs = m.group(1) if m else ""
    cls = re.search(r'class="([^"]*)"', attrs)
    ch = re.search(r'data-chapter="([^"]*)"', attrs)
    cls = cls.group(1).split() if cls else []
    kind = "cover" if "cover" in cls else "end" if "end" in cls else "page"
    return kind, (ch.group(1) if ch else "")


def reorder(text, order):
    """Move whole chapters into `order`. Covers stay first, ends stay last, nothing is added or lost."""
    spans = Slides(text).spans
    if not spans:
        die("no <section class=\"slide\"> found inside <div id=\"stage\">")
    chunks = [text[a:b] for a, b in spans]
    metas = [slide_meta(c) for c in chunks]
    pages = [(k, c) for k, c in enumerate(chunks) if metas[k][0] == "page"]
    known = [ch for _, ch in metas if ch]
    for ch in order:
        if ch not in known:
            die(f"order names chapter {ch!r}, which no slide has")
    rank = {ch: i for i, ch in enumerate(order)}
    pages.sort(key=lambda kc: (rank.get(metas[kc[0]][1], len(order)), kc[0]))
    covers = [c for k, c in enumerate(chunks) if metas[k][0] == "cover"]
    ends = [c for k, c in enumerate(chunks) if metas[k][0] == "end"]
    new = covers + [c for _, c in pages] + ends
    assert sorted(new) == sorted(chunks)
    # rebuild: keep whatever sat between slides (comments, whitespace) in place
    out, last = [], 0
    for (a, b), c in zip(spans, new):
        out.append(text[last:a]); out.append(c); last = b
    out.append(text[last:])
    return "".join(out)


def data_uri(ref, base, where):
    """A local file as a data: URI. None for references that are not files (data:, #fragment, mailto:)."""
    if re.match(r"^(data:|#|mailto:|javascript:)", ref) or not ref.strip():
        return None
    if re.match(r"^(https?:)?//", ref):
        die(f"{where} loads {ref!r} from the network; the result must be one offline file. "
            "Save it next to the deck and point to the local copy, or remove it")
    p = (base / ref.split("#")[0].split("?")[0]).resolve()
    if not p.is_file():
        die(f"{where} refers to {ref!r}, which does not exist ({p})")
    mime = mimetypes.guess_type(p.name)[0] or "application/octet-stream"
    return f"data:{mime};base64," + base64.b64encode(p.read_bytes()).decode()


def inline_css(css, base, where):
    """url(...) inside CSS -> data URIs; @import is refused (inline the imported file instead)."""
    if re.search(r"@import\b", css):
        die(f"{where} uses @import; paste the imported CSS in instead")

    def sub_url(m):
        u = data_uri(m.group(2).strip(), base, where)
        return f"url({m.group(1)}{u}{m.group(1)})" if u else m.group(0)
    return re.sub(r"url\((['\"]?)([^'\")]+)\1\)", sub_url, css)


def inline_assets(text, base):
    """Make the deck self-contained: stylesheets become <style>, and every local src/href/url() a data URI."""
    def sub_link(m):
        tag = m.group(0)
        rel = re.search(r'\brel="([^"]*)"', tag)
        href = re.search(r'\bhref="([^"]*)"', tag)
        if not href:
            return tag
        rel = (rel.group(1) if rel else "").lower().split()
        if "stylesheet" in rel:
            ref = href.group(1)
            data_uri(ref, base, "a <link rel=stylesheet>")  # refuses network and missing files
            css_file = (base / ref).resolve()
            return "<style>" + inline_css(css_file.read_text(encoding="utf-8"), css_file.parent, ref) + "</style>"
        if rel and set(rel) <= {"preconnect", "dns-prefetch", "preload", "prefetch", "modulepreload"}:
            return ""  # hints for network loading mean nothing in an offline file
        u = data_uri(href.group(1), base, f"<link rel={' '.join(rel)}>")
        return tag.replace(href.group(0), f'href="{u}"') if u else tag

    def sub_attr(m):
        u = data_uri(m.group(3), base, f"<{m.group(1)}> {m.group(2)}=")
        return m.group(0).replace(f'{m.group(2)}="{m.group(3)}"', f'{m.group(2)}="{u}"') if u else m.group(0)

    def sub_style(m):
        return m.group(1) + inline_css(m.group(2), base, "a <style> block") + m.group(3)

    text = re.sub(r"<link\b[^>]*>", sub_link, text)
    text = re.sub(r'<(img|script|source|video|audio|iframe|embed|track|input)\b[^>]*?\b(src|poster)="([^"]+)"[^>]*>',
                  sub_attr, text)
    text = re.sub(r"(<style\b[^>]*>)(.*?)(</style>)", sub_style, text, flags=re.S)
    text = re.sub(r'(\bstyle=")([^"]*)(")', lambda m: m.group(1) + inline_css(m.group(2), base, "a style attribute") + m.group(3), text)
    if re.search(r"\bsrcset=", text):
        die("srcset is not supported; use a single src")
    return text


def check_single_file(text):
    """The built file must not load anything: scan the HTML (script bodies left out) for external references."""
    for m in re.finditer(r"<script\b([^>]*)>", text):
        src = re.search(r'\bsrc="([^"]*)"', m.group(1))
        if src and not src.group(1).startswith("data:"):
            die(f"the result still loads a script from {src.group(1)!r}")
    html_only = re.sub(r"(<script\b[^>]*>).*?(</script>)", r"\1\2", text, flags=re.S)
    bad = []
    for m in re.finditer(r'<(?!a\b)(\w+)\b[^>]*?\b(src|href|poster|data)="([^"]+)"', html_only):
        if not re.match(r"^(data:|#|mailto:|javascript:)", m.group(3)):
            bad.append(f"<{m.group(1)} {m.group(2)}={m.group(3)[:80]!r}>")
    for m in re.finditer(r"url\((['\"]?)([^'\")]+)\1\)", html_only):
        if not re.match(r"^(data:|#)", m.group(2).strip()):
            bad.append(f"url({m.group(2)[:80]})")
    if bad:
        die("the result is not one self-contained file; it still refers to:\n  " + "\n  ".join(bad[:12]))


# ---------- "scene": "space": a room built from a description (assets/engine/space.js, catalog space.json) ----------
CATALOG = json.loads((ENGINE / "space.json").read_text(encoding="utf-8"))
NAME_RE = re.compile(r"^[a-z][a-z0-9_-]*$")


def space_check(space, nzones):
    """Validate a "space" description; return (errors, warnings)."""
    errs, warns = [], []
    if not isinstance(space, dict):
        return ["\"space\" must be an object with \"room\", \"light\" and \"stations\""], []
    if space.get("room", "meeting") not in CATALOG["rooms"]:
        errs.append(f'room {space.get("room")!r} is not one of {sorted(CATALOG["rooms"])}')
    if space.get("light", "night") not in CATALOG["light"]:
        errs.append(f'light {space.get("light")!r} is not one of {sorted(CATALOG["light"])}')
    sts = space.get("stations")
    if not isinstance(sts, list) or not sts:
        return errs + ["\"stations\" must be a list with one station per zone"], warns
    if len(sts) != nzones:
        errs.append(f"{len(sts)} stations for {nzones} zones: give exactly one station per zone, in zone order")
    seen = {}
    outdoor = space.get("room", "meeting") in CATALOG.get("outdoor", [])
    swap = {"display": "sign", "board": "sign", "poster": "sign", "book": "sign", "table": "picnic", "shelf": "shed",
            "desk": "picnic", "lounge": "bench", "notes": "beds", "kanban": "beds", "clock": "lamp", "window": "tree",
            "sign": "board", "picnic": "table", "bench": "lounge", "beds": "notes", "shed": "shelf", "tree": "plant", "flowers": "plant"}
    for k, st in enumerate(sts):
        items = st.get("items") if isinstance(st, dict) else st
        if not isinstance(items, list) or not items:
            errs.append(f"station {k}: needs \"items\", a list of one or more items")
            continue
        for it in items:
            where = f"station {k}"
            if not isinstance(it, dict) or it.get("type") not in CATALOG["items"]:
                errs.append(f"{where}: unknown item {it.get('type') if isinstance(it, dict) else it!r}; items are {sorted(CATALOG['items'])}")
                continue
            t, meta = it["type"], CATALOG["items"][it["type"]]
            where += f" {t}"
            fits = meta.get("where")
            if fits and fits != ("outdoor" if outdoor else "indoor"):
                alt = swap.get(t)
                errs.append(f"{where}: a {t} belongs {fits}s, and {space.get('room', 'meeting')!r} is {'outdoors' if outdoor else 'indoors'}"
                            + (f"; use {alt!r} instead" if alt else ""))
            rooms = meta.get("rooms")
            if rooms and space.get("room", "meeting") not in rooms:
                errs.append(f"{where}: a {t} fits only in {' or '.join(rooms)}, not {space.get('room', 'meeting')!r}"
                            + ("; put the words on the ground with a 'floor' instead" if t == "sky" else ""))
            name = it.get("name")
            if name is not None:
                if not isinstance(name, str) or not NAME_RE.match(name):
                    errs.append(f"{where}: name {name!r} must be lowercase letters, digits, - or _, starting with a letter (no dots: parts get .<part>)")
                elif name in seen:
                    errs.append(f"{where}: name {name!r} is already used in station {seen[name]}")
                else:
                    seen[name] = k
            for key, val in it.items():
                if key in ("type", "name"):
                    continue
                kind = meta["options"].get(key)
                if kind is None:
                    warns.append(f"{where}: option {key!r} is not used (options: {sorted(meta['options']) or 'none'})")
                elif isinstance(kind, list) and val not in kind:
                    errs.append(f"{where}: {key} must be one of {kind}, not {val!r}")
                elif kind == "bool" and not isinstance(val, bool):
                    errs.append(f"{where}: {key} must be true or false")
                elif kind in ("int", "number") and (isinstance(val, bool) or not isinstance(val, (int, float))):
                    errs.append(f"{where}: {key} must be a number")
                elif kind == "list":
                    if not isinstance(val, list) or not all(isinstance(v, str) for v in val):
                        errs.append(f"{where}: {key} must be a list of names")
                        continue
                    lo, hi = meta.get("min", 0), meta.get("max", 6)
                    if not lo <= len(val) <= hi:
                        errs.append(f"{where}: {key} takes {lo} to {hi} names, not {len(val)}")
                    for v in val:
                        vals = meta.get(key + "_values") or (meta.get("values") if key == meta.get("list") else None)
                        if vals and v not in vals:
                            errs.append(f"{where}: {key} {v!r} is not one of {vals}")
                        elif key == meta.get("list") and meta.get("free") and not NAME_RE.match(v):
                            errs.append(f"{where}: {key} {v!r} must be lowercase letters, digits, - or _")
                    if key == meta.get("list") and len(set(val)) != len(val):
                        errs.append(f"{where}: {key} repeats a name")
    return errs, warns


def carrier_runs(deck_html, space):
    """A note when three or more pages in a row sit on the same kind of carrier (six notice boards along one fence read as
    one slide repeated): mix kinds (a notice board, an A-frame, a post sign; a whiteboard, a screen, a poster) or give a
    page about a thing callouts on that thing (data-at)."""
    kind = {}
    for st in space.get("stations") or []:
        for it in (st.get("items") if isinstance(st, dict) else st) or []:
            if isinstance(it, dict) and it.get("name"):
                look = it.get("style") or ("glass" if it.get("glass") else "mobile" if it.get("stand") else "")
                kind[it["name"]] = " ".join(x for x in (look, it.get("type", "")) if x)
    seq = [kind.get(n.split(".")[0]) for n in re.findall(r'data-on="([^"]+)"', deck_html)]
    run = 1
    for i in range(1, len(seq) + 1):
        if i < len(seq) and seq[i] and seq[i] == seq[i - 1]:
            run += 1
            continue
        if run >= 3:
            print(f"build: note: {run} pages in a row sit on a {seq[i - 1]}; they will look like one slide repeated. "
                  "Mix the carriers (references/space.md, \"Vary the carriers\")")
        run = 1


def space_names(space):
    """[(station, item, name, 'surface'|'point')] for every named item: what data-on / data-at may use."""
    out = []
    for k, st in enumerate(space.get("stations") or []):
        items = st.get("items") if isinstance(st, dict) else st
        for it in items or []:
            if not isinstance(it, dict) or it.get("type") not in CATALOG["items"] or not it.get("name"):
                continue
            t, n, meta = it["type"], it["name"], CATALOG["items"][it["type"]]
            if meta.get("carrier"):
                out.append((k, t, n, "surface"))
                if meta["carrier"] == "book":
                    out += [(k, t, n + ".L", "surface"), (k, t, n + ".R", "surface")]
            out.append((k, t, n, "point"))
            parts = list(meta.get("parts", []))
            if t in ("table", "picnic", "bench", "beds") and it.get("people", {"table": 3, "picnic": 2, "bench": 1, "beds": 0}[t]) == 0:
                parts.remove("people")
            if t == "desk" and it.get("person") is False:
                pass   # the seat is still there; the point stays
            if meta.get("list"):
                parts += it.get(meta["list"], meta.get("default", []))
            out += [(k, t, f"{n}.{p}", "point") for p in parts]
    return out


def space_used(text, space):
    """Check the deck's data-on / data-at against the space; return the sorted names it uses."""
    names = space_names(space)
    surfaces = {n for _, _, n, kind in names if kind == "surface"}
    points = {n for _, _, n, kind in names if kind == "point"}
    errs, used = [], set()
    for attr, pool, what in (("data-on", surfaces, "carrier"), ("data-at", points, "point")):
        for want in sorted(set(re.findall(attr + r'="([^"]+)"', text))):
            used.add(want)
            if want in pool:
                continue
            hint = difflib.get_close_matches(want, sorted(pool), 3, 0.5)
            if attr == "data-on" and want in points:
                carriers = ", ".join(sorted(t for t, m in CATALOG["items"].items() if m.get("carrier")))
                msg = f'{attr}="{want}": {want} is not a carrier (only {carriers} carry a page); pin callouts to it with data-at, or put the page on a carrier'
            else:
                msg = f'{attr}="{want}" is not in the space' + (f"; did you mean {', '.join(hint)}?" if hint else f"; the space offers {', '.join(sorted(pool)) or 'none'}")
            errs.append(msg)
    if errs:
        die("the deck names things the space does not have (python3 scripts/build.py 3deck.json --names lists them):\n  " + "\n  ".join(errs))
    return sorted(used)


def scene_path(ref, cfg_dir):
    if ref == "space":
        return ENGINE / "space.js"
    if ref.startswith("builtin:"):
        p = SCENES / (ref.split(":", 1)[1] + ".js")
    else:
        p = (cfg_dir / ref).resolve()
    if not p.is_file():
        die(f"scene not found: {ref} ({p})")
    return p


def build(cfg, cfg_dir, v):
    if not v.get("source", cfg.get("source")):
        die(f"variant {v['name']!r} has no source (set it on the variant or at the top level)")
    src = (cfg_dir / v.get("source", cfg.get("source"))).resolve()
    text = src.read_text(encoding="utf-8")
    if text.count('<div id="stage"') != 1:
        die('the deck needs exactly one <div id="stage"> (see references/deck-format.md)')

    order = v.get("order", cfg.get("order"))
    if order:
        text = reorder(text, order)
    # [old, new] must match exactly once; [old, new, n] exactly n times (a footer repeated on every page of a chapter)
    for pair in v.get("renumber", cfg.get("renumber", [])):
        old, new, want = pair[0], pair[1], (pair[2] if len(pair) > 2 else 1)
        n = text.count(old)
        if n != want:
            die(f"renumber {old!r} matches {n} times, expected {want}")
        text = text.replace(old, new)

    if v.get("strip_scripts", cfg.get("strip_scripts")):
        text = re.sub(r"<script\b[^>]*>.*?</script>", "", text, flags=re.S)
    elif re.search(r"<script\b", text):
        print("build: warning: the deck has its own <script>; if it also handles keys, the two runtimes will fight")

    text = inline_assets(text, src.parent)
    look = dict(cfg.get("look", {}))
    look.update(v.get("look", {}))
    scene_ref = v.get("scene") or cfg.get("scene")
    # a space is built to carry the pages, so its words go on its things unless the config says otherwise
    runtime_cfg = {"zones": v.get("zones", cfg.get("zones", [])), "look": look, "rail": v.get("rail", cfg.get("rail", True)),
                   "renumber": v.get("renumber", cfg.get("renumber", [])), "variant": v["name"],
                   "text": v.get("text", cfg.get("text", "world" if scene_ref == "space" else "float"))}
    if scene_ref == "space":
        carrier_runs(text, v.get("space", cfg.get("space")) or {})
    if runtime_cfg["text"] not in ("float", "world"):
        die(f'"text" must be "float" or "world", not {runtime_cfg["text"]!r} (references/config.md)')
    if not scene_ref:
        die('no scene chosen: set "scene" to "space" (a room built from a description, references/space.md) or "builtin:<name>" (references/metaphors.md); this is step 2 of the wizard')
    dup = [n for n, c in collections.Counter(re.findall(r'data-on="([^"]+)"', text)).items() if c > 1]
    if dup:
        die("each carrier holds one page, but these names carry more than one: " + ", ".join(sorted(dup)) + ". Give each page its own carrier (references/deck-format.md, data-on)")
    if scene_ref == "space":
        space = v.get("space", cfg.get("space"))
        if space is None:
            die('"scene": "space" needs a "space" description (references/space.md)')
        errs, warns = space_check(space, len(runtime_cfg["zones"]))
        for w in warns:
            print("build: space:", w)
        if errs:
            die("the space description has problems (references/space.md):\n  " + "\n  ".join(errs))
        runtime_cfg["space"] = dict(space, used=space_used(text, space))
    scene_file = scene_path(scene_ref, cfg_dir)
    errors, warnings = lint.lint(str(scene_file))
    for w in warnings:
        print("build: lint warning:", w)
    if errors:
        die("the scene has problems that break on real GPUs or offline (references/pitfalls.md):\n  " + "\n  ".join(errors))
    scene_src = scene_file.read_text(encoding="utf-8")
    css = (ENGINE / "runtime.css").read_text(encoding="utf-8") + (ENGINE / "stage.css").read_text(encoding="utf-8") + (ENGINE / "anchor.css").read_text(encoding="utf-8")
    vars_ = f":root{{--d3-bg:{look.get('bg', '#04060A')};--d3-accent:{look.get('accent', '#4FD8FF')}}}"
    theme = look.get("theme", "dark")
    js = "\n".join([
        "window.__3DECK__ = " + json.dumps(runtime_cfg, ensure_ascii=False) + ";",
        (VENDOR / "three.min.js").read_text(encoding="utf-8"),
        (ENGINE / "runtime.js").read_text(encoding="utf-8"),
        (ENGINE / "kit.js").read_text(encoding="utf-8"),
        scene_src,
        (ENGINE / "anchor.js").read_text(encoding="utf-8"),
        (ENGINE / "stage.js").read_text(encoding="utf-8"),
    ])
    if "</head>" not in text or "</body>" not in text:
        die("the deck needs </head> and </body>")
    text = text.replace("</head>", f"<style data-3deck>{vars_}\n{css}</style>\n</head>", 1)
    text = text.replace("<html", f'<html data-theme="{theme}"', 1) if "data-theme=" not in text else text
    # a literal </script> inside a script would end it early
    js = js.replace("</script", "<\\/script")
    text = text.replace("</body>", f"<script data-3deck>\n{js}\n</script>\n</body>", 1)
    suffix = v.get("title_suffix")
    if suffix:
        text = re.sub(r"</title>", suffix + "</title>", text, count=1)

    check_single_file(text)
    out = (cfg_dir / v.get("out", f"build/{v['name']}.html")).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(text, encoding="utf-8")
    kb = out.stat().st_size / 1024
    print(f"{v['name']}: {out}  {kb:,.0f} KB" + ("  (large: over 8 MB, check images)" if kb > 8192 else ""))
    return out


def main():
    args = sys.argv[1:]
    if not args or args[0] in ("-h", "--help"):
        print(__doc__)
        sys.exit(0 if args else 2)
    cfg_path = pathlib.Path(args[0]).resolve()
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    only = args[args.index("--only") + 1] if "--only" in args else None
    variants = cfg.get("variants") or [{"name": cfg.get("name", "deck"), "out": cfg.get("out", "build/deck-3d.html")}]
    picked = [v for v in variants if not only or v["name"] == only]
    if not picked:
        die(f"no variant named {only!r}; have {[v['name'] for v in variants]}")
    if "--names" in args:
        for v in picked:
            space = v.get("space", cfg.get("space"))
            if space is None:
                die(f"variant {v['name']!r} has no \"space\"; --names lists what a space offers")
            zones = v.get("zones", cfg.get("zones", []))
            print(f"{v['name']}:")
            last = None
            for k, t, n, kind in space_names(space):
                if k != last:
                    label = zones[k]["label"] if k < len(zones) else "?"
                    print(f"  station {k} ({label})")
                    last = k
                print(f"    {'data-on' if kind == 'surface' else 'data-at'}=\"{n}\"   ({t})")
        return
    for v in picked:
        build(cfg, cfg_path.parent, v)


if __name__ == "__main__":
    main()
