"""What is sewn onto each outfit: ribs, collars, buttons, Zora's hood, Mama's gold, and the edges of the jackets."""

import numpy as np

from cloth import Piece, normals, smooth
from cuts import trunk_of
from paint import linear
from trims import ball, band, edge_frame, evened, loops, rolled, sweep, tube

IVORY, GOLD, DARK = "#efe3cb", "#d9a23c", "#33332f"


class Sewing:
    """Gathers sewn things by what they are made of, each with its colour at every vertex."""

    def __init__(self):
        self.made = {}

    def put(self, stuff, piece, colour, out=None):
        # Every surface faces outward, whatever way its line ran.
        c = piece.at.mean(0) if out is None else None
        n = normals(piece.at, piece.quads)
        if out is None:
            middle = np.zeros(len(piece.at))
            a = piece.at[piece.quads]
            volume = np.einsum("ij,ij->i", a[:, 0] - c, np.cross(a[:, 1] - c, a[:, 2] - c)).sum()
            volume += np.einsum("ij,ij->i", a[:, 0] - c, np.cross(a[:, 2] - c, a[:, 3] - c)).sum()
            if volume < 0:
                piece.quads = piece.quads[:, ::-1]
        elif (n * out).sum() < 0:
            piece.quads = piece.quads[:, ::-1]
        tone = np.broadcast_to(linear(colour), (len(piece.at), 3))
        self.made.setdefault(stuff, []).append((piece, tone))


def runs(line, on):
    """The unbroken stretches of a closed line where `on` holds, in order; the whole line if it holds all round."""
    if on.all():
        return [(np.arange(len(line)), True)]
    start = int(np.argmin(on))
    order = np.roll(np.arange(len(line)), -start)
    out, now = [], []
    for k in order:
        if on[k]:
            now.append(k)
        elif now:
            out.append((np.array(now), False))
            now = []
    if now:
        out.append((np.array(now), False))
    return [run for run in out if len(run[0]) > 3]


def level(at):
    """Away from the middle of a level edge (a hem, a neck), and straight up."""
    middle = (at.min(0) + at.max(0)) / 2
    half = np.maximum((at.max(0) - at.min(0)) / 2, 1e-3)
    out = (at - middle) / half**2 * [1, 0, 1]
    return out / np.linalg.norm(out, axis=1)[:, None], np.tile([0.0, 1, 0], (len(at), 1))


def squarely(at, into):
    """Away from the bone a cuff goes round, and along it into the cloth."""
    middle = at.mean(0)
    d = np.linalg.svd(at - middle)[2][2]
    d = d * np.sign(d @ (into - middle))
    out = at - middle
    out = out - np.outer(out @ d, d)
    return out / np.linalg.norm(out, axis=1)[:, None], np.tile(d, (len(at), 1))


def edges(piece, H):
    """The open edges of a top or trousers, told apart: neck, hem, cuffs, front (of a jacket), waist and ankles."""
    out = []
    flat = piece.sewn
    trunk = flat[trunk_of(piece.part)]
    low = trunk[:, 1].min()
    top = trunk[:, 1].max()
    for line in loops(piece.quads):
        line = np.array(line)
        at, part = flat[line], np.bincount(piece.part[line], minlength=5).argmax()
        now = piece.at[line]
        if part in (1, 2) or (part in (3, 4) and at[:, 1].max() < low + 0.1 * H):
            same = piece.part == part
            into = piece.at[same].mean(0)
            out.append(("cuff" if part < 3 else "ankle", line, *squarely(now, into), True))
            continue
        hem = at[:, 1] < low + 0.012 * H
        if hem.all():
            out.append(("hem", line, *level(now), True))
        elif not hem.any() and at[:, 1].min() > low + 0.2 * H and np.abs(at[:, 0]).max() < 0.12 * H:
            out.append(("neck", line, *level(now), True))
        elif not hem.any():
            out.append(("waist", line, *level(now), True))
        else:
            back = at[:, 2] < flat[:, 2].mean() + 0.02 * H
            collar = (at[:, 1] > top - 0.075 * H) & (back | (at[:, 1] > top - 0.05 * H))
            for kind, on in (("hem", hem), ("neck", collar), ("front", ~hem & ~collar)):
                for run, closed in runs(line, on):
                    outward, up = edge_frame(piece, line) if kind == "front" else level(now)
                    if kind != "front":
                        outward, up = level(now[run])
                        if kind == "hem":
                            outward, up = level(now[hem])
                            whole = np.nonzero(hem)[0]
                            place = np.searchsorted(whole, run)
                            outward, up = outward[place], up[place]
                    else:
                        outward, up = outward[run], up[run]
                    out.append((kind, line[run], outward, up, closed))
    return out


