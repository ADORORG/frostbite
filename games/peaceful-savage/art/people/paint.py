"""Skin, painted: a picture of the head laid out so the face gets most of it, and one of the hands (or, for bare arms, the body).

Everything is worked out from where a point is on the person (its place, the way it faces, the published masks for lips, lids, ears and
nails), so the four are painted by the same hand, each in their own tones.
"""

import ctypes
import os
import subprocess

import cv2
import numpy as np

from human import DATA

HERE = os.path.dirname(os.path.abspath(__file__))


def _library():
    so = "/tmp/people-raster.so"
    subprocess.run(["gcc", "-O3", "-march=native", "-shared", "-fPIC", f"{HERE}/raster.c", "-o", so, "-lm"], check=True)
    return ctypes.CDLL(so)


LIB = None


def spread(triangles_uv, values, size):
    """Corner values over a picture, bled a little past the edges so no seam shows."""
    global LIB
    LIB = LIB or _library()
    wide, high = size
    n, k = values.shape[0], values.shape[2]
    out = np.zeros((high, wide, k), np.float32)
    mask = np.zeros((high, wide), np.uint8)
    uv = np.ascontiguousarray(triangles_uv * [wide, high], np.float32)
    val = np.ascontiguousarray(values, np.float32)
    point = ctypes.c_void_p
    LIB.raster(n, uv.ctypes.data_as(point), val.ctypes.data_as(point), k, wide, high, out.ctypes.data_as(point), mask.ctypes.data_as(point))
    return out, mask


def bleed(picture, mask, steps=10):
    picture, mask = picture.copy(), mask.copy()
    for _ in range(steps):
        near = cv2.blur(mask.astype(np.float32), (3, 3))
        grown = cv2.blur(picture * mask[..., None].astype(np.float32), (3, 3)) / np.maximum(near, 1e-6)[..., None]
        edge = (mask == 0) & (near > 0)
        picture[edge] = grown[edge]
        mask[edge] = 1
    return picture


# The middle of the face in the base's own layout, and the box the head lies in.
FACE = np.array([0.872, 1 - 0.5165])
BOX = np.array([[0.638, 1 - 0.853], [0.996, 1 - 0.180]])


def head_uv(uv):
    """The head's part of the base's layout, opened out about the face so it gets three times the picture."""
    at = uv - FACE
    room = np.where(at > 0, BOX[1] - FACE, FACE - BOX[0])
    rho = at / room
    far = np.maximum(np.abs(rho).max(-1), 1e-9)
    k = 2.0
    grown = (1 + k) * far / (1 + k * far)
    flat = rho * (grown / far)[..., None]
    middle = (FACE - BOX[0]) / (BOX[1] - BOX[0])
    return np.where(flat > 0, middle + flat * (1 - middle), middle + flat * middle)


def noise(shape, cell, seed):
    random = np.random.default_rng(seed)
    small = random.random((max(2, shape[0] // cell + 2), max(2, shape[1] // cell + 2))).astype(np.float32)
    return cv2.resize(small, (shape[1], shape[0]), interpolation=cv2.INTER_CUBIC) - 0.5


def solid(points, scale, seed):
    """Noise that lives in space, so it crosses seams unseen."""
    random = np.random.default_rng(seed)
    grid = random.random((32, 32, 32)).astype(np.float32)
    p = points * scale
    i = np.floor(p).astype(int)
    f = p - i
    f = f * f * (3 - 2 * f)
    total = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                total = total + w * grid[(i[..., 0] + dx) % 32, (i[..., 1] + dy) % 32, (i[..., 2] + dz) % 32]
    return total - 0.5


_masks = {}


def mask_at(name, uv):
    """A published mask (lips, lids, ears, nails), read at places in the base's layout."""
    if name not in _masks:
        _masks[name] = cv2.imread(f"{DATA}/textures/mpfb_{name}.jpg", 0).astype(np.float32) / 255
    picture = _masks[name]
    size = picture.shape[0]
    x = (uv[..., 0] * size - 0.5).astype(np.float32)
    y = ((1 - uv[..., 1]) * size - 0.5).astype(np.float32)
    return cv2.remap(picture, x, y, cv2.INTER_LINEAR)


def near(points, centre, radius):
    d = np.linalg.norm((points - centre) / radius, axis=-1)
    return np.exp(-d * d)


def linear(colour):
    c = np.array([int(colour[i : i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_bytes(rgb):
    rgb = np.clip(rgb, 0, 1)
    s = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * rgb ** (1 / 2.4) - 0.055)
    return (s * 255 + 0.5).astype(np.uint8)
