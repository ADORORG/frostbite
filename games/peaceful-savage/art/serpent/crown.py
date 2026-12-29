"""The great snake's head: old, heavy and kind, bowed down with everything it holds. A broad skull with a brow that lifts in the middle, as a
brow does in grief, bags under the eyes, a long soft muzzle, and a mouth turned down at its corners. Shaped as clay is, by adding lumps and
easing them together, then cut with folds. It looks along +z; the neck comes in behind."""

import numpy as np
from skimage.measure import marching_cubes

from coil import lit, thinned
from folk import normals

STEP = 0.02
EYE = np.array([0.56, 0.34, 1.0])
EYE_ROUND = 0.25
# The way each eye looks out, and how the slit between its lids slopes: down, toward its outer end.
OUT = np.array([0.52, 0.1, 0.85]) / np.linalg.norm([0.52, 0.1, 0.85])


def ease(a, b, k):
    """Two shapes run together over `k` metres."""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def lump(p, at, size):
    q = (p - at) / size
    far = np.linalg.norm(q, axis=-1)
    return (far - 1) * min(size)


def limb(p, a, b, ra, rb=None):
    a, b = np.array(a, float), np.array(b, float)
    rb = ra if rb is None else rb
    t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * (b - a), axis=-1) - (ra + (rb - ra) * t)


def chain(p, points, r):
    return np.minimum.reduce([limb(p, a, b, r) for a, b in zip(points[:-1], points[1:])])


# The line of the mouth, from the middle of the front round to the corner, which hangs.
MOUTH = [(0, -0.1, 2.5), (0.22, -0.1, 2.45), (0.42, -0.11, 2.29), (0.57, -0.12, 2.0), (0.68, -0.13, 1.66), (0.79, -0.16, 1.3), (0.9, -0.23, 0.98), (0.97, -0.36, 0.74), (0.97, -0.47, 0.64)]


def slit(p):
    """The opening between the lids of an eye: an almond, its upper edge heavy and its outer end low."""
    side = np.cross([0, 1, 0], OUT)
    side /= np.linalg.norm(side)
    up = np.cross(OUT, side)
    c, s = np.cos(0.3), np.sin(0.3)
    q = p - EYE - OUT * 0.2
    a, b, d = q @ side, q @ up, q @ OUT
    a, b = a * c - b * s, a * s + b * c
    return (np.sqrt((a / 0.245) ** 2 + ((b + 0.03 + 0.8 * a**2) / 0.14) ** 2 + (d / 0.34) ** 2) - 1) * 0.14


