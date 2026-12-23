"""Where hair grows on a head, and roots spread evenly over it."""

import numpy as np

# How low the hair comes, by the way round the head from the front (degrees): in units of half the space between the eyes, from the eyes.
LINE = {
    "adult": ([0, 25, 45, 58, 72, 84, 96, 112, 130, 180], [2.3, 2.35, 2.2, 1.5, 0.1, 0.0, 0.75, -0.6, -1.7, -2.2]),
    "child": ([0, 25, 45, 58, 72, 84, 96, 112, 130, 180], [2.25, 2.3, 2.1, 1.45, 0.25, 0.15, 0.8, -0.5, -1.45, -1.9]),
}


def growth(at, eyes, centre, kind):
    """How far inside the hair a place is (0 at the line, more within it), in the same units."""
    e = eyes[0][0]
    around = np.degrees(np.abs(np.arctan2(at[..., 0], at[..., 2] - centre[2])))
    rounds, lows = LINE[kind]
    low = np.interp(around, rounds, lows)
    return (at[..., 1] - eyes[0][1]) / e - low


def roots(at, faces, normals, inside, count, seed):
    """Places on the faces where hair grows, as many to every bit of skin."""
    random = np.random.default_rng(seed)
    tri = np.concatenate([faces[:, [0, 1, 2]], faces[:, [0, 2, 3]]])
    tri = tri[(inside[tri] > 0).all(1)]
    a, b, c = at[tri[:, 0]], at[tri[:, 1]], at[tri[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    pick = random.choice(len(tri), count, p=area / area.sum())
    u, v = random.random(count), random.random(count)
    over = u + v > 1
    u[over], v[over] = 1 - u[over], 1 - v[over]
    w = np.stack([1 - u - v, u, v], -1)
    place = (at[tri[pick]] * w[..., None]).sum(1)
    out = (normals[tri[pick]] * w[..., None]).sum(1)
    out /= np.linalg.norm(out, axis=1)[:, None]
    deep = (inside[tri[pick]] * w).sum(1)
    return place, out, deep
