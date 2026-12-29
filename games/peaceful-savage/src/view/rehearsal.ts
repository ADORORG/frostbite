import { type BufferGeometry, Light, Mesh, type Object3D, Points } from "three";

// Everything there is, drawn once out of sight before play begins, a triangle of each: whatever is hidden until its moment comes (Sparky, the
// snake, a hologram, the jackets) has its shaders ready by then, so nothing holds the page still the first time it is seen. A graphics
// card builds the last part of a shader only when something is first drawn with it, which is why they are drawn and not only compiled.
// Whatever draws the world again before it is drawn itself (a looking glass, the pond) does not do so here: with all of them in sight at once
// each would draw every other, and those the rest, until the card gave up.
type Before = Object3D["onBeforeRender"];
const nothing: Before = () => undefined;

export function drawnOnce(scene: Object3D, draw: () => void): void {
  const hidden: Object3D[] = [];
  const culled: Object3D[] = [];
  const glasses: { readonly one: Object3D; readonly draws: Before }[] = [];
  const ranges = new Map<BufferGeometry, { count: number; start: number }>();
  scene.traverse((one) => {
    if (one instanceof Light) return;
    if (Object.hasOwn(one, "onBeforeRender")) {
      glasses.push({ draws: one.onBeforeRender, one });
      one.onBeforeRender = nothing;
    }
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
    for (const { draws, one } of glasses) one.onBeforeRender = draws;
    for (const one of hidden) one.visible = false;
    for (const one of culled) one.frustumCulled = true;
    for (const [geometry, { count, start }] of ranges)
      geometry.setDrawRange(start, count);
  }
}
