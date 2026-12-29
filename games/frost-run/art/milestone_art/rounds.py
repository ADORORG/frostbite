"""The pickups and the three rounds cleared."""

import math

from milestone_art.badge import badge, ground
from milestone_art.motifs import crystal, egg, floe, key
from milestone_art.shapes import EGG, FROST, FROST_DEEP, ICE, KEY, MINT, MINT_DEEP, MINT_PALE, STEEL, circle, ellipse, line, path, poly, sparkle, stroke


def drawings():
    d = {}
    d["first-crystal"] = badge(ground() + crystal(64, 66, 30) + sparkle(90, 38, 7) + sparkle(40, 44, 4))
    d["first-egg"] = badge(ground() + egg(64, 66, 30) + sparkle(92, 42, 6), EGG)
    d["first-key"] = badge(ground() + key(60, 62, 32) + sparkle(88, 40, 6), KEY)
    d["floe-clear"] = badge(
        floe(64, 78, 42, 16)
        + circle(36, 76, 5, STEEL)
        + circle(92, 80, 6, STEEL)
        + sparkle(64, 46, 10, MINT_PALE)
        + sparkle(42, 54, 5)
        + sparkle(86, 54, 5)
    )
    islets = "".join(ellipse(64 + math.cos(a) * 34, 74 + math.sin(a) * 18, 9, 4.5, "url(#ice)") for a in [i / 5 * math.tau - math.pi / 2 for i in range(5)])
    d["sound-clear"] = badge(
        ellipse(64, 76, 58, 30, "#163447")
        + path("M10 70Q36 64 64 70T118 70", "none", stroke(FROST_DEEP, 1.4))
        + ellipse(64, 76, 14, 7, "url(#ice)")
        + islets
        + sparkle(64, 40, 9, MINT_PALE)
    )
    spires = "".join(
        poly([(x - w, 86), (x, 86 - h), (x + w, 86)], c)
        for x, w, h, c in [(36, 7, 26, FROST), (50, 8, 38, ICE), (64, 9, 50, ICE), (78, 8, 38, ICE), (92, 7, 26, FROST)]
    )
    d["crown-clear"] = badge(ground(88) + spires + path("M30 86H98V94H30Z", FROST_DEEP) + sparkle(64, 26, 7, MINT_PALE), "#b39cff")
    branches = ""
    for i in range(6):
        a = i / 6 * math.tau - math.pi / 2
        ex, ey = 64 + math.cos(a) * 42, 64 + math.sin(a) * 42
        branches += line(64, 64, ex, ey, ICE, 4.2)
        for t, length in [(0.45, 13), (0.72, 9)]:
            bx, by = 64 + math.cos(a) * 42 * t, 64 + math.sin(a) * 42 * t
            for side in (-1, 1):
                b = a + side * 0.75
                branches += line(bx, by, bx + math.cos(b) * length, by + math.sin(b) * length, ICE, 3)
        branches += circle(ex, ey, 3.4, MINT)
    d["perfect-haul"] = badge(branches + circle(64, 64, 7, MINT) + circle(64, 64, 3, ICE))
    shield = path("M64 34L90 44V64C90 80 78 92 64 98C50 92 38 80 38 64V44Z", "url(#ice)", stroke(FROST_DEEP, 2.4))
    d["untouched-floe"] = badge(floe(64, 96, 50, 12) + shield + path("M52 64L61 74L78 54", "none", stroke(MINT_DEEP, 5)))
    return d
