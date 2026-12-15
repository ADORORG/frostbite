"""How the snowball moves: speed, hops, ducks, near misses, hops between floes."""

import math

from milestone_art.badge import badge, ground
from milestone_art.motifs import blob, crystal, snowball
from milestone_art.shapes import FROST, FROST_DEEP, ICE, MINT, MINT_DEEP, MINT_PALE, NIGHT, circle, ellipse, f, line, path, poly, sparkle, stroke


def drawings():
    d = {}
    watch = circle(66, 68, 28, "url(#ice)", stroke(FROST_DEEP, 3)) + path("M60 34H72V40H60Z", FROST_DEEP)
    marks = "".join(line(66 + math.cos(a) * 21, 68 + math.sin(a) * 21, 66 + math.cos(a) * 25, 68 + math.sin(a) * 25, FROST_DEEP, 2) for a in [i / 12 * math.tau for i in range(12)])
    d["swift-floe"] = badge(
        line(14, 56, 32, 56, FROST, 3) + line(10, 68, 30, 68, FROST, 3) + line(16, 80, 32, 80, FROST, 3) + watch + marks + line(66, 68, 66, 50, NIGHT, 3.2) + line(66, 68, 80, 74, MINT_DEEP, 3.2) + circle(66, 68, 3, NIGHT)
    )
    d["hop-scotch"] = badge(
        ground(92)
        + path("M26 92Q64 6 102 92", "none", stroke(FROST, 2.4) + ' stroke-dasharray="5 6"')
        + snowball(64, 88, 16)
        + blob(64, 36, 11)
    )
    d["heads-down"] = badge(
        ground(92)
        + poly([(22, 50), (78, 44), (78, 56)], ICE)
        + poly([(78, 44), (96, 50), (78, 56)], FROST)
        + line(8, 46, 30, 46, FROST, 2, ' opacity="0.6"')
        + line(12, 56, 34, 56, FROST, 2, ' opacity="0.6"')
        + ellipse(64, 92, 20, 11, ICE)
        + circle(56, 89, 2.4, NIGHT)
        + circle(70, 89, 2.4, NIGHT)
    )
    d["close-shave"] = badge(
        ground(92)
        + line(8, 70, 40, 70, FROST, 3, ' opacity="0.6"')
        + line(12, 82, 44, 82, FROST, 3, ' opacity="0.6"')
        + snowball(60, 76, 17)
        + blob(94, 74, 12)
        + sparkle(78, 64, 6, MINT_PALE)
    )
    d["double-spark"] = badge(ground() + crystal(46, 70, 24) + crystal(82, 62, 24) + sparkle(64, 34, 8) + sparkle(100, 92, 5))
    stops = [(64 + math.cos(a) * 36, 66 + math.sin(a) * 26) for a in [i / 5 * math.tau - math.pi / 2 for i in range(5)]]
    trail = "M" + "L".join(f"{f(x)} {f(y)}" for x, y in stops + [stops[0]])
    d["island-hopper"] = badge(
        ellipse(64, 70, 58, 38, "#163447")
        + path(trail, "none", stroke(MINT, 2.4) + ' stroke-dasharray="4 5"')
        + "".join(ellipse(x, y, 10, 6, "url(#ice)") for x, y in stops)
        + blob(64, 44, 8)
    )
    return d
