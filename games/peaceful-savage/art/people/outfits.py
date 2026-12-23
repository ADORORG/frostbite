"""The family's clothes: Daddy's henley and work trousers, Mama's halter and wrap skirt, Kai's pyjamas, Zora's hoodie and joggers, and a
maridium jacket for each, hanging open."""

import numpy as np

from cloth import Piece
from cuts import dress, trunk_of


def neckline(body, high):
    """How far above the neck of the garment a point is: the line runs round the root of the neck, lower in front than behind."""
    H = body.at[:, 1].max()
    neck = body.j("neck")
    return lambda at, dip: at[:, 1] - (neck[1] + high * H - dip * H * np.clip((at[:, 2] - neck[2]) / (0.05 * H) + 0.4, 0, 1.6))


def gathered(body, at, on, line, stop, spare):
    """Brings an edge round a limb to a cuff: square across it at `stop` of the way along, and close to the skin."""
    a, b, c = (body.j(name) for name in line)
    d = c - b
    far = np.linalg.norm(d)
    d /= far
    whole = np.linalg.norm(b - a) + far
    goal = whole * stop - (whole - far)
    ring = body.at - b
    along = ring @ d
    near = (np.abs(along - goal) < 0.09 * far) & (np.linalg.norm(ring - np.outer(along, d), axis=1) < 0.35 * far)
    skin = np.linalg.norm(ring[near] - np.outer(along[near], d), axis=1).mean()
    out = at[on] - b
    out -= np.outer(out @ d, d)
    out *= ((skin + spare) / np.maximum(np.linalg.norm(out, axis=1), 1e-6))[:, None]
    return b + d * goal + out


def under(body, *worn):
    """The body and what is worn on it already, as one thing for the next piece to lie on."""
    at, quads, count = [body.at], [body.quads], len(body.at)
    for piece in worn:
        at.append(piece.at)
        quads.append(piece.quads + count)
        count += len(piece.at)
    return np.concatenate(at), np.concatenate(quads)


def top(body, H, *, room, hem, sleeve, loose, high=0.004, dip=0.03, bend=0.5, slit=None, over=None, steps=6, frames=45, bust=None, cuff=0.006):
    neck = body.j("neck")
    above = neckline(body, high)
    if bust is not None:
        above = lambda at, dip: at[:, 1] - bust - 0.012 * H * np.cos(np.clip(np.abs(at[:, 0]) / (0.07 * H), 0, 2) * np.pi) * (at[:, 2] > neck[2])
    arm = (body.part == 1) | (body.part == 2)
    y = body.at[:, 1]
    trunk = ~arm & (y > hem - 0.02 * H) & (above(body.at, dip) < 0.012 * H)
    keep = trunk | (arm & (body.along[:, 0] < sleeve + 0.03))
    if sleeve <= 0:
        shoulder = abs(body.j("l-shoulder")[0])
        keep = ~arm & (y > hem - 0.02 * H) & (above(body.at, dip) < 0.012 * H) & (np.abs(body.at[:, 0]) < shoulder * 1.2)
    if slit is not None:
        front = body.at[:, 2] > neck[2] + 0.01
        keep &= ~(front & (np.abs(body.at[:, 0]) < slit(y)))
    ends = {1: ("l-shoulder", "l-elbow", "l-hand"), 2: ("r-shoulder", "r-elbow", "r-hand")}

    def hems(piece, edge, at):
        at = at.copy()
        for k, (a, b, c) in ends.items():
            on = (piece.part[edge] == k) & (piece.along[edge, 0] > sleeve - 0.12) & (sleeve > 0)
            if on.any():
                at[on] = gathered(body, at, on, (a, b, c), sleeve, cuff)
        body_edge = trunk_of(piece.part[edge])
        low = body_edge & (at[:, 1] < hem + 0.05 * H)
        at[low, 1] = hem
        up = above(at, dip)
        close = ~low & (piece.part[edge] == 0) & (np.abs(up) < 0.035 * H) & ((np.abs(at[:, 0]) < 0.09 * H) | (bust is not None))
        at[close, 1] -= up[close]
        if slit is not None:
            line = ~low & (at[:, 2] > neck[2] + 0.02) & (np.abs(at[:, 0]) < slit(at[:, 1]) + 0.06 * H) & (piece.part[edge] == 0)
            at[line, 0] = np.sign(at[line, 0]) * slit(at[line, 1])
        return at

    def held(piece, edge):
        near_neck = piece.at[:, 1] > neck[1] - 0.06 * H
        shoulders = (above(piece.at, dip) > -0.045 * H) & (piece.part == 0)
        wrists = (edge > 0) & (piece.part > 0) & (piece.part < 3)
        out = np.where((edge > 0) & near_neck, 1.0, 0.0)
        out = np.maximum(out, shoulders * 0.35)
        out = np.maximum(out, wrists * 1.0)
        if bust is not None:
            out = np.maximum(out, 0.45)
        if slit is not None:
            out = np.maximum(out, ((edge > 0) & (piece.at[:, 2] > neck[2])) * 0.25)
        return out

    return dress(body, keep, room, {"loose": loose, "bend": bend}, held, hems, steps=steps, over=over, frames=frames)


