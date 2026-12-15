"""Packing a mesh: each primitive's corners welded and stored small, and the box a mesh that is not skinned is quantized in."""
import numpy as np

from pack_glb import FLOAT, SHORT, UBYTE, UINT, USHORT, read_accessor, stored_bounds, to_bytes, weights_to_bytes


def pack_primitive(gltf, blob, primitive, out, frame=None):
    attributes = primitive["attributes"]
    position = read_accessor(gltf, blob, attributes["POSITION"]).astype(np.float32)
    count = position.shape[0]
    if frame is None:
        parts = [("POSITION", position, FLOAT, "VEC3", False)]
    else:
        # A mesh that is not skinned keeps its points as 16-bit numbers inside its own box; its node carries the box back (see pack()).
        centre, half = frame
        scaled = np.clip(np.rint((position - centre) / half * 32767.0), -32767, 32767).astype(np.int16)
        parts = [("POSITION", np.hstack([scaled, np.zeros((count, 1), dtype=np.int16)]), SHORT, "VEC3", True)]
    if "COLOR_0" in attributes:
        colour = read_accessor(gltf, blob, attributes["COLOR_0"])
        if colour.shape[1] == 3:
            colour = np.hstack([colour, np.ones((count, 1))])
        parts.append(("COLOR_0", to_bytes(colour), UBYTE, "VEC4", True))
    if "JOINTS_0" in attributes:
        parts.append(("JOINTS_0", read_accessor(gltf, blob, attributes["JOINTS_0"]).astype(np.uint8), UBYTE, "VEC4", False))
        parts.append(("WEIGHTS_0", weights_to_bytes(read_accessor(gltf, blob, attributes["WEIGHTS_0"])), UBYTE, "VEC4", True))
    indices = (
        read_accessor(gltf, blob, primitive["indices"]).reshape(-1).astype(np.int64)
        if "indices" in primitive
        else np.arange(count, dtype=np.int64)
    )
    # Weld: every corner is a row of its bytes; equal rows become one vertex.
    rows = np.hstack([np.ascontiguousarray(values).view(np.uint8).reshape(count, -1) for _, values, *_ in parts])
    keys = np.ascontiguousarray(rows).view(np.dtype((np.void, rows.shape[1]))).reshape(-1)
    _, first, inverse = np.unique(keys, return_index=True, return_inverse=True)
    order = np.argsort(first)
    rank = np.empty_like(order)
    rank[order] = np.arange(len(order))
    kept = first[order]
    remapped = rank[inverse.reshape(-1)][indices]
    packed = {}
    for name, values, component, kind, normalized in parts:
        padded = component == SHORT and name == "POSITION"
        rows_kept = values[kept]
        if padded:
            accessor = out.add(rows_kept, component, kind, normalized, 34962, stride=8)
            out.accessors[accessor]["min"], out.accessors[accessor]["max"] = stored_bounds(rows_kept[:, :3])
            # Three numbers to a point in a stride of four: the count stays the number of points.
            out.accessors[accessor]["count"] = int(rows_kept.shape[0])
            packed[name] = accessor
        else:
            packed[name] = out.add(rows_kept, component, kind, normalized, 34962, bounds=name == "POSITION")
    small = len(kept) < 65536
    index_values = remapped.astype(np.uint16 if small else np.uint32)
    result = {"attributes": packed, "indices": out.add(index_values.reshape(-1, 1), USHORT if small else UINT, "SCALAR", target=34963)}
    for key in ("material", "mode"):
        if key in primitive:
            result[key] = primitive[key]
    return result, count, len(kept)


def frames_for(gltf, blob):
    """For each mesh that may be quantized (not skinned, used by one node with no children, no turn and no scale), the box its points
    are stored in: a centre and one half-size for every axis."""
    users = {}
    for index, node in enumerate(gltf.get("nodes", [])):
        if "mesh" in node:
            users.setdefault(node["mesh"], []).append(index)
    frames = {}
    for mesh_index, nodes in users.items():
        node = gltf["nodes"][nodes[0]]
        if len(nodes) != 1 or "skin" in node or node.get("children") or "rotation" in node or "scale" in node or "matrix" in node:
            continue
        points = np.vstack(
            [read_accessor(gltf, blob, p["attributes"]["POSITION"]) for p in gltf["meshes"][mesh_index]["primitives"]]
        )
        low, high = points.min(axis=0), points.max(axis=0)
        centre = (low + high) / 2
        half = max(float((high - low).max()) / 2, 1e-6)
        frames[mesh_index] = (nodes[0], centre.astype(np.float64), half)
    return frames
