import { type BufferGeometry, Float32BufferAttribute, Vector3 } from "three";

import { spans } from "./stone.ts";

// Lays the plain rock's picture over a shape of any kind, at its true size: each face takes it straight on from the front, the side or
// above, whichever it looks toward. `size` is how many metres one of the shape's own units is (for shapes made small and then sized).
export function faced(shape: BufferGeometry, size = 1): BufferGeometry {
  const flat = shape.index === null ? shape : shape.toNonIndexed();
  const at = flat.getAttribute("position");
  const uv = new Float32Array(at.count * 2);
  const corners = [new Vector3(), new Vector3(), new Vector3()] as const;
  const [a, b, c] = corners;
  const along = new Vector3();
  const across = new Vector3();
  const scale = size / spans.rock;
  for (let i = 0; i + 2 < at.count; i += 3) {
    corners.forEach((corner, k) => corner.fromBufferAttribute(at, i + k));
    along.subVectors(b, a).cross(across.subVectors(c, a));
    const x = Math.abs(along.x);
    const y = Math.abs(along.y);
    const z = Math.abs(along.z);
    corners.forEach((corner, k) => {
      const [u, v] =
        y >= x && y >= z
          ? [corner.x, corner.z]
          : x >= z
            ? [corner.z, corner.y]
            : [corner.x, corner.y];
      uv.set([u * scale, v * scale], (i + k) * 2);
    });
  }
  flat.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return flat;
}
