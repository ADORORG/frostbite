"""Draws milestone pictures: a square of 320 with a metal frame, a lit background, traced models and drawn effects, small enough to be written to the chain (`check.mjs`).

A scene is one line: which light, which metal, what is in front, what is behind, and the gradients the effects need.

    from draw import *
    @art("first-light", "gold")
    def _(tier): return stage("fire", tier, sprite("hero", 200, 190, 190) + flame(90, 230, 1.4), rays(160, 150, 14, 230, "#ffd08a", .12) + glow(160, 160, 130, "g"), FLAME + soft("g", "#ffb04a"))

`make.py` then writes them all. Needs trace.py beside it, and the studio's pictures in raw/.
"""
import math, random, os
from functools import lru_cache
from PIL import Image, ImageEnhance
import numpy as np
import trace

RAW = ["raw"]     # where the studio's pictures are
LEVEL = [0]       # how hard the tracer must save: turned up by make.py until a drawing fits
SCENES = {}

# --- short writing: every letter costs ---
def R(v): return str(int(round(v))) if abs(v - round(v)) < .05 else (("%.1f" % v).replace("0.", ".") if abs(v) < 1 else "%.1f" % v)
def attrs(k): return "".join(f' {a.replace("_", "-")}="{R(v) if isinstance(v, (int, float)) else v}"' for a, v in k.items())
def path(d, fill="none", **k): return f'<path d="{d}" fill="{fill}"' + attrs(k) + "/>"
def circle(x, y, r, fill, **k): return f'<circle cx="{R(x)}" cy="{R(y)}" r="{R(r)}" fill="{fill}"' + attrs(k) + "/>"
def group(body, **k): return f"<g{attrs(k)}>{body}</g>"
def at(body, x, y, s=1, turn=0): return group(body, transform=f"translate({R(x)} {R(y)})" + (f" rotate({R(turn)})" if turn else "") + (f" scale({s:g})" if s != 1 else ""))
def lines(points, close=True):
    """Straight lines through whole points, as short as can be."""
    pen = trace.Pen(); q = [(int(round(x)), int(round(y))) for x, y in points]; pen.move(q[0])
    for a in q[1:]:
        if a != (pen.x, pen.y): pen.to("l", a)
    return pen.out + ("z" if close else "")
def stops(*c): return "".join(f'<stop offset="{R(o)}" stop-color="{h}"' + (f' stop-opacity="{R(a)}"' if a != 1 else "") + "/>" for o, h, a in ((x + (1,))[:3] for x in c))
def radial(i, *c, cx=".5", cy=".5", r=".5"): return f'<radialGradient id="{i}" cx="{cx}" cy="{cy}" r="{r}">{stops(*c)}</radialGradient>'
def linear(i, *c, x1="0", y1="0", x2="0", y2="1"): return f'<linearGradient id="{i}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{stops(*c)}</linearGradient>'
def soft(i, colour, much=.85):
    """A light that fades to nothing, for glow()."""
    return radial(i, (0, colour, much), (1, colour, 0))

# --- the frame and the light: change both to the game's own ---
lights = {"dusk": ("#f3bfe6", "#8f6fd0", "#2c2a78"), "teal": ("#8df0e6", "#1f94a6", "#083a5c"), "crown": ("#c9a4ff", "#6a3fd0", "#22105e"), "mint": ("#b6ffd9", "#1fa884", "#07404c"),
          "sky": ("#d3f1ff", "#4c9fe0", "#173a86"), "warm": ("#ffe9b8", "#e08a63", "#5c2a6e"), "night": ("#6d7fe6", "#2a2f8e", "#0c0f3e"), "rose": ("#ffd0e4", "#d0609f", "#4a1c66")}
# The frame says how rare it is, and so do the milestone's words: never colour alone.
metals = {"silver": [(0, "#fbfdff"), (.35, "#97a3b2"), (.6, "#e6edf4"), (1, "#6d7887")], "gold": [(0, "#fff4c2"), (.35, "#cf8f1e"), (.6, "#ffe48a"), (1, "#8f5a0c")],
          "ice": [(0, "#f2feff"), (.35, "#58b4e2"), (.6, "#d2f7ff"), (1, "#2f7fb8")], "iris": [(0, "#ff9adf"), (.3, "#9aa6ff"), (.55, "#7ff3dd"), (.8, "#ffe58a"), (1, "#ff8f8f")]}
def snow(y=250, light="#eef4ff", shade="#b9cdf0"):
    """The snow it all stands on, with a blue shadow along its edge."""
    return path(f"M0 {y + 8}Q70 {y - 12} 160 {y}T320 {y - 4}V320H0z", shade) + path(f"M0 {y + 15}Q80 {y - 4} 165 {y + 8}T320 {y + 5}V320H0z", light)
