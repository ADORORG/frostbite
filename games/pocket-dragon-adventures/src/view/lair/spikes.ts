import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  type Matrix4,
  type MeshStandardMaterial,
} from "three";

// Thorns of basalt that have come up through the crust: broad and buttressed at the foot, fluted, bent over by their own weight, cracked
// across and chipped, some snapped off short.
const chance = (n: number): number => {
  const s = Math.sin(n * 91.7 + 13.3) * 43758.5453;
  return s - Math.floor(s);
};

// One a metre tall, about half a metre across, standing in the ground a little.
export function spikeShape(seed: number): BufferGeometry {
  const round = 18;
  const rows = 22;
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const flutes = 4 + Math.floor(chance(seed) * 4);
  const bend = 0.16 + 0.22 * chance(seed + 1);
  const way = chance(seed + 2) * Math.PI * 2;
  const snapped = chance(seed + 3) > 0.86 ? 0.72 : 1;
  for (let j = 0; j <= rows; j += 1) {
    const t = (j / rows) * snapped;
    // Out at the foot, then in, almost straight, to its point; ledges where it has split across.
    const ledge = 0.05 * (Math.floor(t * 7 + chance(seed + 9)) % 2);
    const wide =
      0.25 * (1 - t) ** 1.05 * (1 + 1.2 * Math.exp(-t * 11)) * (1 - ledge) +
      0.004;
    const [mx, mz] = [
      Math.cos(way) * bend * t * t,
      Math.sin(way) * bend * t * t,
    ];
    for (let k = 0; k <= round; k += 1) {
      const a = (k / round) * Math.PI * 2;
      const n = seed * 31 + (k % round) * 7 + j * 3;
      const flute =
        1 +
        0.2 * Math.cos(a * flutes + t * 2.6 + seed) +
        0.1 * Math.cos(a * (flutes * 2 + 1) - t * 5) +
        0.13 * (chance(n) - 0.5) +
        0.16 * (chance(seed * 7 + (k % round) * 5 + Math.floor(j / 4)) - 0.5);
      const r = wide * flute * (j === rows && snapped === 1 ? 0.1 : 1);
      at.push(
        mx + Math.cos(a) * r,
        t - 0.05 + 0.02 * (chance(n + 2) - 0.5) * (j > 0 ? 1 : 0),
        mz + Math.sin(a) * r,
      );
      uv.push((k / round) * 0.85, -t * 1.1);
      if (j === rows || k === round) continue;
      const m = j * (round + 1) + k;
      index.push(m, m + round + 1, m + 1, m + 1, m + round + 1, m + round + 2);
    }
  }
  if (snapped < 1) {
    // The broken end.
    const last = rows * (round + 1);
    at.push(
      Math.cos(way) * bend * snapped * snapped,
      snapped - 0.02,
      Math.sin(way) * bend * snapped * snapped,
    );
    uv.push(0.4, 0.4);
    for (let k = 0; k < round; k += 1)
      index.push(last + k, at.length / 3 - 1, last + k + 1);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

// Many, shared out among a few shapes.
export function thorns(
  places: readonly Matrix4[],
  look: MeshStandardMaterial,
): readonly InstancedMesh[] {
  const kinds = 5;
  return Array.from({ length: kinds }, (_, kind) => {
    const mine = places.filter((_place, k) => k % kinds === kind);
    const all = new InstancedMesh(spikeShape(kind * 5 + 2), look, mine.length);
    mine.forEach((place, k) => {
      all.setMatrixAt(k, place);
    });
    all.castShadow = true;
    all.receiveShadow = true;
    all.frustumCulled = false;
    return all;
  });
}