def bottom(body, H, *, room, waist, hem, loose, bend=0.8, cuff=0.008):
    y = body.at[:, 1]
    leg = body.part >= 3
    arm = (body.part == 1) | (body.part == 2)
    keep = ~arm & (((~leg) & (y < waist + 0.015 * H)) | (leg & (body.along[:, 0] < hem + 0.03) & (y > body.j("l-ankle")[1] - 0.012 * H)))
    ankle = body.j("l-ankle")[1]
    knee = body.j("l-upper-leg")[1]

    def hems(piece, edge, at):
        at = at.copy()
        high = at[:, 1] > waist - 0.06 * H
        at[high, 1] = waist
        for k, side in ((3, "l"), (4, "r")):
            on = ~high & (piece.part[edge] == k)
            if on.any():
                at[on] = gathered(body, at, on, (f"{side}-upper-leg", f"{side}-knee", f"{side}-ankle"), hem, cuff)
        return at

    def held(piece, edge):
        return np.where(edge > 0, np.where(piece.at[:, 1] > waist - 0.05 * H, 1.0, 0.7), 0.0)

    return dress(body, keep, room, {"loose": loose, "bend": bend}, held, hems)


def skirt(body, H, waist):
    """Mama's long skirt: the base's own skirt, given fullness and let fall into folds from the waist."""
    base, verts = body.base, body.verts
    ids = base.of("helper-skirt")
    back = {int(v): k for k, v in enumerate(ids)}
    at = verts[ids].copy()
    quads = np.array([[back[i] for i in base.faces[f]] for f in base.groups["helper-skirt"]])
    top_y, low_y = at[:, 1].max(), at[:, 1].min()
    t = (top_y - at[:, 1]) / (top_y - low_y)
    at[:, 1] = waist - t * (waist - 0.045 * H)
    middle = body.j("pelvis")
    turn = np.arctan2(at[:, 0], at[:, 2] - middle[2])
    full = 1.05 + 0.32 * t**1.3 + 0.1 * t * np.sin(turn * 11)
    at[:, 0] *= full
    at[:, 2] = middle[2] + (at[:, 2] - middle[2]) * full
    piece = Piece(at, quads, base.weights[ids], t[:, None], np.zeros(len(ids), int))
    coarse = quads
    piece = piece.finer()
    piece.sewn = piece.at.copy()
    from cloth import drape, smooth

    held = np.zeros(len(piece.at))
    held[piece.along[:, 0] < 0.03] = 1
    piece.at = drape(piece, body.at, body.quads, held, {"loose": 0.02, "bend": 0.25, "mass": 0.35}, 50)
    piece.at = smooth(piece.at, piece.quads, 1, share=0.3)
    piece.coarse = coarse
    return piece


def wardrobe(who, body, H):
    """Everything one of the family wears, by name."""
    hip = body.j("pelvis")[1]
    waist = hip + 0.055 * H
    flat = lambda r: lambda piece: np.full(len(piece.at), r)
    # A jacket hangs open: a hand's width at the hem, wider at the collar.
    gap = lambda y: H * (0.022 + 0.03 * np.clip((y - hip) / (0.28 * H), 0, 1))
    out = {}
    if who == "heerah":
        bust = body.j("neck")[1] - 0.088 * H
        out["bottom"] = skirt(body, H, waist)
        out["top"] = top(body, H, room=flat(0.005), hem=waist - 0.012 * H, sleeve=0, loose=0.0, bust=bust, steps=2, frames=0)
        out["jacket"] = top(
            body, H, room=flat(0.021), hem=waist - 0.03 * H, sleeve=0.93, loose=0.05, slit=gap, dip=0.018, bend=1.0, over=under(body, out["top"], out["bottom"]),
        )
        return out
    plan = {
        "ali": {"room": 0.009, "hem": hip - 0.03 * H, "loose": 0.045, "leg": 0.013, "low": 0.985, "dip": 0.024, "bend": 0.5, "cuff": 0.004, "ankle": 0.016},
        "kai": {"room": 0.014, "hem": hip - 0.05 * H, "loose": 0.09, "leg": 0.02, "low": 0.985, "dip": 0.03, "bend": 0.4, "cuff": 0.012, "ankle": 0.015},
        "zora": {"room": 0.016, "hem": hip - 0.01 * H, "loose": 0.08, "leg": 0.02, "low": 0.95, "dip": 0.018, "bend": 1.2, "cuff": 0.004, "ankle": 0.007},
    }[who]
    out["bottom"] = bottom(body, H, room=flat(plan["leg"]), waist=waist, hem=plan["low"], loose=plan["loose"], cuff=plan["ankle"])
    out["top"] = top(
        body, H, room=flat(plan["room"]), hem=plan["hem"], sleeve=0.93, loose=plan["loose"], dip=plan["dip"], bend=plan["bend"], cuff=plan["cuff"],
        over=under(body, out["bottom"]),
    )
    out["jacket"] = top(
        body, H, room=flat(plan["room"] + 0.015), hem=hip - 0.004 * H, sleeve=0.945, loose=0.06, high=0.008, dip=0.014, slit=gap, bend=1.0,
        cuff=plan["cuff"] + 0.006, over=under(body, out["bottom"], out["top"]),
    )
    return out
