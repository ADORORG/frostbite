"""Puts a person into the few small numbers the game reads: whole numbers, base64, one JSON file each."""

import base64

import cv2
import numpy as np

from cloth import normals


def text(array):
    return base64.b64encode(np.ascontiguousarray(array).tobytes()).decode()


def picture(rgb, quality):
    ok, data = cv2.imencode(".webp", rgb[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, quality])
    assert ok
    return "data:image/webp;base64," + base64.b64encode(data.tobytes()).decode()


def triangles(quads):
    quads = np.asarray(quads)
    three = np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]], 1).reshape(-1, 3)
    same = (three[:, 0] == three[:, 1]) | (three[:, 1] == three[:, 2]) | (three[:, 0] == three[:, 2])
    return three[~same]


class Part:
    """One thing drawn: a shape hung on the skeleton, all of one stuff."""

    def __init__(self, name, at, quads, weights, *, uv=None, tone=None, to=None, source=None):
        self.name = name
        quads = np.asarray(quads)
        to = normals(at, quads) if to is None else to
        tone = np.ones((len(at), 3)) if tone is None else tone
        source = np.arange(len(at)) if source is None else source
        if uv is None:
            uv = np.zeros((len(quads), 4, 2))
        # A corner is its own vertex where the picture has a seam.
        flat = np.concatenate([quads.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 4096)], 1).astype(np.int64)
        _, first, back = np.unique(flat, axis=0, return_index=True, return_inverse=True)
        corner = quads.reshape(-1)[first]
        self.quads = back.reshape(-1, 4)
        self.at, self.to, self.weights, self.tone, self.source = at[corner], to[corner], weights[corner], np.asarray(tone)[corner], source[corner]
        self.uv = uv.reshape(-1, 2)[first]
        self.first = None
        self.looks = {}

    def packed(self, skeleton):
        low, high = self.at.min(0) - 1e-4, self.at.max(0) + 1e-4
        span = float((high - low).max())
        uv_low, uv_high = self.uv.min(0), self.uv.max(0)
        uv_span = float(max(1e-6, (uv_high - uv_low).max()))
        bone, weight = skeleton.weights(self.weights)
        made = {
            "at": text(np.round((self.at - low) / span * 65535).astype("<u2")),
            "bone": text(bone),
            "index": text(triangles(self.quads).astype("<u2")),
            "low": [round(float(x), 5) for x in low],
            "name": self.name,
            "span": round(span, 6),
            "to": text(np.round(np.clip(self.to, -1, 1) * 127).astype(np.int8)),
            "tone": text(np.round(np.sqrt(np.clip(self.tone, 0, 1)) * 255).astype(np.uint8)),
            "uv": text(np.round((self.uv - uv_low) / uv_span * 65535).astype("<u2")),
            "uvLow": [round(float(x), 5) for x in uv_low],
            "uvSpan": round(uv_span, 6),
            "weight": text(weight),
        }
        assert len(self.at) < 65536
        if self.first is not None:
            made["first"] = int(self.first)
        if self.looks:
            made["looks"] = {}
            for name, move in self.looks.items():
                far = np.linalg.norm(move, axis=1)
                on = np.nonzero(far > 1.2e-4)[0]
                if len(on) == 0:
                    continue
                most = float(np.abs(move[on]).max())
                made["looks"][name] = {
                    "far": round(most, 6),
                    "move": text(np.round(move[on] / most * 127).astype(np.int8)),
                    "on": text(on.astype("<u2")),
                }
        return made


def joined(name, pieces, pitch=0.0052):
    """Several sewn things of one stuff, as one part, each measured along its length in ribs (a whole number of them round a cuff)."""
    at, quads, weights, tone, uv, count = [], [], [], [], [], 0
    for piece, colour in pieces:
        far = np.zeros(piece.quads.shape) if piece.along is None else piece.along[piece.quads][..., 0]
        whole = getattr(piece, "round", None)
        ribs = 1 / pitch
        if whole:
            far = np.where(far.max(1)[:, None] - far > whole / 2, far + whole, far)
            ribs = round(whole / pitch) / whole
        uv.append(np.stack([far * ribs, np.zeros_like(far)], -1))
        at.append(piece.at)
        quads.append(piece.quads + count)
        weights.append(piece.weights)
        tone.append(colour)
        count += len(piece.at)
    return Part(name, np.concatenate(at), np.concatenate(quads), np.concatenate(weights), tone=np.concatenate(tone), uv=np.concatenate(uv))
