#!/usr/bin/env python3
"""Static checks on a scene file, for mistakes that are cheap to spot in the code (references/pitfalls.md).

usage: python3 lint.py <scene.js> [...]
build.py runs it on the variant's scene. Errors stop the build; warnings are printed.
"""
import re, sys


def first_arg(src, start):
    """The text of the first argument of a call whose '(' is at src[start]."""
    depth, i = 0, start
    while i < len(src):
        c = src[i]
        if c == "(":
            depth += 1
        elif c == ")":
            depth -= 1
            if depth == 0:
                return src[start + 1:i]
        elif c == "," and depth == 1:
            return src[start + 1:i]
        i += 1
    return src[start + 1:]


def lint(path):
    src = open(path, encoding="utf-8").read()
    errors, warnings = [], []

    def where(pos):
        return f"{path}:{src.count(chr(10), 0, pos) + 1}"

    # GLSL pow() with a base that can go negative: undefined, NaN on Apple GPUs
    for m in re.finditer(r"(?<![\w.])pow\(", src):
        if src[max(0, m.start() - 5):m.start()] == "Math.":
            continue
        base = first_arg(src, m.end() - 1).strip()
        guarded = re.match(r"^(max|abs|clamp|length|exp|dot\(\s*\w+\s*,\s*\w+\s*\)\s*\*\s*0)", base)
        if "-" in base and not guarded:
            errors.append(f"{where(m.start())}: pow({base[:40]}, ...) can get a negative base, which is undefined in GLSL "
                          "(coloured NaN specks on Apple GPUs); square it with x*x or wrap the base in max(..., 0.0) / abs()")

    # randomness must be reproducible
    for m in re.finditer(r"Math\.random\s*\(", src):
        errors.append(f"{where(m.start())}: Math.random(); use api.rnd(seed) so every build draws the same picture")

    # nothing may load at run time: the result is one offline file
    for m in re.finditer(r"\b(TextureLoader|GLTFLoader|FileLoader|ImageLoader|fetch\s*\(|XMLHttpRequest|import\s*\()", src):
        errors.append(f"{where(m.start())}: {m.group(1).strip('( ')} loads at run time; draw it on a canvas or embed it")

    # a gradient that fades to transparent on a transparent canvas, used as a texture, speckles on real GPUs
    for m in re.finditer(r"addColorStop\([^)]*rgba\([^)]*,\s*0(\.0*)?\s*\)", src):
        line_start = src.rfind("\n", 0, src.rfind("\n", 0, m.start())) + 1
        if "lint: opaque" in src[line_start:src.find("\n", m.end())]:
            continue  # the author says this canvas has an opaque fill underneath
        warnings.append(f"{where(m.start())}: gradient stop fading to alpha 0; if this canvas becomes a transparent texture "
                        "(halo, light pool, soft shadow), use api.radialTex(stops) instead; if the canvas is filled opaque "
                        "underneath, mark the line with // lint: opaque")

    # shader motion: the calm check can't see a whole surface sliding slowly back and forth, so catch fast clocks here
    names = set()
    for m in re.finditer(r"uniform\s+float\s+([^;]+);", src):
        names.update(n.strip() for n in m.group(1).split(","))
    clocks = [n for n in names if re.fullmatch(r"u?[Tt](ime)?|\w*[Tt]ime\w*", n)]
    if clocks:
        alt = "|".join(re.escape(n) for n in sorted(clocks, key=len, reverse=True))
        for m in re.finditer(rf"(?<![\w.])(?:({alt})\s*\*\s*([0-9]*\.?[0-9]+)|([0-9]*\.?[0-9]+)\s*\*\s*({alt}))(?![\w.])", src):
            speed = float(m.group(2) or m.group(3))
            if speed <= 0.8:
                continue
            line_start = src.rfind("\n", 0, src.rfind("\n", 0, m.start())) + 1
            if "lint: small" in src[line_start:src.find("\n", m.end())]:
                continue  # the author says this moves something small (wings, sparks, rain streaks)
            warnings.append(f"{where(m.start())}: shader clock {m.group(0).strip()} repeats every {6.283 / speed:.1f} s. Motion of large "
                            "areas (sea, sky, ground, foliage, a whole object) must repeat slower than every 8 s (speed 0.8 or less) "
                            "and move less than about 0.5 units, or the picture shakes (references/pitfalls.md). If this moves "
                            "only small things (wings, sparks, rain streaks), mark the line with // lint: small")

    # brightness wobbled by hand: large additive areas make even a small fast wobble read as flicker
    for m in re.finditer(r"\.(opacity|intensity|emissiveIntensity)\s*[*+-]?=[^;\n]*Math\.(sin|cos)\(", src):
        warnings.append(f"{where(m.start())}: {m.group(1)} changed with Math.{m.group(2)} by hand; brightness that breathes "
                        "goes through api.motion.pulse (amplitude 0.15 or less, period 3 s or more), or stays still")

    # real lights cost every material a shader variant and frame time
    n = len(re.findall(r"new THREE\.(PointLight|SpotLight)\b", src))
    if n > 8:
        warnings.append(f"{path}: {n} PointLight/SpotLight constructors; keep real lights within the kit's light budget "
                        "(about 6) and fake the rest with halos and light pools")
    return errors, warnings


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    bad = 0
    for path in sys.argv[1:]:
        errors, warnings = lint(path)
        for w in warnings:
            print("lint: warning:", w)
        for e in errors:
            print("lint: error:", e)
        bad += len(errors)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