def ribs(sewing, stuff, piece, H, colour, sizes, thick=0.0032):
    for kind, line, outward, up, closed in edges(piece, H):
        if kind not in sizes:
            continue
        high, low, count = sizes[kind]
        made = band(piece.at[line], piece.weights[line], outward, up, thick, high, low, count, closed)
        sewing.put(stuff, made, colour, np.repeat(rolled(evened(piece.at[line], outward, count, closed)[1], 2, closed), 6, 0))


def front(piece, y, H, lift=0.002):
    """A place down the middle of the chest, on the cloth."""
    n = normals(piece.at, piece.quads)
    if n[piece.at[:, 2].argmax()][2] < 0:
        n = -n
    ahead = (n[:, 2] > 0.2) & trunk_of(piece.part)
    d = np.hypot(piece.at[:, 0], piece.at[:, 1] - y) + ~ahead * 9
    pick = np.argsort(d)[:4]
    w = 1 / (d[pick] + 1e-4)
    w /= w.sum()
    out = n[pick].T @ w
    return piece.at[pick].T @ w + out * lift, piece.weights[pick].T @ w, out


def buttons(sewing, piece, H, ys, colour, strip, size=0.0055):
    spots = [front(piece, y, H, 0.0016) for y in np.linspace(ys[0] + 0.008 * H, ys[-1] - 0.008 * H, 24)]
    points = rolled(np.array([s[0] for s in spots]), 3, False)
    outs = rolled(np.array([s[2] for s in spots]), 3, False)
    across = np.tile([1.0, 0, 0], (24, 1))
    shape = np.array([[-0.011, -0.001], [-0.011, 0.0014], [-0.0095, 0.002], [0.0095, 0.002], [0.011, 0.0014], [0.011, -0.001]]) * H / 1.7
    sewing.put("cloth", sweep(points, across, outs, shape, np.array([s[1] for s in spots]), False), strip)
    for y in ys:
        at, w, out = front(piece, y, H, 0.0052 * H / 1.7)
        sewing.put("shine", ball(at, size * H / 1.7, w, 0.35, out), colour)


def collar(sewing, piece, H, colour, edge_colour):
    """A soft turned-down collar, open at the throat, with a line of piping."""
    for kind, line, outward, up, _ in edges(piece, H):
        if kind != "neck":
            continue
        at = piece.at[line]
        start = int(np.argmax(at[:, 2]))
        order = np.roll(np.arange(len(line)), -start)
        points, extra, _ = evened(at[order], np.concatenate([piece.weights[line], outward], 1)[order], 52, True)
        points, extra = rolled(points, 3, True)[2:-1], extra[2:-1]
        w = piece.weights.shape[1]
        out = extra[:, w:] * [1, 0.15, 1]
        out /= np.linalg.norm(out, axis=1)[:, None]
        t = np.abs(np.linspace(-1, 1, len(points)))
        leaf = np.array([[-0.002, -0.004], [-0.001, 0.016], [0.004, 0.0215], [0.011, 0.018], [0.021, 0.002], [0.029, -0.018], [0.0265, -0.0195], [0.0175, -0.002], [0.008, 0.0125], [0.003, 0.0145], [0.0015, -0.004]])
        shape = np.stack([leaf * (H / 1.45) * [1, 1] * (1 + 0.38 * np.clip((q - 0.72) / 0.28, 0, 1)) for q in t])
        rise = np.tile([0.0, 1, 0], (len(points), 1))
        made = sweep(points, out, rise, shape, extra[:, :w], False)
        sewing.put("cloth", made, colour)
        tip = made.at.reshape(len(points), 11, 3)[:, 5]
        sewing.put("cloth", tube(rolled(tip, 1, False), 0.0016, extra[:, :w], 5), edge_colour)


