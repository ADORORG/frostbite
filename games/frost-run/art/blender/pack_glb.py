"""Reading and writing the pieces of a binary glTF: the file, an accessor's values, bounds, the new binary chunk, and bytes for colours and weights."""
import json
import struct

import numpy as np


FLOAT, UBYTE, USHORT, SHORT, UINT = 5126, 5121, 5123, 5122, 5125
DTYPES = {FLOAT: np.float32, UBYTE: np.uint8, USHORT: np.uint16, SHORT: np.int16, UINT: np.uint32, 5120: np.int8}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
REST = {"translation": [0, 0, 0], "rotation": [0, 0, 0, 1], "scale": [1, 1, 1]}


def read_glb(path):
    data = open(path, "rb").read()
    magic, version, _length = struct.unpack_from("<III", data, 0)
    if magic != 0x46546C67 or version != 2:
        raise ValueError(f"{path} is not a glTF 2 binary")
    json_length = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20:20 + json_length])
    at = 20 + json_length
    blob = b""
    if at < len(data):
        bin_length = struct.unpack_from("<I", data, at)[0]
        blob = data[at + 8:at + 8 + bin_length]
    return gltf, blob


def read_accessor(gltf, blob, index):
    """An accessor's values as a numpy array of shape (count, width), as floats when it is normalised."""
    accessor = gltf["accessors"][index]
    view = gltf["bufferViews"][accessor["bufferView"]]
    dtype = np.dtype(DTYPES[accessor["componentType"]])
    width = WIDTH[accessor["type"]]
    count = accessor["count"]
    start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
    stride = view.get("byteStride", dtype.itemsize * width)
    rows = np.ndarray((count, width), dtype=dtype, buffer=blob, offset=start, strides=(stride, dtype.itemsize)).copy()
    if accessor.get("normalized"):
        top = float(np.iinfo(dtype).max)
        rows = np.maximum(rows.astype(np.float64) / top, -1.0)
    return rows


def stored_bounds(rows):
    """The least and greatest of each column, as glTF wants an accessor's bounds: of the numbers as they are stored (whole numbers stay
    whole), whether or not the accessor is normalised. A loader scales them itself, and culls a mesh by them, so bounds already scaled
    would shrink every 16-bit mesh to a point and it would vanish whenever that point left the picture."""
    cast = float if rows.dtype.kind == "f" else int
    return [cast(v) for v in rows.min(axis=0)], [cast(v) for v in rows.max(axis=0)]


class Writer:
    """Builds the new binary chunk. Accessors of a kind share one buffer view (vertices, indices, the rest), each four-byte aligned
    inside it, so the JSON stays short; positions stored as 16-bit numbers need a stride of their own and get a view each."""

    def __init__(self):
        self.accessors = []
        self.pools = {}

    def add(self, values, component, kind, normalized=False, target=None, bounds=False, stride=None):
        values = np.ascontiguousarray(values)
        accessor = {"componentType": component, "count": int(values.shape[0]), "type": kind}
        if normalized:
            accessor["normalized"] = True
        if bounds:
            accessor["min"], accessor["max"] = stored_bounds(values.reshape(values.shape[0], -1))
        self.accessors.append(accessor)
        pool = ("own", len(self.accessors)) if stride is not None else ("pool", target)
        self.pools.setdefault(pool, []).append((len(self.accessors) - 1, values.tobytes(), target, stride))
        return len(self.accessors) - 1

    def finish(self):
        blob = bytearray()
        views = []
        for entries in self.pools.values():
            while len(blob) % 4:
                blob.append(0)
            start = len(blob)
            for index, data, _target, _stride in entries:
                while (len(blob) - start) % 4:
                    blob.append(0)
                self.accessors[index]["bufferView"] = len(views)
                self.accessors[index]["byteOffset"] = len(blob) - start
                blob.extend(data)
            view = {"buffer": 0, "byteLength": len(blob) - start, "byteOffset": start}
            _index, _data, target, stride = entries[0]
            if target is not None:
                view["target"] = target
            if stride is not None:
                view["byteStride"] = stride
            views.append(view)
        while len(blob) % 4:
            blob.append(0)
        for accessor in self.accessors:
            if accessor.get("byteOffset") == 0:
                del accessor["byteOffset"]
        return blob, views


def to_bytes(values):
    """Values from 0 to 1 as normalised bytes."""
    return np.clip(np.rint(values * 255.0), 0, 255).astype(np.uint8)


def weights_to_bytes(weights):
    """Skin weights as bytes that still add up to exactly one (255), the largest taking up the rounding."""
    total = weights.sum(axis=1, keepdims=True)
    total[total == 0] = 1
    scaled = to_bytes(weights / total).astype(np.int32)
    biggest = scaled.argmax(axis=1)
    scaled[np.arange(len(scaled)), biggest] += 255 - scaled.sum(axis=1)
    return np.clip(scaled, 0, 255).astype(np.uint8)