def sea(y=236, dark="#0c5f86", light="#8fe9ea"):
    return path(f"M0 {y}H320V320H0z", dark) + path("".join(f"M{x} {y + d}h{w}" for x, d, w in ((14, 14, 60), (110, 24, 40), (200, 12, 70), (40, 44, 80), (170, 52, 100), (80, 70, 60))), "none", stroke=light, stroke_width=3.5, stroke_linecap="round", opacity=.55)
def aurora(low="#7dffcf", high="#c8a2ff"):
    """Two bands of the game's own sky."""
    return path("M0 92C60 40 120 118 190 66S290 40 320 62V30C280 12 236 24 184 40S70 26 0 58z", low, opacity=.38) + path("M0 54C70 14 128 76 200 30S290 8 320 20V0H0z", high, opacity=.3)
def flakes(seed=1, n=16):
    r = random.Random(seed)
    return group("".join(circle(r.randint(18, 302), r.randint(18, 240), r.choice((1.6, 2.2, 3)), "#fff") for _ in range(n)), opacity=.8)
def stage(light, tier, front, back="", defs="", floor=None, sky=True, seed=1):
    """`front` over `back` over the light, all cut to the rounded frame (nothing may spill past its corners)."""
    a, b, c = lights[light]
    d = radial("b", (0, a), (.55, b), (1, c), cy=".45", r=".72") + linear("f", *metals[tier], x2="1") + '<clipPath id="k"><rect x="4" y="4" width="312" height="312" rx="31"/></clipPath>' + defs
    inside = '<rect width="320" height="320" fill="url(#b)"/>' + (aurora() if sky else "") + back + (snow() if floor is None else floor) + flakes(seed) + front
    frame = '<rect x="6" y="6" width="308" height="308" rx="29" fill="none" stroke="url(#f)" stroke-width="9"/><rect x="13" y="13" width="294" height="294" rx="23" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><defs>{d}</defs><g clip-path="url(#k)">{inside}</g>{frame}</svg>'

# --- effects, drawn: no photograph of a flame or a glow can be traced ---
def rays(cx, cy, n, far, colour, much, turn=0, thin=.45):
    d = ""
    for k in range(n):
        a = turn + k * 2 * math.pi / n; b = a + 2 * math.pi / n * thin
        d += lines([(cx, cy), (cx + math.cos(a) * far, cy + math.sin(a) * far), (cx + math.cos(b) * far, cy + math.sin(b) * far)])
    return path(d, colour, opacity=much)
def glow(x, y, r, i): return circle(x, y, r, f"url(#{i})")
FLAME = linear("fl", (0, "#ffb52e"), (.5, "#ff7a18"), (1, "#e0280a"))
def flame(x, y, s=1):
    """Fire with a body: an edge, a middle and a white heart. Its foot is at x, y. Needs FLAME among the defs."""
    return at(path("M0 0C-19-3-28-22-19-42C-15-33-11-31-8-28C-11-47-3-64 9-76C7-59 19-50 24-34C28-17 17-3 0 0z", "url(#fl)") + path("M0-2C-10-4-14-16-8-27C-5-22-3-21-1-19C-2-30 3-39 8-44C8-34 14-28 15-19C16-10 9-3 0-2z", "#ffd45a") + path("M1-4C-4-5-5-12-1-19C2-13 7-13 8-17C10-10 7-5 1-4z", "#fff6cf"), x, y, s)
MOTE = radial("m", (0, "#fff"), (.22, "#b8fbff"), (.45, "#35d6f0", .75), (1, "#0aa", 0))
def mote(x, y, r): return circle(x, y, r, "url(#m)")
def spark(x, y, r, colour="#fff"): return path(f"M{R(x)} {R(y - r)}Q{R(x)} {R(y)} {R(x + r)} {R(y)}Q{R(x)} {R(y)} {R(x)} {R(y + r)}Q{R(x)} {R(y)} {R(x - r)} {R(y)}Q{R(x)} {R(y)} {R(x)} {R(y - r)}z", colour)
def sparks(*places, colour="#fff"): return "".join(spark(x, y, r, colour) for x, y, r in places)
def smoke(x, y, s, colour="#4a5a5c", much=.5): return at(path("M0 0C-16 0-20-14-10-20C-16-34 4-42 10-32C24-40 34-24 24-16C32-4 16 4 8-2C6 2 2 2 0 0z", colour, opacity=much), x, y, s)
def rock(x, y, s, seed, dark="#59655f", light="#8b9789"):
    r = random.Random(seed); p = [(math.cos(a) * r.uniform(.75, 1.1) * 20, math.sin(a) * r.uniform(.75, 1.1) * 20) for a in (k * math.pi / 3.5 for k in range(7))]
    return at(path(lines(p), dark) + path(lines([p[4], p[5], p[6], p[0], (2, 2)]), light), x, y, s)
def rush(*places, colour="#fff", much=.55, wide=5): return path("".join(f"M{x} {y}h{n}" for x, y, n in places), "none", stroke=colour, stroke_width=wide, stroke_linecap="round", opacity=much)