def hood(sewing, piece, H, colour, inner):
    """Zora's hood, down: a deep soft fold behind her neck, thinning to nothing at the throat."""
    for kind, line, outward, up, _ in edges(piece, H):
        if kind != "neck":
            continue
        at = piece.at[line]
        start = int(np.argmax(at[:, 2]))
        order = np.roll(np.arange(len(line)), -start)
        points, extra, _ = evened(at[order], np.concatenate([piece.weights[line], outward], 1)[order], 60, True)
        points, extra = rolled(points, 4, True)[2:-1], extra[2:-1]
        w = piece.weights.shape[1]
        out = extra[:, w:] * [1, 0, 1]
        out /= np.linalg.norm(out, axis=1)[:, None]
        rise = np.tile([0.0, 1, 0], (len(points), 1))
        t = np.linspace(-1, 1, len(points))
        deep = np.maximum(np.cos(t * np.pi / 2), 0) ** 0.75
        ends = np.clip((1 - np.abs(t)) / 0.12, 0.12, 1) ** 0.5
        turn = np.linspace(0, 2 * np.pi, 14, endpoint=False)
        for stuff, tone, wide, high, off, lift, crease in (("cloth", colour, 0.03, 0.046, 0.022, -0.012, 0.05), ("cloth", inner, 0.021, 0.018, 0.016, 0.022, 0.1)):
            shape = []
            for q, d, end in zip(t, deep, ends):
                fold = 1 + 0.6 * crease * np.sin(q * 23 + turn * 2) * d
                x = np.cos(turn) * (0.008 + wide * d) * fold + 0.004 + off * d
                y = np.sin(turn) * (0.009 + high * d) * fold * np.where(np.sin(turn) < 0, 1.15, 0.75) + lift * d
                shape.append(np.stack([x * end, y * end], -1) * H / 1.24)
            sewing.put(stuff, sweep(points, out, rise, np.array(shape), extra[:, :w], False), tone)
        for s in (1, -1):
            neck = np.array([s * 0.022 * H, points[0][1] - 0.004, 0])
            cord, weights = [], []
            for k in range(9):
                y = neck[1] - 0.012 * H * k
                at_, w_, out_ = front_beside(piece, s * (0.024 + 0.0012 * k) * H, y)
                cord.append(at_ + out_ * 0.004)
                weights.append(w_)
            cord = rolled(np.array(cord), 3, False)
            sewing.put("cloth", tube(cord, 0.0024, np.array(weights), 6), "#f4f0fa")
            sewing.put("metal", tube(np.array([cord[-1], cord[-1] - [0, 0.005, 0], cord[-1] - [0, 0.012, 0]]), 0.0031, np.array([weights[-1]] * 3), 8), GOLD)


def front_beside(piece, x, y):
    n = normals(piece.at, piece.quads)
    if n[piece.at[:, 2].argmax()][2] < 0:
        n = -n
    ahead = (n[:, 2] > 0.1) & trunk_of(piece.part)
    d = np.hypot(piece.at[:, 0] - x, piece.at[:, 1] - y) + ~ahead * 9
    pick = np.argsort(d)[:4]
    w = 1 / (d[pick] + 1e-4)
    w /= w.sum()
    return piece.at[pick].T @ w, piece.weights[pick].T @ w, n[pick].T @ w


def pocket(sewing, piece, H, hem, colour):
    """The pouch on the front of the hoodie: a patch of the same cloth standing a little proud of it."""
    n = normals(piece.at, piece.quads)
    if n[piece.at[:, 2].argmax()][2] < 0:
        n = -n
    flat = piece.sewn
    high = flat[:, 1] - hem
    wide = 0.085 * H - np.clip((high - 0.07 * H) / (0.05 * H), 0, 1) * 0.04 * H
    on = (np.abs(flat[:, 0]) < wide) & (high > 0.03 * H) & (high < 0.125 * H) & (n[:, 2] > 0) & trunk_of(piece.part)
    quads = piece.quads[on[piece.quads].all(1)]
    used = np.unique(quads)
    back = np.full(len(piece.at), -1)
    back[used] = np.arange(len(used))
    patch = Piece(piece.at[used] + n[used] * 0.0055, back[quads], piece.weights[used], piece.along[used], piece.part[used])
    for line in loops(patch.quads):
        patch.at[line] -= n[used][line] * 0.0045
    patch.at = smooth(patch.at, patch.quads, 1, share=0.3)
    sewing.put("cloth", patch, colour, n[used])


def laid_on(tree, point, toward, lift):
    """The nearest place on a person along a way in, and out again by a little."""
    from mathutils import Vector

    hit = tree.ray_cast(Vector(point), Vector(toward))
    return None if hit[0] is None else (np.array(hit[0]) + np.array(hit[1]) * lift * np.sign(-np.dot(hit[1], toward)), hit[2])


