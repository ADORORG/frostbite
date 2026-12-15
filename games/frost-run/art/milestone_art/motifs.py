"""Small figures the milestone pictures are made of: a crystal, an egg, a key, a snowball, a hero, a floe."""

import math

from milestone_art.shapes import EGG_DEEP, FROST, FROST_DEEP, ICE, KEY, KEY_DEEP, MINT, MINT_DEEP, MINT_PALE, NIGHT, RED, circle, ellipse, f, line, path, poly, stroke


def crystal(cx, cy, s, light=MINT_PALE, mid=MINT, dark=MINT_DEEP):
    """A cut crystal standing up, `s` about half its height."""
    top = (cx, cy - s)
    ul, ur = (cx - s * 0.55, cy - s * 0.35), (cx + s * 0.55, cy - s * 0.35)
    ll, lr = (cx - s * 0.42, cy + s * 0.55), (cx + s * 0.42, cy + s * 0.55)
    bottom = (cx, cy + s)
    return "".join(
        [
            poly([top, ur, (cx, cy - s * 0.1), ul], light),
            poly([ul, (cx, cy - s * 0.1), bottom, ll], mid),
            poly([ur, lr, bottom, (cx, cy - s * 0.1)], dark),
        ]
    )


def egg(cx, cy, s, fill="url(#egg)"):
    d = (
        f"M{f(cx)} {f(cy - s)}C{f(cx + s * 0.62)} {f(cy - s)} {f(cx + s * 0.78)} {f(cy + s * 0.2)} {f(cx + s * 0.72)} {f(cy + s * 0.42)}"
        f"C{f(cx + s * 0.62)} {f(cy + s * 0.86)} {f(cx + s * 0.3)} {f(cy + s * 0.98)} {f(cx)} {f(cy + s * 0.98)}"
        f"C{f(cx - s * 0.3)} {f(cy + s * 0.98)} {f(cx - s * 0.62)} {f(cy + s * 0.86)} {f(cx - s * 0.72)} {f(cy + s * 0.42)}"
        f"C{f(cx - s * 0.78)} {f(cy + s * 0.2)} {f(cx - s * 0.62)} {f(cy - s)} {f(cx)} {f(cy - s)}Z"
    )
    spots = "".join(
        circle(cx + dx * s, cy + dy * s, r * s, EGG_DEEP, ' opacity="0.55"')
        for dx, dy, r in [(-0.3, 0.1, 0.09), (0.22, 0.38, 0.07), (0.05, -0.35, 0.06), (0.35, -0.05, 0.05)]
    )
    shine = ellipse(cx - s * 0.28, cy - s * 0.42, s * 0.12, s * 0.22, ICE, ' opacity="0.7"')
    return path(d, fill) + spots + shine


def key(cx, cy, s, fill=KEY, deep=KEY_DEEP, dash=""):
    """A key standing up, its ring at the top; `s` about half its height."""
    ring = circle(cx, cy - s * 0.55, s * 0.36, "none", stroke(fill, s * 0.16) + dash)
    shaft = line(cx, cy - s * 0.2, cx, cy + s, fill, s * 0.16, dash)
    teeth = line(cx, cy + s * 0.62, cx + s * 0.3, cy + s * 0.62, fill, s * 0.14, dash) + line(
        cx, cy + s * 0.9, cx + s * 0.24, cy + s * 0.9, fill, s * 0.14, dash
    )
    gem = "" if dash else circle(cx, cy - s * 0.55, s * 0.11, deep)
    return ring + shaft + teeth + gem


def snowball(cx, cy, r):
    return circle(cx, cy, r, "url(#snow)") + ellipse(cx - r * 0.3, cy - r * 0.35, r * 0.28, r * 0.18, ICE, ' opacity="0.8"')


def blob(cx, cy, r, scarf=True):
    """A small round hero, from above the knees."""
    body = circle(cx, cy, r, ICE) + circle(cx - r * 0.32, cy - r * 0.15, r * 0.11, NIGHT) + circle(cx + r * 0.32, cy - r * 0.15, r * 0.11, NIGHT)
    feet = ellipse(cx - r * 0.42, cy + r * 0.95, r * 0.3, r * 0.16, FROST) + ellipse(cx + r * 0.42, cy + r * 0.95, r * 0.3, r * 0.16, FROST)
    band = path(f"M{f(cx - r * 0.9)} {f(cy + r * 0.25)}Q{f(cx)} {f(cy + r * 0.62)} {f(cx + r * 0.9)} {f(cy + r * 0.25)}", "none", stroke(RED, r * 0.28)) if scarf else ""
    return feet + body + band


def floe(cx, cy, rx, ry):
    cracks = path(
        f"M{f(cx - rx * 0.5)} {f(cy - ry * 0.1)}l{f(rx * 0.25)} {f(ry * 0.2)}l{f(rx * 0.18)} {f(-ry * 0.25)}"
        f"M{f(cx + rx * 0.15)} {f(cy + ry * 0.35)}l{f(rx * 0.2)} {f(-ry * 0.3)}l{f(rx * 0.2)} {f(ry * 0.1)}",
        "none",
        stroke(FROST_DEEP, 1.6),
    )
    return ellipse(cx, cy + ry * 0.18, rx, ry, FROST_DEEP) + ellipse(cx, cy, rx, ry, "url(#ice)") + cracks


def spike_ring(cx, cy, r, count, size, fill, broken=()):
    out = []
    for at in range(count):
        if at in broken:
            continue
        a = at / count * math.tau - math.pi / 2
        x, y = cx + math.cos(a) * r, cy + math.sin(a) * r
        out.append(poly([(x, y - size), (x + size * 0.45, y + size * 0.4), (x - size * 0.45, y + size * 0.4)], fill))
    return "".join(out)
