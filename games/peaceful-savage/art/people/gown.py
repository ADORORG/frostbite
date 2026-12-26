"""Mama's long gown from the waist down: close over the hips, falling free from the thigh, and open up one side in a high slit."""

import numpy as np

from cloth import Piece, drape, rims, smooth

# Where the slit is: how far round to her left it runs (radians from straight ahead), and how far down the skirt it starts.
ROUND, FROM = 0.62, 0.23


def outline(points, turns):
    """How far the outermost of some points reach from the middle in each direction (their convex outline, as cloth spans a hollow)."""
    aim = np.stack([np.sin(turns), np.cos(turns)], -1)
    far = np.linspace(-np.pi, np.pi, 120, endpoint=False)
    ways = np.stack([np.sin(far), np.cos(far)], -1)
    support = (points @ ways.T).max(0)
    # The outline along a direction is where the nearest of its bounding lines is met.
    slant = aim @ ways.T
    return np.where(slant > 0.05, support / np.maximum(slant, 0.05), 1e9).min(1)


def seam(quads, turn, t):
    """The line of corners the slit runs along, from its top down to the hem."""
    near = {}
    for q in quads:
        for k in range(4):
            a, b = int(q[k]), int(q[(k + 1) % 4])
            near.setdefault(a, set()).add(b)
            near.setdefault(b, set()).add(a)
    hem = np.nonzero(t > 0.995)[0]
    here = int(hem[np.abs(turn[hem] - ROUND).argmin()])
    line = [here]
    while t[here] > FROM:
        above = [v for v in near[here] if t[v] < t[here] - 1e-4]
        here = min(above, key=lambda v: abs(turn[v] - turn[here]))
        line.append(here)
    return line[::-1]


def cut(piece, line, turn):
    """Opens the seam: each corner along it below its top is made two, one for either side."""
    count = len(piece.at)
    twin = {v: count + k for k, v in enumerate(line[1:])}
    quads = piece.quads.copy()
    for k, q in enumerate(quads):
        edge = [turn[int(v)] for v in q if int(v) in twin]
        if edge and turn[q].mean() > np.mean(edge):
            quads[k] = [twin.get(int(v), int(v)) for v in q]
    rows = np.array(line[1:])
    grown = lambda values: np.concatenate([values, values[rows]])
    made = Piece(grown(piece.at), quads, grown(piece.weights), grown(piece.along), grown(piece.part))
    return made, np.array(line), np.array([line[0], *[twin[v] for v in line[1:]]])


