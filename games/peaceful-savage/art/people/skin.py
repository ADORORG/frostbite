"""The tones of each of the family, and how their heads, hands and arms are painted."""

import cv2
import numpy as np

from paint import bleed, head_uv, linear, mask_at, near, noise, solid, spread, to_bytes

TONES = {
    "ali": {"base": "#8a5636", "deep": "#4d2a1a", "lip": "#704033", "lower": "#8f5643", "brow": 1.15, "brows": "#0d0705", "warm": 0.5},
    "heerah": {"base": "#a9683f", "deep": "#66371f", "lip": "#8e3f3c", "lower": "#b65a50", "brow": 0.9, "brows": "#120907", "warm": 0.8},
    "kai": {"base": "#955c39", "deep": "#58311d", "lip": "#7d4437", "lower": "#a06049", "brow": 0.95, "brows": "#120a07", "warm": 0.85},
    "zora": {"base": "#9c613d", "deep": "#5e351f", "lip": "#8c4b41", "lower": "#ba7060", "brow": 0.72, "brows": "#150b08", "warm": 1.0},
}


def strokes(shape, lines, width):
    """Fine hairs, drawn smooth: each a short polyline of points in pixels."""
    k = 4
    out = np.zeros(shape, np.uint8)
    for points, weight in lines:
        flat = np.round(np.array(points) * 2**k).astype(np.int32)
        cv2.polylines(out, [flat], False, int(255 * weight), max(1, int(round(width))), cv2.LINE_AA, k)
    return out.astype(np.float32) / 255


def brow_lines(place, mask, eyes, seed, thick):
    """Brow hairs laid along a curve over each eye, found on the picture by where each point of it is on the face."""
    random = np.random.default_rng(seed)
    e = eyes[0][0]
    lines = []
    ys, xs = np.nonzero(mask)
    where = place[ys, xs]
    front = where[:, 2] > eyes[0][2] - 0.6 * e
    ys, xs, where = ys[front], xs[front], where[front]
    for side in (1, -1):
        for _ in range(int(230 * thick)):
            t = random.random()
            x = e * (0.36 + 1.42 * t)
            arch = 0.63 + 0.24 * np.sin(np.clip(t * 1.25, 0, 1) * np.pi * 0.62) - 0.34 * max(0, t - 0.62) ** 1.3
            wide = 0.15 * thick * (1 - 0.72 * t**1.6) * min(1, 0.55 + t * 5)
            y = eyes[0][1] + e * (arch + (random.random() - 0.5) * 2 * wide)
            lean = 1.25 - 1.15 * min(1, t * 1.7) - 0.3 * t + (random.random() - 0.5) * 0.35
            far = e * (0.2 + 0.1 * random.random()) * (1 - 0.35 * t)
            points = []
            for s in (0, 0.5, 1):
                goal = np.array([side * (x + np.cos(lean) * far * s), y + np.sin(lean) * far * s - 0.02 * e * s * s])
                d = np.hypot(where[:, 0] - goal[0], where[:, 1] - goal[1])
                n = int(d.argmin())
                points.append([xs[n], ys[n]])
            if max(abs(np.diff(np.array(points), axis=0)).max(0)) < 60:
                lines.append((points, (0.5 + 0.4 * random.random()) * min(1, 0.4 + t * 5)))
    return lines