def neckpiece(sewing, tree, faces, weights, body, H):
    """Mama's broad collar of gold and teal, lying on her shoulders: rings of it, each a row of beads."""
    neck = body.j("neck")
    centre = np.array([0, neck[1] - 0.045 * H, neck[2] + 0.004 * H])
    turn = np.linspace(0, 2 * np.pi, 72, endpoint=False)
    # Out from the foot of her neck over the shoulders and the chest, each way round, as a tape would lie.
    tapes = []
    for a in turn:
        way = np.array([np.sin(a), 0, np.cos(a)])
        tape = []
        for high in np.linspace(1.25, -0.35, 60):
            to = way * np.cos(high) + np.array([0, np.sin(high), 0])
            found = laid_on(tree, centre + to * 0.7, -to, 0.0)
            if found and found[0][1] < neck[1] + 0.034 * H:
                tape.append((found[0], weights[faces[found[1]]].mean(0)))
        tapes.append(tape)
    rings = [(0.004, GOLD, 0.0042), (0.0125, "#0f8f86", 0.0036), (0.0205, GOLD, 0.0034), (0.0285, "#7b3fb8", 0.0036), (0.0365, "#0f8f86", 0.0036), (0.0455, GOLD, 0.0048)]
    for far, colour, thick in rings:
        points, own = [], []
        for a, tape in zip(turn, tapes):
            line = np.array([t[0] for t in tape])
            gone = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
            want = far * H * (1 + 0.55 * max(0, np.cos(a)) ** 2)
            points.append(np.array([np.interp(want, gone, line[:, q]) for q in range(3)]))
            own.append(tape[int(np.argmin(np.abs(gone - want)))][1])
        points = rolled(np.array(points), 9, True)
        own = rolled(np.array(own), 9, True)
        along = np.roll(points, -1, 0) - np.roll(points, 1, 0)
        along /= np.linalg.norm(along, axis=1)[:, None]
        out = points - centre
        out /= np.linalg.norm(out, axis=1)[:, None]
        points = points + out * thick * 0.8
        up = np.cross(out, along)
        up *= np.sign(up[:, 1])[:, None]
        a = np.linspace(0, 2 * np.pi, 8, endpoint=False)
        shape = np.stack([np.stack([np.cos(a) * 1.15, np.sin(a)], -1) * thick * H / 1.74 * (1.0 if k % 2 else 0.78) for k in range(72)])
        sewing.put("metal" if colour == GOLD else "shine", sweep(points, out, up, shape, own, True), colour)


def girdle(sewing, gown, H, tree):
    """The gold band her skirt hangs from, leaning in with her hips as they narrow above it."""
    top = gown.sewn[:, 1].max()
    for line in loops(gown.quads):
        line = np.array(line)
        if gown.sewn[line, 1].min() < top - 0.02 * H:
            continue
        out, up = level(gown.at[line])
        rise = 0.012
        skin = [[laid_on(tree, at + way * 0.12 + [0, y, 0], -way, 0.0)[0] for at, way in zip(gown.at[line], out)] for y in (0, rise)]
        lean = np.array(skin[1]) - np.array(skin[0])
        up = up * rise + out * np.clip((lean * out).sum(1), -0.012, 0)[:, None]
        up /= np.linalg.norm(up, axis=1)[:, None]
        out = out - up * (out * up).sum(1)[:, None]
        out /= np.linalg.norm(out, axis=1)[:, None]
        made = band(gown.at[line] + out * 0.001, gown.weights[line], out, up, 0.0065, 0.009, -0.011, 72, True)
        sewing.put("metal", made, GOLD, np.repeat(evened(gown.at[line], out, 72, True)[1], 6, 0))


