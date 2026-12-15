"""Crates, snow, walls and the frost sight."""

import math

from milestone_art.badge import badge, ground
from milestone_art.motifs import egg, key, spike_ring
from milestone_art.shapes import CYAN, FROST, FROST_DEEP, ICE, MINT_PALE, NIGHT, circle, path, poly, sparkle, stroke


def drawings():
    d = {}
    d["crate-cracker"] = badge(
        ground(92)
        + poly([(64, 40), (92, 52), (64, 64), (36, 52)], ICE)
        + poly([(36, 52), (64, 64), (64, 96), (36, 84)], FROST)
        + poly([(64, 64), (92, 52), (92, 84), (64, 96)], FROST_DEEP)
        + path("M50 60L56 72L50 80L56 90M76 62L72 74L80 82", "none", stroke(NIGHT, 2))
        + poly([(98, 36), (106, 40), (100, 46)], ICE)
        + poly([(24, 38), (30, 34), (32, 42)], ICE)
    )
    shards = "".join(
        poly([(64 + math.cos(a) * 14, 68 + math.sin(a) * 14), (64 + math.cos(a + 0.35) * 30, 68 + math.sin(a + 0.35) * 30), (64 + math.cos(a - 0.3) * 26, 68 + math.sin(a - 0.3) * 26)], ICE if i % 2 else FROST)
        for i, a in enumerate(i / 7 * math.tau for i in range(7))
    )
    d["snow-crusher"] = badge(ground(92) + shards + circle(64, 68, 12, "url(#snow)") + sparkle(64, 68, 9, MINT_PALE))
    d["wall-breaker"] = badge(ground(92) + spike_ring(64, 70, 30, 8, 12, FROST, broken=(1, 2)) + egg(64, 70, 15) + poly([(90, 42), (98, 38), (96, 48)], ICE) + poly([(100, 58), (110, 60), (102, 66)], ICE))
    eye = path("M16 66Q64 22 112 66Q64 110 16 66Z", "url(#ice)", stroke(FROST_DEEP, 2.4))
    d["frost-sight"] = badge(eye + circle(64, 66, 20, "#163447") + key(64, 62, 14, CYAN, CYAN, ' stroke-dasharray="3 3"') + sparkle(98, 36, 6, CYAN), "#7cc8ff")
    return d