def skirt(body, H, waist):
    base, verts = body.base, body.verts
    ids = base.of("helper-skirt")
    back = {int(v): k for k, v in enumerate(ids)}
    at = verts[ids].copy()
    quads = np.array([[back[i] for i in base.faces[f]] for f in base.groups["helper-skirt"]])
    t = (at[:, 1].max() - at[:, 1]) / np.ptp(at[:, 1])
    piece = Piece(at, quads, base.weights[ids], t[:, None], np.zeros(len(ids), int)).finer()
    t = piece.along[:, 0]
    middle = np.array([0, 0, body.j("pelvis")[2]])
    turn = np.arctan2(piece.at[:, 0], piece.at[:, 2] - middle[2])
    # Its top edge dips before and behind as it comes: every place is counted from the edge over it, so the band is level.
    edge = np.array([v for v in rims(piece.quads) if t[v] < 0.2])
    edge = edge[np.argsort(turn[edge])]
    over = np.interp(turn, turn[edge], t[edge], period=2 * np.pi)
    t = np.clip((t - over) / (1 - over), 0, 1)
    piece.along[:, 0] = t
    # Laid out afresh: each ring of it at its height, as close as the body's own outline allows over the hips, and full below.
    height = waist - t * (waist - 0.045 * H)
    # The seam of the slit is drawn straight, the cloth either side of it giving way.
    line = seam(piece.quads, turn, t)
    down = np.argsort(t[line])
    bent = ROUND - np.interp(t, t[line][down], turn[line][down])
    turn = turn + bent * np.clip(1 - np.abs(turn + bent - ROUND) / 0.9, 0, 1)
    legs = body.at[(body.part != 1) & (body.part != 2)] - middle
    # The lines of her body between the places it is made of, so it can be cut across at any height.
    bare = (body.part != 1) & (body.part != 2)
    sides = np.concatenate([body.quads[:, [k, (k + 1) % 4]] for k in range(4)])
    sides = body.at[sides[bare[sides].all(1)]]
    radius = np.zeros(len(t))
    for level in np.unique(np.round(t, 4)):
        on = np.abs(t - level) < 1e-4
        y = height[on][0]
        # At the band it lies on her hips just as they are there; below, over the widest near it.
        def lying(below, above):
            near = legs[(legs[:, 1] > y - below) & (legs[:, 1] < y + above)]
            return outline(near[:, [0, 2]], turn[on])

        wide = (0.009 + 0.013 * min(1, level / 0.08)) * H
        radius[on] = lying(wide, wide)
        if level < 0.05:
            low, high = sides[:, 0, 1], sides[:, 1, 1]
            over = (low < y) & (high >= y)
            part = ((y - low[over]) / (high - low)[over])[:, None]
            cut_ = sides[over, 0] * (1 - part) + sides[over, 1] * part - middle
            round_ = np.arctan2(cut_[:, 0], cut_[:, 2])
            by = np.argsort(round_)
            close = np.interp(turn[on], round_[by], np.hypot(cut_[:, 0], cut_[:, 2])[by], period=2 * np.pi)
            # Cloth spans the hollow of a back, though not all of it.
            close += 0.3 * np.maximum(0, outline(cut_[:, [0, 2]], turn[on]) - close)
            radius[on] = close + (radius[on] - close) * level / 0.05
    hips = radius[t < 0.35].max()
    flow = hips * (0.94 + 0.16 * t) + 0.012 * np.sin(turn * 9) * t
    ease = np.clip((t - 0.24) / 0.4, 0, 1)
    ease = ease * ease * (3 - 2 * ease)
    room = 0.003 + 0.009 * np.clip(t / 0.05, 0, 1) + 0.012 * np.clip((t - 0.3) / 0.2, 0, 1)
    radius = np.maximum(radius + room, (radius + room) * (1 - ease) + flow * ease)
    piece.at = np.stack([np.sin(turn) * radius, height, middle[2] + np.cos(turn) * radius], -1)
    # Each place on it goes with the leg it lies nearest, more the lower and the nearer the slit, so a stride opens it.
    side = np.clip(np.sin(turn) * 2.2, -1, 1)
    bone = lambda name: base.bones.index(name)
    follow = np.zeros_like(piece.weights)
    knee = np.clip((body.j("l-knee")[1] + 0.05 * H - height) / (0.1 * H), 0, 1)
    for s, sign in (("L", 1), ("R", -1)):
        mine = np.clip(0.5 + sign * side * 0.5, 0, 1)
        follow[:, bone(f"upperleg01.{s}")] = mine * (1 - knee) * 0.5
        follow[:, bone(f"upperleg02.{s}")] = mine * (1 - knee) * 0.5
        follow[:, bone(f"lowerleg01.{s}")] = mine * knee
    much = (np.clip((t - 0.12) / 0.3, 0, 1) * 0.62)[:, None]
    piece.weights = piece.weights * (1 - much) + follow * much
    piece, left, right = cut(piece, line, turn)
    piece.sewn = piece.at.copy()
    t = piece.along[:, 0]
    # Which side of the slit each place was cut on, and how far round from it.
    round_ = np.concatenate([turn, turn[line[1:]]]) - ROUND
    held = np.where(t < 0.03, 1.0, np.where(t < 0.2, 0.35, 0.0))
    piece.at = drape(piece, body.at, body.quads, held, {"loose": 0.012, "bend": 0.35, "mass": 0.3}, 40)
    # The slit stands open a little, wider the lower, its front edge drawn forward across her and its back edge behind.
    down = np.clip((t - FROM) / (1 - FROM), 0, 1)
    before = round_ < 0
    before[left] = True
    before[right] = False
    pull = np.exp(-((round_ / 0.8) ** 2)) * down**0.7
    open_ = np.where(before, -0.5, 0.55) * pull
    x, z = piece.at[:, 0].copy(), piece.at[:, 2] - middle[2]
    piece.at[:, 0] = x * np.cos(open_) + z * np.sin(open_)
    piece.at[:, 2] = middle[2] + z * np.cos(open_) - x * np.sin(open_)
    # Wherever that has brought it, it still clears the leg inside.
    turn = np.arctan2(piece.at[:, 0], piece.at[:, 2] - middle[2])
    radius = np.hypot(piece.at[:, 0], piece.at[:, 2] - middle[2])
    clear = np.zeros(len(t))
    for level in np.unique(np.round(t, 4)):
        on = np.abs(t - level) < 1e-4
        slab = legs[np.abs(legs[:, 1] - max(0.11 * H, np.median(piece.at[on, 1]))) < 0.03 * H]
        clear[on] = outline(slab[:, [0, 2]], turn[on]) + 0.014
    out = np.where(t > 0.18, np.maximum(radius, clear), radius) / np.maximum(radius, 1e-6)
    piece.at[:, 0] *= out
    piece.at[:, 2] = middle[2] + (piece.at[:, 2] - middle[2]) * out
    # The band she wears it by stays level and close, as it was sewn; the cloth just under it comes from there.
    close = np.clip(1 - t / 0.07, 0, 1)[:, None]
    close = close * close * (3 - 2 * close)
    piece.at = piece.at * (1 - close) + piece.sewn * close
    pinned = np.where(t < 0.012, 1.0, 0.0)
    pinned[left] = pinned[right] = 1
    piece.at = smooth(piece.at, piece.quads, 2, keep=pinned, share=0.35)
    # The two edges hang in one clean line each.
    for edge_ in (left, right):
        for _ in range(12):
            piece.at[edge_[1:-1]] = (piece.at[edge_[:-2]] + piece.at[edge_[1:-1]] * 2 + piece.at[edge_[2:]]) / 4
    # The two edges of the slit, from its top to the hem.
    piece.slit = (left, right)
    return piece
