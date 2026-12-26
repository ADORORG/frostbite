"""What each of the family wears, cut out of the base's close-fitting layer by where along the arms, legs and body it reaches."""

import numpy as np

from cloth import Piece, drape, normals, rims, smooth
from human import joint

ARMS = ("clavicle", "shoulder01", "upperarm", "lowerarm", "wrist", "metacarpal", "finger")
LEGS = ("upperleg", "lowerleg", "foot", "toe")


def trunk_of(part):
    """Whether each place is on the body or legs, rather than on an arm."""
    return (part != 1) & (part != 2)


def on_line(points, stops):
    """How far along a line of joints each point is (0 at the first, 1 at the last), and how far from it."""
    lengths = np.linalg.norm(np.diff(stops, axis=0), axis=1)
    best, far = np.zeros(len(points)), np.full(len(points), 1e9)
    done = 0
    for a, b, length in zip(stops[:-1], stops[1:], lengths):
        t = ((points - a) @ (b - a)) / length**2
        held = np.clip(t, 0, 1)
        d = np.linalg.norm(points - (a + held[:, None] * (b - a)), axis=1)
        closer = d < far
        best[closer] = (done + held[closer] * length) / lengths.sum()
        far[closer] = d[closer]
        done += length
    return best, far


class Body:
    """A person's close-fitting layer, with every vertex told apart: body, left or right arm, left or right leg."""

    def __init__(self, base, verts):
        self.base, self.verts = base, verts
        ids = base.of("helper-tights")
        back = {int(v): k for k, v in enumerate(ids)}
        self.at = verts[ids]
        self.quads = np.array([[back[i] for i in base.faces[f]] for f in base.groups["helper-tights"]])
        self.weights = base.weights[ids]
        arm = np.zeros(len(ids))
        leg = np.zeros(len(ids))
        for k, name in enumerate(base.bones):
            if name.startswith(ARMS):
                arm += self.weights[:, k]
            if name.startswith(LEGS):
                leg += self.weights[:, k]
        self.j = lambda name: joint(base, verts, name)
        left = self.at[:, 0] > 0
        self.part = np.zeros(len(ids), int)
        self.along = np.zeros((len(ids), 1))
        for side, s in (("l", left), ("r", ~left)):
            line = [self.j(f"{side}-shoulder"), self.j(f"{side}-elbow"), self.j(f"{side}-hand")]
            t, _ = on_line(self.at, np.array(line))
            on = (arm > 0.5) & s & (np.abs(self.at[:, 0]) > abs(line[0][0]) * 0.92)
            self.part[on] = 1 if side == "l" else 2
            self.along[on, 0] = t[on]
            line = [self.j(f"{side}-upper-leg"), self.j(f"{side}-knee"), self.j(f"{side}-ankle")]
            t, _ = on_line(self.at, np.array(line))
            on = (leg > 0.5) & s & (self.at[:, 1] < line[0][1] - 0.02)
            self.part[on] = 3 if side == "l" else 4
            self.along[on, 0] = t[on]

    def cut(self, keep):
        """The piece whose vertices are kept, told by a mask."""
        quads = self.quads[keep[self.quads].all(1)]
        used = np.unique(quads)
        back = np.full(len(self.at), -1)
        back[used] = np.arange(len(used))
        return Piece(self.at[used], back[quads], self.weights[used], self.along[used], self.part[used])


def ease(piece, room, steps):
    """Loosens a piece from the body and lets go of its muscles."""
    at = smooth(piece.at, piece.quads, steps, share=0.5)
    out = normals(piece.at, piece.quads)
    if out[np.argmax(piece.at[:, 2])][2] < 0:
        out = -out
    reach = room(piece) if callable(room) else np.full(len(at), room)
    lost = ((piece.at - at) * out).sum(1)
    return at + out * (reach + np.maximum(lost, 0))[:, None]


def straighten(body, piece, hems):
    """Brings each open edge to the line it is cut on: `hems` gives, for an edge vertex, the place it belongs."""
    edge = np.array(sorted(rims(piece.quads)))
    piece.at[edge] = hems(piece, edge, piece.at[edge])
    keep = np.zeros(len(piece.at))
    keep[edge] = 1
    piece.at = smooth(piece.at, piece.quads, 2, keep=keep, share=0.4)


