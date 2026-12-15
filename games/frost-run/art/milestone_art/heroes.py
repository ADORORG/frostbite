"""Winning a round as each hero."""

from milestone_art.badge import badge, ground
from milestone_art.motifs import blob
from milestone_art.shapes import CYAN, FROST, ICE, LAMP, MINT, MINT_DEEP, MINT_PALE, NIGHT, PINK, STEEL, circle, ellipse, f, line, path, poly, sparkle, stroke


def drawings():
    d = {}
    horn = lambda side: path(
        f"M{f(64 + side * 12)} 50C{f(64 + side * 34)} 30 {f(64 + side * 44)} 58 {f(64 + side * 30)} 66C{f(64 + side * 20)} 72 {f(64 + side * 18)} 60 {f(64 + side * 26)} 58",
        "none",
        stroke(PINK, 7),
    )
    d["win-as-volt"] = badge(
        ground(96)
        + path("M48 50Q64 36 80 50L76 86Q64 98 52 86Z", "#2a3f9e", stroke(CYAN, 2.4))
        + horn(-1)
        + horn(1)
        + circle(57, 64, 3.4, CYAN)
        + circle(71, 64, 3.4, CYAN)
        + line(52, 76, 76, 76, CYAN, 1.6, ' opacity="0.7"')
        + line(54, 82, 74, 82, CYAN, 1.6, ' opacity="0.7"'),
        CYAN,
    )
    wing = lambda side: path(f"M{f(64 + side * 16)} 66L{f(64 + side * 46)} 44L{f(64 + side * 38)} 62L{f(64 + side * 46)} 72Z", MINT_DEEP)
    d["win-as-nib"] = badge(
        ground(96)
        + wing(-1)
        + wing(1)
        + ellipse(64, 72, 20, 22, MINT)
        + poly([(52, 52), (56, 40), (60, 52)], MINT_PALE)
        + poly([(68, 52), (72, 40), (76, 52)], MINT_PALE)
        + ellipse(64, 82, 11, 8, MINT_PALE)
        + circle(56, 66, 3.6, NIGHT)
        + circle(72, 66, 3.6, NIGHT)
        + circle(57, 65, 1.2, ICE)
        + circle(73, 65, 1.2, ICE)
    )
    d["win-as-lumen"] = badge(
        ground(96)
        + line(30, 96, 92, 34, STEEL, 5)
        + path("M80 26Q96 30 104 46", "none", stroke(FROST, 6))
        + circle(64, 66, 22, LAMP, ' opacity="0.25"')
        + path("M54 54H74L72 82H56Z", "#2a3440", stroke(FROST, 2))
        + ellipse(64, 68, 6, 9, LAMP)
        + path("M58 54Q64 42 70 54", "none", stroke(FROST, 2)),
        LAMP,
    )
    d["win-as-hrimm"] = badge(
        ground(98)
        + path("M22 108Q24 86 40 82H88Q104 86 106 108Z", "#4f7f9b")
        + path("M38 90V70Q38 50 64 50Q90 50 90 70V90Q64 100 38 90Z", "#6f9bb6")
        + "".join(poly([(x - 6, 54), (x, 54 - h), (x + 6, 54)], ICE) for x, h in [(44, 14), (54, 22), (64, 28), (74, 22), (84, 14)])
        + path("M46 72H82", "none", stroke(NIGHT, 3))
        + circle(54, 68, 3.4, CYAN)
        + circle(74, 68, 3.4, CYAN)
        + path("M54 84Q64 90 74 84", "none", stroke(NIGHT, 2.4)),
        "#7cc8ff",
    )
    d["win-as-pip"] = badge(ground(96) + blob(64, 68, 26) + sparkle(98, 38, 6) + sparkle(30, 46, 4))
    return d
