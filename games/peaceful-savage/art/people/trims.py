"""What finishes clothes: bands sewn along an edge, collars, a hood, buttons, cords, and shoes."""

import numpy as np

from cloth import Piece, normals, smooth


def loops(quads):
    """The open edges of a piece, each as a line of vertices in order."""
    count = {}
    for q in quads:
        for k in range(4):
            a, b = int(q[k]), int(q[(k + 1) % 4])
            key = (min(a, b), max(a, b))
            count[key] = None if key in count else (a, b)
    onward = {}
    for edge in count.values():
        if edge is not None:
            onward[edge[1]] = edge[0]
    out = []
    while onward:
        start, at = next(iter(onward.items()))
        line = [start]
        del onward[start]
        while at in onward:
            line.append(at)
            at = onward.pop(at)
        out.append(line)
    return out


def evened(points, extra, count, closed):
    """The same line in even steps, with whatever goes along with it."""
    p = np.concatenate([points, points[:1]]) if closed else points
    x = np.concatenate([extra, extra[:1]]) if closed else extra
    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    to = np.linspace(0, far[-1], count + 1)[:-1] if closed else np.linspace(0, far[-1], count)
    pick = lambda v: np.stack([np.interp(to, far, v[:, k]) for k in range(v.shape[1])], -1)
    return pick(p), pick(x), to


def rolled(values, steps, closed):
    for _ in range(steps):
        if closed:
            values = (values + (np.roll(values, 1, 0) + np.roll(values, -1, 0)) / 2) / 2
        else:
            inner = (values[1:-1] + (values[2:] + values[:-2]) / 2) / 2
            values = np.concatenate([values[:1], inner, values[-1:]])
    return values