def waistbeads(sewing, tree, faces, weights, body, H, low):
    """Two strands of beads about her waist, a little lower in front, as her mothers wore them."""
    middle = np.array([0, 0, body.j("spine-3")[2]])
    turn = np.linspace(0, 2 * np.pi, 96, endpoint=False)
    for high, dip, colour, thick in ((0.027, 0.004, GOLD, 0.0024), (0.0205, 0.006, "#0f8f86", 0.0028), (0.0185, 0.0085, "#7b3fb8", 0.0024)):
        points, own = [], []
        for a in turn:
            way = np.array([np.sin(a), 0, np.cos(a)])
            at = middle + np.array([0, low + H * (high - dip * np.cos(a)), 0])
            found = laid_on(tree, at + way * 0.17, -way, thick * 0.7)
            points.append(found[0])
            own.append(weights[faces[found[1]]].mean(0))
        points = rolled(np.array(points), 5, True)
        own = rolled(np.array(own), 7, True)
        along = np.roll(points, -1, 0) - np.roll(points, 1, 0)
        along /= np.linalg.norm(along, axis=1)[:, None]
        out = points - middle
        out[:, 1] = 0
        out /= np.linalg.norm(out, axis=1)[:, None]
        up = np.cross(out, along)
        up *= np.sign(up[:, 1])[:, None]
        c = np.linspace(0, 2 * np.pi, 6, endpoint=False)
        shape = np.stack([np.stack([np.cos(c), np.sin(c)], -1) * thick * (1.0 if k % 2 else 0.55) for k in range(96)])
        sewing.put("metal" if colour == GOLD else "shine", sweep(points, out, up, shape, own, True), colour)


def bangles(sewing, body, H, weights):
    """Gold at each wrist."""
    for side in ("l", "r"):
        a, b = body.j(f"{side}-elbow"), body.j(f"{side}-hand")
        d = (b - a) / np.linalg.norm(b - a)
        near = body.at - b
        ring = near - np.outer(near @ d, d)
        skin = np.linalg.norm(ring[np.abs(near @ d + 0.025 * H) < 0.01 * H], axis=1)
        r = np.median(skin[skin < 0.05 * H]) * 1.03
        side_ = np.cross(d, [0, 0, 1.0])
        side_ /= np.linalg.norm(side_)
        other = np.cross(d, side_)
        turn = np.linspace(0, 2 * np.pi, 36, endpoint=False)
        out = np.outer(np.cos(turn), side_) + np.outer(np.sin(turn), other)
        w = weights[np.argsort(np.linalg.norm(body.at - (b - d * 0.02 * H), axis=1))[:6]].mean(0)
        for back, thick in ((0.013, 0.0022), (0.02, 0.0030), (0.028, 0.0022)):
            c = np.linspace(0, 2 * np.pi, 7, endpoint=False)
            shape = np.stack([np.cos(c), np.sin(c)], -1) * thick
            sewing.put("metal", sweep(b - d * back * H + out * (r + 0.004 * back / 0.013 * 0.4), out, np.tile(-d, (36, 1)), shape, np.tile(w, (36, 1)), True), GOLD)


def headband(sewing, tree, eyes, centre, weight, H, growth):
    """Mama's headband, just inside her hairline, gold at both edges."""
    points = []
    for a in np.linspace(0, 2 * np.pi, 64, endpoint=False):
        low, high = -1.1, 1.5
        for _ in range(18):
            mid = (low + high) / 2
            way = np.array([np.sin(a) * np.cos(mid), np.sin(mid), np.cos(a) * np.cos(mid)])
            hit = laid_on(tree, centre + way * 0.4, -way, 0.0)
            if growth(hit[0][None])[0] < 0.5 + 1.1 * (1 - np.cos(a)) / 2:
                low = mid
            else:
                high = mid
        points.append(hit[0])
    points = rolled(np.array(points), 26, True) * 1.0
    middle = points.mean(0)
    points = middle + (points - middle) * 1.035
    out = points - centre
    out /= np.linalg.norm(out, axis=1)[:, None]
    along = np.roll(points, -1, 0) - np.roll(points, 1, 0)
    along /= np.linalg.norm(along, axis=1)[:, None]
    up = np.cross(along, out)
    up *= np.sign(up[:, 1] + 1e-9)[:, None]
    w = np.tile(weight, (64, 1))
    wide = 0.0115
    sewing.put("cloth", sweep(points + out * 0.004, out, up, np.array([[-0.004, -wide], [0.004, -wide], [0.006, 0], [0.004, wide], [-0.004, wide]]), w, True), "#0f8f86")
    c = np.linspace(0, 2 * np.pi, 7, endpoint=False)
    cord = np.stack([np.cos(c), np.sin(c)], -1) * 0.0026
    for s in (1, -1):
        sewing.put("metal", sweep(points + out * 0.0085 + up * wide * s, out, up, cord, w, True), GOLD)
    gem = points[0] + out[0] * 0.0115
    sewing.put("metal", ball(gem, 0.0105, weight, 0.45, out[0]), GOLD)
    sewing.put("shine", ball(gem + out[0] * 0.003, 0.0072, weight, 0.6, out[0]), "#8b46d6")
    return points[0]