# --- a photograph from the studio, traced ---
def richer(im):
    """A small flat drawing wants more colour than a photograph has."""
    alpha = im.getchannel("A"); im = ImageEnhance.Contrast(ImageEnhance.Color(im.convert("RGB")).enhance(1.45)).enhance(1.06); im.putalpha(alpha); return im
@lru_cache(None)
def picture(name):
    for folder in RAW:
        if os.path.exists(f"{folder}/{name}.png"): return richer(Image.open(f"{folder}/{name}.png").convert("RGBA"))
    raise SystemExit("no picture " + name)
def whole(im): return im.getchannel("A").point(lambda v: 255 if v > 90 else 0).getbbox()
def eye(e, box, w, flip, look):
    """One eye, drawn as the game draws it: white, pupil, two lights and its lids, on the slant the face gives it."""
    k = w / (box[2] - box[0]); m = -1 if flip else 1; white, dark, lid = look
    X = lambda x: ((box[2] - x if flip else x - box[0]) * k + 2); Y = lambda y: (y - box[1]) * k + 2
    n = lambda v: ("%.2f" % v).rstrip("0").rstrip(".").replace("0.", ".", 1) if abs(v) < 1 else ("%.2f" % v).rstrip("0").rstrip(".")
    a, b = [v * k / 10 for v in e["side"]], [-v * k / 10 for v in e["top"]]
    px, py = e["look"][0] * 2.6, -e["look"][1] * 2.6
    out = circle(0, 0, 10, white) + (circle(px, py, 6.4, dark) if dark != white else "") + circle(2.4, -3.4, 2.6, "#fff") + circle(-2.6, 3, 1.3, "#fff", opacity=.8)
    if e["shut"] > .06:
        h = -(10.5 - 21 * min(1, e["shut"])); h = max(-9.9, min(9.9, h)); x = math.sqrt(100 - h * h)
        out += path(f"M{R(-x)} {R(h)}A10 10 0 {1 if h > 0 else 0} 1 {R(x)} {R(h)}z", lid)
    return f'<g transform="matrix({n(a[0] * m)} {n(a[1])} {n(b[0] * m)} {n(b[1])} {n(X(e["at"][0]))} {n(Y(e["at"][1]))})">{out}</g>'
def face(name, box, w, flip):
    look = EYES.get(name.split("-")[0])
    if look is None: return ""
    return "".join(eye(e, box, w, flip, look) for k, e in enumerate(seen().get(name, ())) if e["facing"] > .22 and (name, k) not in UNSEEN)
@lru_cache(None)
def seen():
    import json
    return json.load(open(f"{RAW[0]}/faces.json"))
# White, pupil and lid of each hero's eyes, as the game has them; and eyes that the head hides.
EYES = {"penguin": ("#1a1420", "#1a1420", "#2d3f63"), "volt": ("#fff6a0", "#1a0b3a", "#23b9d8"), "nib": ("#ffe08a", "#15202e", "#3a9fd4"), "lumen": ("#f7fdff", "#0d2a3a", "#7fcdf2"), "hrimm": ("#eaffff", "#0a5fd0", "#456fb4"), "pip": ("#1b1420", "#1b1420", "#dcecff")}
UNSEEN = set()
finest = [dict(colours=22, least=.75, speckle=6, even=3), dict(colours=20, least=.85, speckle=7, even=3), dict(colours=18, least=.95, speckle=9, even=3), dict(colours=16, least=1.05, speckle=10, even=5),
          dict(colours=15, least=1.2, speckle=12, even=5), dict(colours=13, least=1.4, speckle=15, even=5), dict(colours=12, least=1.6, speckle=20, even=7)]
@lru_cache(None)
def traced(name, w, flip, crop, turn, level):
    im = picture(name); box = whole(im); im = im.crop(box)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if turn: im = im.rotate(turn, Image.BICUBIC, expand=True)
    b = whole(im)
    if crop: W, H = im.size; b = (int(crop[0] * W), int(crop[1] * H), int(crop[2] * W), int(crop[3] * H))
    im = im.crop(b); h = round(w * im.size[1] / im.size[0]); big = Image.new("RGBA", (w + 4, h + 4)); big.paste(im.resize((w, h), Image.LANCZOS), (2, 2))
    return trace.group(trace.shapes(big, smooth=(5, 14), **finest[max(0, min(6, level))])) + face(name, box, w, flip), h
def sprite(name, x, y, w, flip=False, crop=None, turn=0, fine=0):
    """The studio's picture of something, traced, its middle at x, y and `w` across. `fine` below 0 spends more on it, above 0 less. (Faces are not turned or cropped with it.)"""
    body, h = traced(name, int(w), flip, crop, turn, LEVEL[0] + fine)
    return group(body, transform=f"translate({R(x - w / 2)} {R(y - h / 2)})")
def art(name, tier):
    def keep(f): SCENES[name] = (tier, f); return f
    return keep
