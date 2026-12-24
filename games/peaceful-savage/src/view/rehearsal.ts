import { type BufferGeometry, Light, Mesh, type Object3D, Points } from "three";

// Everything there is, drawn once out of sight before play begins, a triangle of each: whatever is hidden until its moment comes (Sparky, the
// snake, a hologram, the jackets) has its shaders ready by then, so nothing holds the page still the first time it is seen. A graphics
// card builds the last part of a shader only when something is first drawn with it, which is why they are drawn and not only compiled.
export function drawnOnce(scene: Object3D, draw: () => void): void {
  const hidden: Object3D[] = [];
  const culled: Object3D[] = [];
  const ranges = new Map<BufferGeometry, { count: number; start: number }>();
  scene.traverse((one) => {
    if (one instanceof Light) return;
    if (!one.visible) {
      hidden.push(one);
      one.visible = true;
    }
    if (one.frustumCulled) {
      culled.push(one);
      one.frustumCulled = false;
    }
    if (!(one instanceof Mesh || one instanceof Points)) return;
    const geometry: BufferGeometry = one.geometry;
    if (ranges.has(geometry)) return;
    ranges.set(geometry, { ...geometry.drawRange });
    geometry.setDrawRange(geometry.drawRange.start, 3);
  });
  try {
    draw();
  } finally {
    for (const one of hidden) one.visible = false;
    for (const one of culled) one.frustumCulled = true;
    for (const [geometry, { count, start }] of ranges)
      geometry.setDrawRange(start, count);
  }
}
