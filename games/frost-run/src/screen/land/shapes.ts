import {
  BufferAttribute,
  BufferGeometry,
  IcosahedronGeometry,
  Vector3,
} from "three";

// The shapes of the place, made from a seed: the slabs of ice a run is played on, and split stone. Numbers that look scattered and are the
// same every time, for whatever is only to be looked at.
export function seeded(seed: number): () => number {
  let state = (seed * 2654435761) >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// How far each point of a slab's side is out from its edge, and how high: over the lip, down the cliff, in under the water.
const side = [
  [-1.6, 0],
  [-0.55, 0],
  [-0.12, -0.02],
  [0.06, -0.12],
  [0.0, -0.32],
  [0.1, -0.62],
  [-0.25, -1.1],
  [-1.3, -2.4],
] as const;

// A slab whose top is flat where the rules have it flat, and whose edge wanders a little way outside what the rules call its edge, never inside.
export function slabShape(
  radius: number,
  seed: number,
  deep: number,
): BufferGeometry {
  const round = Math.max(40, Math.round(radius * 11));
  const roll = seeded(seed);
  const waves = Array.from({ length: 5 }, (_, k) => ({
    many: 3 + k * 3 + Math.floor(roll() * 3),
    phase: roll() * Math.PI * 2,
    tall: 0.16 / (k + 1),
  }));
  const wander = (a: number): number =>
    0.34 +
    waves.reduce((sum, w) => sum + Math.sin(a * w.many + w.phase) * w.tall, 0);
  const place: number[] = [];
  const index: number[] = [];
  const inner = [0.02, 0.25, 0.5, 0.75];
  for (let s = 0; s < round; s += 1) {
    const a = (s / round) * Math.PI * 2;
    const edge = radius + Math.max(0.05, wander(a));
    const chip = (roll() - 0.5) * 0.16;
    for (const share of inner)
      place.push(Math.sin(a) * edge * share, 0, Math.cos(a) * edge * share);
    side.forEach(([out, y], k) => {
      const r = Math.max(
        edge * (0.78 + k * 0.02),
        edge + out + (k > 2 ? chip : 0),
      );
      place.push(Math.sin(a) * r, y * (k > 4 ? deep : 1), Math.cos(a) * r);
    });
  }
  // (The last strip closes on the first, so the ring has no seam.)
  const row = inner.length + side.length;
  for (let s = 0; s < round; s += 1)
    for (let k = 0; k < row - 1; k += 1) {
      const a = s * row + k;
      const b = ((s + 1) % round) * row + k;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const shape = new BufferGeometry();
  shape.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(place), 3),
  );
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

// Split stone or ice: a ball cut by a dozen flat faces.
export function splitShape(
  seed: number,
  detail = 2,
  cuts = 13,
): BufferGeometry {
  const roll = seeded(seed);
  const shape = new IcosahedronGeometry(1, detail);
  const at = shape.getAttribute("position");
  const faces = Array.from({ length: cuts }, (_, k) => {
    const y = 1 - ((k + 0.5) / cuts) * 2;
    const a = k * 2.399 + roll() * 1.2;
    const r = Math.sqrt(1 - y * y);
    return {
      deep: 0.58 + 0.28 * roll(),
      way: new Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
    };
  });
  const point = new Vector3();
  for (let k = 0; k < at.count; k += 1) {
    point.fromBufferAttribute(at, k);
    for (const { deep, way } of faces)
      point.addScaledVector(way, -Math.max(0, point.dot(way) - deep));
    at.setXYZ(k, point.x, point.y, point.z);
  }
  shape.computeVertexNormals();
  return shape;
}
