#!/usr/bin/env python3
"""Read a flat deck: list its slides and chapters, draft a 3deck.json, or compare the text of two decks.

usage:
  python3 outline.py deck.html                  table of slides (kind, chapter, title, builds, characters)
  python3 outline.py deck.html --init out.json  also write a draft config: one zone per chapter, in order
  python3 outline.py a.html --diff b.html       compare the visible text of two decks (for imports)

Exit code 1 when the deck does not follow references/deck-format.md, or when --diff finds a difference.
"""
import html.parser, json, pathlib, re, sys
from difflib import SequenceMatcher


class Deck(html.parser.HTMLParser):
    """Collect top-level <section class="slide"> inside #stage: attributes, visible text, title, builds."""

    SKIP = {"script", "style", "template", "noscript"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.div = 0
        self.stage = None
        self.depth = 0
        self.slides = []
        self.cur = None
        self.skip = 0
        self.head = None
        self.all_text = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in self.SKIP:
            self.skip += 1
        if tag == "div":
            self.div += 1
            if a.get("id") == "stage":
                self.stage = self.div
        if tag == "section" and self.stage:
            if self.depth == 0 and "slide" in (a.get("class") or "").split():
                cls = (a.get("class") or "").split()
                self.cur = {"kind": "cover" if "cover" in cls else "end" if "end" in cls else "page",
                            "chapter": a.get("data-chapter", ""), "name": a.get("data-name", ""),
                            "title": "", "steps": 0, "text": []}
            self.depth += 1
        if self.cur is not None:
            if "data-step" in a:
                try:
                    self.cur["steps"] = max(self.cur["steps"], int(a["data-step"] or 0))
                except ValueError:
                    pass
            if tag in ("h1", "h2") and not self.cur["title"]:
                self.head = tag

    def handle_endtag(self, tag):
        if tag in self.SKIP:
            self.skip -= 1
        if tag == self.head:
            self.head = None
        if tag == "section" and self.stage:
            self.depth -= 1
            if self.depth == 0 and self.cur is not None:
                self.cur["text"] = re.sub(r"\s+", " ", "".join(self.cur["text"])).strip()
                self.slides.append(self.cur)
                self.cur = None
        if tag == "div":
            if self.stage == self.div:
                self.stage = None
            self.div -= 1

    def handle_data(self, data):
        if self.skip:
            return
        self.all_text.append(data)
        if self.cur is not None:
            self.cur["text"].append(data)
            if self.head:
                self.cur["title"] += data


def load(path):
    d = Deck()
    d.feed(pathlib.Path(path).read_text(encoding="utf-8"))
    return d


def visible(path):
    """All visible text of any HTML file, whitespace collapsed."""
    return re.sub(r"\s+", " ", "".join(load(path).all_text)).strip()


def main():
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    src = args[0]

    if "--diff" in args:
        a, b = visible(src), visible(args[args.index("--diff") + 1])
        if a == b:
            print(f"same text ({len(a)} characters)")
            return
        print(f"text differs ({len(a)} vs {len(b)} characters):")
        for op, i1, i2, j1, j2 in SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
            if op != "equal":
                print(f"  {op:7} {a[max(0, i1 - 12):i2 + 12]!r}  ->  {b[max(0, j1 - 12):j2 + 12]!r}")
        sys.exit(1)

    d = load(src)
    if not d.slides:
        print('no <section class="slide"> inside <div id="stage">: import the deck first (references/deck-format.md)')
        sys.exit(1)
    problems = []
    print("| # | kind | chapter | title | builds | chars |")
    print("| --- | --- | --- | --- | --- | --- |")
    for k, s in enumerate(d.slides, 1):
        title = (s["name"] or s["title"] or s["text"][:18]).strip()
        kind = s["kind"]
        print(f"| {k} | {kind} | {s['chapter'] or '—'} | {title[:28]} | {s['steps']} | {len(s['text'])} |")
        if s["kind"] == "page" and not s["chapter"]:
            problems.append(f"slide {k} has no data-chapter")
    chapters = []
    for s in d.slides:
        if s["kind"] == "page" and s["chapter"] and s["chapter"] not in chapters:
            chapters.append(s["chapter"])
    # a chapter split into two runs usually means a missing or wrong data-chapter
    runs = [s["chapter"] for s in d.slides if s["kind"] == "page" and s["chapter"]]
    runs = [c for k, c in enumerate(runs) if k == 0 or runs[k - 1] != c]
    for c in chapters:
        if runs.count(c) > 1:
            problems.append(f"chapter {c!r} appears in {runs.count(c)} separate runs")
    print(f"\n{len(d.slides)} slides, {len(chapters)} chapters: {' / '.join(chapters)}")
    for p in problems:
        print("warning:", p)

    if "--init" in args:
        out = pathlib.Path(args[args.index("--init") + 1])
        try:  # keep the source path relative when the config sits next to it (Python 3.7 has no is_relative_to)
            source = str(pathlib.Path(src).resolve().relative_to(out.resolve().parent))
        except ValueError:
            source = str(pathlib.Path(src).resolve())
        cfg = {
            "source": source,
            "zones": [{"label": c, "chapters": [c]} for c in chapters],
            "look": {"bg": "#04060A", "accent": "#4FD8FF", "accent2": "#3BE0A0", "frame": 0.72},
            "scene": "",  # chosen in step 2: "space" or "builtin:<name>"
            "variants": [{"name": "deck-3d", "out": "build/deck-3d.html"}],
            "wizard": {"step": 1},
        }
        if out.exists():
            sys.exit(f"{out} exists; not overwriting")
        out.write_text(json.dumps(cfg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"wrote {out}")
    if problems:
        sys.exit(1)


if __name__ == "__main__":
    main()