def head(who, corners, eyes, mouth, inside_hair, size=1024):
    """The head's three pictures: its colour, and in one more its fine relief, how rough it is and where gold lies under it."""
    tone = TONES[who]
    uv = np.stack([c["uv"] for c in corners])
    data = np.concatenate([np.stack([c[n] for c in corners]) for n in ("at", "to", "uv", "open")], -1)
    flat = head_uv(uv)
    flat[..., 1] = 1 - flat[..., 1]
    grid, mask = spread(flat, data, (size, size))
    at, to, base_uv, air = grid[..., :3], grid[..., 3:6], grid[..., 6:8], grid[..., 8]
    e = eyes[0][0]
    young = who in ("kai", "zora")
    base, deep = linear(tone["base"]), linear(tone["deep"])
    colour = np.ones((size, size, 3)) * base
    # Skin is never one colour: broad drifts of deeper and lighter, a fine mottling, and light on the high places of the face.
    drift = solid(at, 22, 3) * 0.5 + solid(at, 55, 5) * 0.35 + solid(at, 160, 9) * 0.25
    high = near(at, [0, eyes[0][1] + 2.3 * e, eyes[0][2]], [2.0 * e, 1.1 * e, 2 * e]) * 0.35
    ridge = near(at, [0, eyes[0][1] - 0.55 * e, eyes[0][2] + 0.8 * e], [0.28 * e, 1.1 * e, 1.2 * e]) * 0.4
    low = np.zeros((size, size))
    red = np.zeros((size, size))
    for side in (1, -1):
        eye = np.array([side * e, eyes[0][1], eyes[0][2]])
        high += near(at, eye + [side * 0.55 * e, -0.85 * e, 0], [0.75 * e, 0.4 * e, 1.6 * e]) * 0.55
        low += near(at, eye + [0, -0.32 * e, 0.2 * e], [0.8 * e, 0.3 * e, 1.0 * e]) * (0.1 if young else 0.2)
        low += near(at, eye + [0, 0.4 * e, 0.1 * e], [0.85 * e, 0.26 * e, 1.0 * e]) * (0.14 if young else 0.24)
        red += near(at, eye + [side * 0.35 * e, -1.25 * e, 0], [0.8 * e, 0.6 * e, 1.6 * e]) * tone["warm"]
    red += near(at, [0, eyes[0][1] - 1.35 * e, eyes[0][2] + 0.9 * e], [0.6 * e, 0.45 * e, 1.0 * e]) * 0.7
    red += mask_at("ears", base_uv) * 0.7
    low += np.clip((-to[..., 1] - 0.35) * 1.2, 0, 1) * 0.35
    low += np.clip(np.abs(at[..., 0]) / (2.6 * e) - 0.85, 0, 1) * 0.5
    share = np.clip(0.18 + low * 0.75 - (high + ridge) * 0.32 - drift * 0.55, -0.35, 1)[..., None]
    colour = np.where(share > 0, colour * (1 - share) + deep * share, colour * (1 - share * 0.75))
    colour = colour * (1 + red[..., None] * np.array([0.22, -0.05, -0.08]))
    # Lips: the upper one deeper, the lower full and rosier, a soft darker line round them.
    lips = cv2.GaussianBlur(mask_at("lips", base_uv), (0, 0), 1.5)
    seam = mouth[1]
    lower = np.clip((seam - at[..., 1]) / (0.12 * e) + 0.5, 0, 1)[..., None]
    lip = linear(tone["lip"]) * (1 - lower) + linear(tone["lower"]) * lower
    lip = lip * (1 + (noise((size, size), 6, 21) * 0.14)[..., None])
    colour = colour * (1 - lips[..., None] * 0.86) + lip * lips[..., None] * 0.86
    edge = np.clip(cv2.GaussianBlur(lips, (0, 0), 6) - lips, 0, 1)
    colour *= 1 - edge[..., None] * 0.45
    lids = cv2.GaussianBlur(mask_at("eyelids", base_uv), (0, 0), 3)
    # Mama wears plum and gold on her lids, and a line of kohl that lifts away from the outer corner of each eye.
    shade, much = (linear("#6d2f4e"), 0.42) if who == "heerah" else (deep, 0.16 if young else 0.26)
    colour = colour * (1 - lids[..., None] * much) + shade * lids[..., None] * much
    if who == "heerah":
        wing = kohl(at, eyes)[..., None]
        colour = colour * (1 - wing * 0.92) + linear("#0c0508") * wing * 0.92
    inside = cv2.GaussianBlur(mask_at("inside-mouth", base_uv), (0, 0), 1)
    colour = colour * (1 - inside[..., None]) + linear("#5a1f1f") * inside[..., None]
    # The shadow of the brow, then its hairs.
    hair = linear(tone["brows"])
    lines = brow_lines(at, mask, eyes, 7, tone["brow"])
    brow = strokes((size, size), lines, 1.2)
    under = cv2.GaussianBlur(brow, (0, 0), 4)
    colour *= 1 - np.clip(under * 0.9, 0, 0.55)[..., None]
    colour = colour * (1 - brow[..., None] * 0.92) + hair * brow[..., None] * 0.92
    if who == "ali":
        grown = beard(at, eyes, mouth) * mask
        colour *= 1 - np.clip(cv2.GaussianBlur(grown, (0, 0), 3) * 0.62, 0, 0.7)[..., None]
        whiskers = strokes((size, size), beard_lines(grown, 11), 1.1)
        colour = colour * (1 - whiskers[..., None] * 0.9) + hair * whiskers[..., None] * 0.9
    # Under the hair the scalp is dark, and its edge is made of roots, not a line.
    grown = inside_hair(at) + solid(at, 260, 61) * 0.5 + noise((size, size), 3, 62) * 0.35
    scalp = np.clip(grown / 0.35 + 0.15, 0, 1) ** 1.4
    scalp *= 1 - np.clip(cv2.GaussianBlur(mask_at("ears", base_uv), (0, 0), 5) * 1.6, 0, 1)
    if who == "zora":
        # The parting between her puffs.
        scalp *= 1 - 0.8 * np.exp(-((at[..., 0] / (0.07 * e)) ** 2)) * (at[..., 1] > eyes[0][1])
    colour = colour * (1 - scalp[..., None] * 0.93) + hair * scalp[..., None] * 0.93
    colour *= (0.42 + 0.58 * np.clip(air, 0, 1) ** 1.1)[..., None]
    # Fine relief: pores over the nose and cheeks, creases across the lips; and how wet each place is.
    pores = noise((size, size), 3, 31) + 0.6 * noise((size, size), 5, 32)
    relief = 0.5 + pores * (0.05 if young else 0.11) * (1 - lips) + brow * 0.25
    relief += lips * noise((size, size // 1), 4, 33) * 0.35
    oily = near(at, [0, eyes[0][1] - 0.2 * e, eyes[0][2] + 0.6 * e], [0.9 * e, 2.6 * e, 1.8 * e])
    rough = 0.62 - 0.17 * oily - 0.24 * lips - 0.1 * lids + pores * 0.06 + brow * 0.45 + scalp * 0.3
    marks = gold_marks(who, at, eyes) if who in ("heerah", "zora") else np.zeros((size, size))
    colour = bleed(colour.astype(np.float32), mask, 14)
    look = bleed(np.stack([relief, rough, marks], -1).astype(np.float32), mask, 14)
    return to_bytes(colour), (np.clip(look, 0, 1) * 255).astype(np.uint8)


def body_tone(who):
    """The plain tone of the hands, the arms and the shoulders."""
    tone = TONES[who]
    return linear(tone["base"]) * 0.82 + linear(tone["deep"]) * 0.18


def beard(at, eyes, mouth):
    """Where Ali's goatee and moustache grow (0 to 1), with a day's shadow along the jaw."""
    e = eyes[0][0]
    y = at[..., 1] - mouth[1]
    x = np.abs(at[..., 0])
    ahead = np.clip((at[..., 2] - (eyes[0][2] - 1.6 * e)) / (0.8 * e), 0, 1)
    tache = np.exp(-(((y - 0.46 * e) / (0.17 * e)) ** 2)) * np.clip(1.3 - x / (0.85 * e), 0, 1)
    sides = np.exp(-(((x - 0.93 * e) / (0.2 * e)) ** 2)) * np.clip((0.5 * e - y) / (0.3 * e), 0, 1)
    chin = np.clip((-0.42 * e - y) / (0.25 * e), 0, 1) * np.clip(1.25 - x / (0.95 * e), 0, 1)
    soul = np.exp(-((x / (0.17 * e)) ** 2)) * np.exp(-(((y + 0.42 * e) / (0.2 * e)) ** 2))
    jaw = np.clip((0.1 * e - y) / (0.6 * e), 0, 1) * np.clip((x - 0.9 * e) / (0.5 * e), 0, 1) * 0.28
    return np.clip(np.maximum.reduce([tache, sides * 0.85, chin, soul, jaw]), 0, 1) * ahead


def beard_lines(grown, seed):
    """The hairs of the beard: short, curling a little, all growing down and in toward the point of the chin."""
    random = np.random.default_rng(seed)
    ys, xs = np.nonzero(grown > 0.12)
    middle = xs.mean()
    lines = []
    for k in random.integers(0, len(xs), 5200):
        if random.random() > grown[ys[k], xs[k]] ** 1.4:
            continue
        lean = (middle - xs[k]) * 0.006 + (random.random() - 0.5) * 0.9
        far = 5 + random.random() * 6
        points = [[xs[k], ys[k]]]
        for _ in range(3):
            points.append([points[-1][0] + np.sin(lean) * far / 3, points[-1][1] + np.cos(lean) * far / 3])
            lean += (random.random() - 0.5) * 0.7
        lines.append((points, 0.35 + 0.55 * random.random()))
    return lines


def kohl(at, eyes):
    """A fine dark wing from the outer corner of each of Mama's eyes (0 to 1)."""
    e = eyes[0][0]
    x, y = np.abs(at[..., 0]) / e, (at[..., 1] - eyes[0][1]) / e
    t = np.clip((x - 1.3) / 0.5, 0, 1)
    line = 0.02 + t * 0.2 + t * t * 0.07
    thick = 0.05 * (1 - t) ** 0.8
    out = np.clip(1.4 - np.abs(y - line) / (thick + 1e-4), 0, 1) * (x > 1.3) * (t < 1) * (at[..., 2] > eyes[0][2] - 1.2 * e)
    return cv2.GaussianBlur(out.astype(np.float32), (0, 0), 1.0)


def gold_marks(who, at, eyes):
    """Gold that lies in the skin and lights: Mama's chevrons on her brow and under her eyes; a dust of stars on Zora's cheeks."""
    e = eyes[0][0]
    x, y = np.abs(at[..., 0]) / e, (at[..., 1] - eyes[0][1]) / e
    front = at[..., 2] > eyes[0][2] - 0.2 * e
    out = np.zeros(at.shape[:2])
    if who == "heerah":
        for k, (top, reach) in enumerate(((1.62, 0.26), (1.42, 0.36), (1.22, 0.2))):
            line = np.abs(y - (top + x * 0.75)) < 0.034 - k * 0.006
            out[line & (x < reach) & front] = 1
        gem = np.abs(x) * 1.6 + np.abs(y - 2.02) < 0.15
        out[gem & front] = 1
        for px, py, r in ((0.72, -0.62, 0.035), (0.95, -0.66, 0.045), (1.18, -0.62, 0.035), (1.38, -0.52, 0.025)):
            out[(np.hypot(x - px, y - py) < r) & front] = 1
    else:
        random = np.random.default_rng(12)
        for _ in range(15):
            px, py = 0.55 + random.random() * 1.0, -0.62 - random.random() * 0.55
            side = 1 if random.random() > 0.5 else -1
            out[(np.hypot(at[..., 0] / e * side - px, y - py) < 0.01 + random.random() * 0.014) & front] = 0.75
    return cv2.GaussianBlur(out, (0, 0), 0.8)