def sweep(centre, across, up, shape, weights, closed):
    """A shape (a loop of [across, up] steps, which may differ at each stop) drawn along a line."""
    n = len(centre)
    shape = np.broadcast_to(shape, (n,) + np.shape(shape)[-2:])
    m = shape.shape[1]
    at = centre[:, None] + across[:, None] * shape[..., :1] + up[:, None] * shape[..., 1:]
    quads = []
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(m):
            l = (k + 1) % m
            quads.append([i * m + k, j * m + k, j * m + l, i * m + l])
    if not closed:
        for i in (0, n - 1):
            ring = [i * m + k for k in range(m)]
            for k in range(1, m // 2):
                q = [ring[k - 1], ring[k], ring[m - 1 - k], ring[m - k]]
                quads.append(q if i == 0 else q[::-1])
    step = np.linalg.norm(np.roll(centre, -1, 0) - centre, axis=1)
    gone = np.concatenate([[0], np.cumsum(step)])
    made = Piece(at.reshape(-1, 3), np.array(quads), np.repeat(weights, m, 0), np.repeat(gone[:n, None], m, 0), np.zeros(n * m, int))
    made.round = gone[-1] if closed else None
    return made


def rounded(thick, high, low=0.0):
    """The cut across a sewn band: flat within, softly rounded without."""
    t, a, b = thick, low, high
    return np.array([[-0.2 * t, a], [0.7 * t, a - 0.0], [t, a + 0.25 * (b - a)], [t, a + 0.75 * (b - a)], [0.7 * t, b], [-0.2 * t, b]])


def band(at, weights, out, up, thick, high, low=0.0, count=56, closed=True, soften=2):
    """A band along an edge: `out` away from the body, `up` along the cloth."""
    points, extra, _ = evened(at, np.concatenate([weights, out, up], 1), count, closed)
    w = weights.shape[1]
    points = rolled(points, soften, closed)
    o = rolled(extra[:, w : w + 3], 3, closed)
    u = rolled(extra[:, w + 3 :], 3, closed)
    o /= np.linalg.norm(o, axis=1)[:, None]
    u -= o * (u * o).sum(1)[:, None]
    u /= np.linalg.norm(u, axis=1)[:, None]
    shape = np.stack([rounded(t, h, l) for t, h, l in np.broadcast(*np.broadcast_arrays(np.full(count, 1.0) * thick, np.full(count, 1.0) * high, np.full(count, 1.0) * low))])
    return sweep(points, o, u, shape, extra[:, :w], closed)


def edge_frame(piece, line):
    """For each vertex of an edge: away from the body, and up into the cloth."""
    at = piece.at
    out = normals(at, piece.quads)[line]
    along = at[np.roll(line, -1)] - at[np.roll(line, 1)]
    along /= np.maximum(np.linalg.norm(along, axis=1), 1e-9)[:, None]
    up = np.cross(out, along)
    inside = {}
    on = set(line)
    for q in piece.quads:
        for v in q:
            if int(v) in on:
                inside.setdefault(int(v), []).append(at[q].mean(0))
    toward = np.stack([np.mean(inside[v], 0) - at[v] for v in line])
    up *= np.sign((up * toward).sum(1))[:, None]
    return out, up


def tube(points, radius, weights, sides=6):
    points = np.asarray(points, float)
    along = np.gradient(points, axis=0)
    along /= np.linalg.norm(along, axis=1)[:, None]
    side = np.cross(along, [0.3, 1, 0.2])
    side /= np.linalg.norm(side, axis=1)[:, None]
    other = np.cross(along, side)
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    r = np.broadcast_to(radius, len(points))
    shape = np.stack([np.stack([np.cos(a), np.sin(a)], -1) * q for q in r])
    return sweep(points, side, other, shape, weights, False)


def ball(centre, radius, weight, flat=1.0, facing=None):
    rows = []
    n, m = 8, 5
    facing = np.array([0, 0, 1.0]) if facing is None else facing / np.linalg.norm(facing)
    side = np.cross([0, 1, 0], facing)
    side /= np.linalg.norm(side)
    up = np.cross(facing, side)
    for i in range(m + 1):
        t = i / m * np.pi
        for k in range(n):
            a = k / n * 2 * np.pi
            rows.append(centre + radius * (np.sin(t) * (np.cos(a) * side + np.sin(a) * up) + np.cos(t) * facing * flat))
    quads = [[i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n] for i in range(m) for k in range(n)]
    return Piece(np.array(rows), np.array(quads), np.repeat(weight[None], len(rows), 0), np.zeros((len(rows), 1)), np.zeros(len(rows), int))


def shoe(body, side, H, kind):
    """A shoe shaped on the foot itself: its upper, its sole and its laces, each a piece."""
    k = 3 if side == "l" else 4
    ankle = body.j(f"{side}-ankle")
    toe = body.j(f"{side}-toe-2-2")
    heel_y = {"boot": 0.026, "flat": 0.008, "sneaker": 0.024}[kind] * H / 1.6
    tall = {"boot": ankle[1] + 0.05 * H, "flat": ankle[1] - 0.012 * H, "sneaker": ankle[1] + 0.012 * H}[kind]
    foot = (np.sign(body.at[:, 0]) == np.sign(ankle[0])) & (body.at[:, 1] < tall + 0.012 * H)
    piece = body.cut(foot)
    ahead = (toe - ankle) * [1, 0, 1]
    ahead /= np.linalg.norm(ahead)
    piece.at = smooth(piece.at, piece.quads, 5)
    out = normals(piece.at, piece.quads)
    if out[np.argmax(piece.at[:, 1] * 0 + piece.at @ ahead)] @ ahead < 0:
        out = -out
    room = {"boot": 0.0075, "flat": 0.003, "sneaker": 0.0075}[kind] * H / 1.6
    t = (piece.at - ankle) @ ahead
    front = np.clip(t / (0.09 * H), 0, 1)
    piece.at = piece.at + out * room * (1.35 + 0.5 * front)[:, None]
    # The toe is boxed, never pointed or flat; the bottom is flat on the sole.
    if kind != "flat":
        piece.at[:, 1] += np.clip(front - 0.35, 0, 1) * 0.006 * H * (out[:, 1] > 0)
    edge = np.array(sorted({v for line in loops(piece.quads) for v in line}))
    piece.at[edge, 1] = tall
    if kind == "flat":
        mid = np.clip(1 - np.abs(t - 0.05 * H) / (0.07 * H), 0, 1)
        dropped = (out[:, 1] > 0.2) & (mid > 0)
        keep = ~dropped
        quads = piece.quads[keep[piece.quads].all(1)]
        used = np.unique(quads)
        back = np.full(len(piece.at), -1)
        back[used] = np.arange(len(used))
        piece = Piece(piece.at[used], back[quads], piece.weights[used], piece.along[used], piece.part[used])
    piece.at[:, 1] = np.maximum(piece.at[:, 1], heel_y)
    coarse = piece.quads
    piece = piece.finer()
    piece.coarse = coarse
    piece.at = smooth(piece.at, piece.quads, 2, share=0.4)
    piece.at[:, 1] = np.maximum(piece.at[:, 1], heel_y)
    # The sole: the outline of the shoe seen from above, a little wider, with a soft edge and a lift at the toe.
    low = piece.at[piece.at[:, 1] < heel_y + 0.03 * H]
    across = np.cross([0, 1, 0], ahead)
    flat = np.stack([(low - ankle) @ across, (low - ankle) @ ahead], -1)
    middle = np.array([(flat[:, 0].min() + flat[:, 0].max()) / 2, (flat[:, 1].min() + flat[:, 1].max()) / 2])
    turn = np.linspace(0, 2 * np.pi, 40, endpoint=False)
    ways = np.stack([np.cos(turn), np.sin(turn)], -1)
    support = ((flat - middle) @ ways.T).max(0)
    # From the widest reach each way to a true outline.
    reach = np.array([min(s / max(1e-6, w @ v) for s, v in zip(support, ways) if w @ v > 0.05) for w in ways])
    reach = rolled(reach[:, None], 2, True)[:, 0]
    lip = {"boot": 0.004, "flat": 0.001, "sneaker": 0.005}[kind] * H / 1.6
    rings = [(0.0, -0.006), (0.12, 0.0), (0.75, 0.001), (1.12, -0.002), (1.15, -0.012)]
    rows, weight = [], []
    foot_weight = piece.weights[piece.at[:, 1] < heel_y + 0.01].mean(0)
    toes = [q for q, name in enumerate(body.base.bones) if name.startswith("toe")]
    whole = foot_weight.sum()
    for high, grow in rings:
        r = reach + lip + grow
        flat_at = middle + ways * r[:, None]
        lift = np.clip((flat_at[:, 1] - 0.62 * flat[:, 1].max()) / (0.38 * flat[:, 1].max()), 0, 1) ** 2 * 0.007 * H
        rows.append(ankle * [1, 0, 1] + np.outer(flat_at[:, 0], across) + np.outer(flat_at[:, 1], ahead) + np.outer(high * heel_y + lift * (1 - high * 0.4), [0, 1, 0]))
        share = np.clip((flat_at[:, 1] - toe_line(body, side, ahead, ankle)) / (0.02 * H), 0, 1)
        w = np.zeros((40, piece.weights.shape[1]))
        w[:, body.base.bones.index("foot.L" if side == "l" else "foot.R")] = (1 - share) * whole
        w[:, toes[0] if side == "l" else toes[1]] = share * whole
        weight.append(w)
    at = np.concatenate(rows + [rows[0].mean(0)[None], rows[-1].mean(0)[None]])
    quads = [[r * 40 + q, r * 40 + (q + 1) % 40, (r + 1) * 40 + (q + 1) % 40, (r + 1) * 40 + q] for r in range(4) for q in range(40)]
    quads += [[200, (q + 2) % 40, (q + 1) % 40, q] for q in range(0, 40, 2)]
    quads += [[201, 160 + q, 160 + (q + 1) % 40, 160 + (q + 2) % 40] for q in range(0, 40, 2)]
    weights = np.concatenate(weight + [weight[0].mean(0)[None], weight[-1].mean(0)[None]])
    sole = Piece(at, np.array(quads), weights, np.zeros((len(at), 1)), np.zeros(len(at), int))
    return piece, sole, laces(piece, ankle, ahead, across, H, kind)


def toe_line(body, side, ahead, ankle):
    return (body.j(f"{side}-toe-2-1") - ankle) @ ahead


def laces(upper, ankle, ahead, across, H, kind):
    if kind == "flat":
        return []
    out = []
    top = normals(upper.at, upper.quads)
    if top[upper.at[:, 1].argmax()][1] < 0 and top[:, 1].mean() < 0:
        top = -top
    t = (upper.at - ankle) @ ahead
    x = (upper.at - ankle) @ across
    skin = top[:, 1] > 0.1

    def on_top(a, b):
        d = np.hypot(x - a, t - b) + (~skin) * 1.0
        near = np.argsort(d)[:4]
        w = 1 / (d[near] + 1e-4)
        w /= w.sum()
        return upper.at[near].T @ w + top[near].T @ w * 0.003, upper.weights[near].T @ w

    middle = np.median(x[skin & (t > 0.04 * H) & (t < 0.09 * H)])
    for r in range(5):
        b = (0.036 + r * 0.0125) * H
        for lean in (1, -1):
            line, weights = [], []
            for s in np.linspace(-1, 1, 7):
                p, w = on_top(middle + s * 0.0125 * H, b + lean * s * 0.0055 * H)
                line.append(p + np.array([0, 0.0018 * (1 - s * s), 0]))
                weights.append(w)
            out.append(tube(rolled(np.array(line), 1, False), 0.0016 * H / 1.6, np.array(weights), 5))
    return out
