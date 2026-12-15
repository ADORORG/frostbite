"""Packing an animation: channels that never move a bone are dropped, and keys a straight line already gives are thinned."""
import numpy as np

from pack_glb import FLOAT, REST, SHORT, read_accessor


def still(values, rest):
    rest = np.array(rest, dtype=np.float64)
    if np.all(np.abs(values - rest) < 1e-5):
        return True
    return len(rest) == 4 and np.all(np.abs(values + rest) < 1e-5)


def thin(times, values, tolerance=1e-4):
    """Drops each key that a straight line between the keys kept either side of it already gives."""
    keep = [0]
    for at in range(1, len(times) - 1):
        last = keep[-1]
        share = (times[at] - times[last]) / max(times[at + 1] - times[last], 1e-9)
        guess = values[last] + (values[at + 1] - values[last]) * share
        if np.max(np.abs(guess - values[at])) > tolerance:
            keep.append(at)
    if len(times) > 1:
        keep.append(len(times) - 1)
    return times[keep], values[keep]


def pack_animation(gltf, blob, animation, out, inputs):
    samplers, channels = [], []
    for channel in animation["channels"]:
        target = channel["target"]
        path = target["path"]
        sampler = animation["samplers"][channel["sampler"]]
        times = read_accessor(gltf, blob, sampler["input"]).reshape(-1)
        values = read_accessor(gltf, blob, sampler["output"]).astype(np.float64)
        node = gltf["nodes"][target["node"]]
        if path in REST and still(values, node.get(path, REST[path])):
            continue
        interpolation = sampler.get("interpolation", "LINEAR")
        if interpolation == "LINEAR":
            times, values = thin(times, values)
        key = times.astype(np.float32).tobytes()
        if key not in inputs:
            inputs[key] = out.add(times.astype(np.float32).reshape(-1, 1), FLOAT, "SCALAR", bounds=True)
        if path == "rotation":
            output = out.add(np.clip(np.rint(values * 32767.0), -32767, 32767).astype(np.int16), SHORT, "VEC4", normalized=True)
        else:
            output = out.add(values.astype(np.float32), FLOAT, "VEC3" if values.shape[1] == 3 else "SCALAR")
        samplers.append({"input": inputs[key], "interpolation": interpolation, "output": output})
        channels.append({"sampler": len(samplers) - 1, "target": target})
    return {"channels": channels, "name": animation.get("name", ""), "samplers": samplers}