def head(p):
    """How far outside the head each place is (mirrored: worked out for one side)."""
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    d = limb(q, (0, 0.0, -0.9), (0, 0.03, 0.4), 0.66, 0.7)
    d = ease(d, lump(q, (0, 0.12, 0.52), (0.98, 0.56, 0.9)), 0.3)
    d = ease(d, lump(q, (0.6, -0.1, 0.46), (0.46, 0.44, 0.66)), 0.3)
    # A broad soft muzzle, flat on top, and the heavy end of the nose.
    d = ease(d, lump(q, (0, 0.02, 1.5), (0.78, 0.38, 1.02)), 0.3)
    d = ease(d, lump(q, (0.2, 0.08, 2.2), (0.36, 0.24, 0.32)), 0.18)
    d = ease(d, lump(q, (0, -0.3, 1.36), (0.76, 0.26, 1.06)), 0.16)
    d = ease(d, lump(q, (0, -0.42, 0.6), (0.78, 0.36, 0.8)), 0.24)
    # The eye under its lids, and over it the brow: high at its inner end, low at its outer, as a brow is in grief.
    d = ease(d, np.linalg.norm(q - EYE, axis=-1) - EYE_ROUND - 0.045, 0.1)
    d = ease(d, limb(q, (0.2, 0.63, 1.22), (0.86, 0.46, 0.78), 0.125, 0.12), 0.2)
    d = ease(d, limb(q, (0.26, 0.6, 1.02), (0.9, 0.38, 0.6), 0.13, 0.11), 0.2)
    d = ease(d, limb(q, (0.2, 0.6, 1.24), (0.2, 0.36, 1.62), 0.11, 0.08), 0.22)
    # The bags under it, one below another.
    d = ease(d, limb(q, (0.34, 0.2, 1.36), (0.9, 0.08, 0.86), 0.075), 0.08)
    d = ease(d, limb(q, (0.44, 0.08, 1.4), (0.98, -0.06, 0.86), 0.06), 0.07)
    # Lips, above and below the line of the mouth, and the fold it hangs from at its corner.
    d = ease(d, chain(q, [(x * 0.97, y + 0.085, z - 0.03) for x, y, z in MOUTH[:-2]], 0.08), 0.1)
    d = ease(d, chain(q, [(x * 0.95, y - 0.09, z - 0.05) for x, y, z in MOUTH[:-1]], 0.075), 0.1)
    d = ease(d, limb(q, (1.0, -0.12, 0.72), (0.98, -0.42, 0.5), 0.075), 0.14)
    d = ease(d, lump(q, (0.22, 0.27, 2.3), (0.13, 0.09, 0.15)), 0.09)
    d = -ease(-d, lump(q, (0.26, 0.29, 2.42), (0.05, 0.03, 0.09)), 0.03)
    # What is cut away: the eye's own place, the opening of the lids, and the line of the mouth.
    d = -ease(-d, np.linalg.norm(q - EYE, axis=-1) - (EYE_ROUND + 0.004), 0.012)
    d = -ease(-d, slit(q), 0.02)
    d = -ease(-d, chain(q, MOUTH, 0.03), 0.028)
    # Folds: over the brow, across the muzzle, and rolls of skin at the neck.
    x, y, z = q[..., 0], q[..., 1], q[..., 2]
    near = np.exp(-(((x - 0.45) / 0.45) ** 2) - ((y - 0.68) / 0.3) ** 2 - ((z - 0.72) / 0.4) ** 2)
    d += 0.013 * near * np.sin((z - 0.4 * x) * 44)
    d += 0.01 * np.exp(-(((z - 1.72) / 0.26) ** 2)) * (y > 0.12) * np.sin(z * 52 + 3 * x)
    d += 0.02 * np.clip((0.25 - z) / 0.3, 0, 1) * np.sin(z * 24 + 1.2 * np.sin(np.arctan2(y, x) * 3))
    return d


def crown(count):
    """The head, in so many triangles, more of them round the eyes and the mouth."""
    low, high = np.array([-1.35, -1.05, -0.85]), np.array([1.35, 1.2, 2.75])
    axes = [np.arange(a, b, STEP) for a, b in zip(low, high)]
    grid = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
    field = np.concatenate([head(part) for part in np.array_split(grid, 12)])
    at, faces, _, _ = marching_cubes(field, 0, spacing=(STEP,) * 3)
    at = at + low
    # Open behind, where the neck comes in.
    faces = faces[(at[faces][:, :, 2] > -0.8).all(1)]
    faces = faces[:, ::-1]
    flat = np.cross(at[faces[:, 1]] - at[faces[:, 0]], at[faces[:, 2]] - at[faces[:, 0]])
    middle = at[faces].mean(1) - [0, 0, 0.6]
    if (flat * middle).sum() < 0:
        faces = faces[:, ::-1]
    quads = np.concatenate([faces, faces[:, 2:]], 1)
    mirrored = np.abs(at) * [1, 0, 0] + at * [0, 1, 1]
    eye = np.exp(-((np.linalg.norm(mirrored - EYE - OUT * 0.15, axis=1) / 0.3) ** 4))
    line = np.min([np.linalg.norm(mirrored - np.array(m), axis=1) for m in MOUTH], axis=0)
    keep = np.clip(np.maximum(eye, 0.9 * np.exp(-((line / 0.12) ** 2))), 0, 1)
    out = normals(at, quads)
    small, three = thinned(at, quads, keep, count)
    from scipy.spatial import cKDTree

    to = out[cKDTree(at).query(small, 3)[1]].mean(1)
    to /= np.maximum(np.linalg.norm(to, axis=1), 1e-9)[:, None]
    # The line of the mouth and the nostrils are marked, to be dark.
    beside = np.abs(small) * [1, 0, 0] + small * [0, 1, 1]
    far = np.minimum(chain(beside, MOUTH, 0), np.linalg.norm(beside - [0.26, 0.29, 2.42], axis=1) * 0.7)
    return lit(small, to, three, np.stack([np.exp(-((far / 0.05) ** 2)), np.zeros(len(small))], 1), least=-1)