def dress(body, cut, room, stuff, held, hems, steps=6, times=1, frames=45, over=None):
    """Cut, loosened, its edges made true, made finer and let fall over the body (and whatever is worn under it)."""
    piece = body.cut(cut)
    piece.at = ease(piece, room, steps)
    straighten(body, piece, hems)
    piece.coarse = piece.quads
    for _ in range(times):
        finer = piece.finer()
        finer.coarse = piece.coarse
        piece = finer
    piece.sewn = piece.at.copy()
    edge = np.zeros(len(piece.at))
    edge[list(rims(piece.quads))] = 1
    under_at, under_quads = (body.at, body.quads) if over is None else over
    if frames > 0:
        piece.at = drape(piece, under_at, under_quads, held(piece, edge), stuff, frames)
        piece.at = smooth(piece.at, piece.quads, 1, share=0.3)
    return piece


def about(points, stops):
    """The way round a limb each point is (0 to 1, from straight behind): round whichever bone of it is nearest."""
    out, far = np.zeros(len(points)), np.full(len(points), 1e9)
    for a, b in zip(stops[:-1], stops[1:]):
        d = b - a
        long = np.linalg.norm(d)
        d = d / long
        front = np.array([0, 0, 1.0]) - d * d[2]
        front /= np.linalg.norm(front)
        side = np.cross(d, front)
        t = np.clip((points - a) @ d, 0, long)
        off = points - a - np.outer(t, d)
        near = np.linalg.norm(off, axis=1)
        closer = near < far
        out[closer] = (np.arctan2(off @ side, off @ front) / (2 * np.pi) + 0.5)[closer]
        far = np.minimum(far, near)
    return out


def about_body(points):
    """The same for the trunk or a skirt: round the middle of it at each height, evened out as it is wider than it is deep."""
    y = points[:, 1]
    bins = np.linspace(y.min() - 1e-6, y.max() + 1e-6, 13)
    k = np.clip(np.digitize(y, bins) - 1, 0, 11)
    rows = []
    for b in range(12):
        on = points[k == b] if (k == b).sum() > 8 else points
        rows.append([on[:, 0].min(), on[:, 0].max(), on[:, 2].min(), on[:, 2].max()])
    rows = np.array(rows)
    mids = (bins[:-1] + bins[1:]) / 2
    x0, x1, z0, z1 = (np.interp(y, mids, rows[:, c]) for c in range(4))
    x = (points[:, 0] - (x0 + x1) / 2) / ((x1 - x0) / 2)
    z = (points[:, 2] - (z0 + z1) / 2) / ((z1 - z0) / 2)
    return np.arctan2(x, z) / (2 * np.pi) + 0.5


def laid_out(body, piece, tile):
    """Where each quad's corners lie on a repeating cloth of `tile` metres: whole repeats round each part, so no seam shows."""
    corners = np.zeros((len(piece.quads), 4, 2))
    j = body.j
    lines = {0: (j("pelvis"), j("neck"))}
    for k, side in ((1, "l"), (2, "r")):
        lines[k] = (j(f"{side}-shoulder"), j(f"{side}-hand"))
    for k, side in ((3, "l"), (4, "r")):
        lines[k] = (j(f"{side}-upper-leg"), j(f"{side}-ankle"))
    own = np.array([np.bincount(piece.part[q], minlength=5).argmax() for q in piece.quads])
    for part, (a, b) in lines.items():
        on = own == part
        if not on.any():
            continue
        at = piece.at[piece.quads[on]]
        flat = at.reshape(-1, 3)
        side = "l" if part in (1, 3) else "r"
        bones = ("shoulder", "elbow", "hand") if part < 3 else ("upper-leg", "knee", "ankle")
        turn = (about_body(flat) if part == 0 else about(flat, [j(f"{side}-{n}") for n in bones])).reshape(-1, 4)
        turn = np.where(turn - turn[:, :1] > 0.5, turn - 1, turn)
        turn = np.where(turn - turn[:, :1] < -0.5, turn + 1, turn)
        d = (b - a) / np.linalg.norm(b - a)
        far = np.linalg.norm(flat - a - np.outer((flat - a) @ d, d), axis=1).mean()
        repeats = max(1, round(2 * np.pi * far / tile))
        corners[on, :, 0] = turn * repeats
        corners[on, :, 1] = ((flat - a) @ d).reshape(-1, 4) / tile
    return corners, own
