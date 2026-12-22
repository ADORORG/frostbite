import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";

import { measured } from "./load.ts";
import { strandLook } from "./strand.ts";

// Her afrohawk: the sides cropped close, and over the top of her head, from her brow to the nape of her neck, a high crest of ringlets.
// Every ringlet is a lock of fine strands wound together, growing out from the ridge of her head, springing as she moves, falling forward
// over her brow; each strand is a ribbon that always faces the eye and is lit as the round thing it stands for, so light runs along the
// curls as it does on real hair. There is a galaxy caught in it: violet and blue deep in the crest on one side, and small stars.
export interface Afrohawk {
  readonly group: Group;
  update(time: number, bounce: number, sway: number): void;
  // How much of it is drawn (0 to 1), for when she is far off.
  thin(share: number): void;
}

const chance = (n: number): number => {
  const s = Math.sin(n * 127.1 + 74.7) * 43758.5453;
  return s - Math.floor(s);
};

interface Curl {
  readonly long: number;
  readonly turns: number;
  readonly wide: number;
  readonly droop: number;
}
const curls: readonly Curl[] = [
  { droop: 0.35, long: 0.07, turns: 3.4, wide: 0.0095 },
  { droop: 0.7, long: 0.088, turns: 3.9, wide: 0.011 },
  { droop: 0.2, long: 0.056, turns: 3.1, wide: 0.0082 },
  { droop: 1, long: 0.1, turns: 4.2, wide: 0.0118 },
  { droop: 0.5, long: 0.075, turns: 4.4, wide: 0.0072 },
];

// One ringlet, growing along +y and drooping toward +z: `strands` ribbons wound side by side.
function ringlet(
  curl: Curl,
  strands: number,
  steps: number,
  seed: number,
): BufferGeometry {
  const at: number[] = [];
  const along: number[] = [];
  const side: number[] = [];
  const index: number[] = [];
  // The strands of a lock lie close, a flat band of them wound round nothing; some stray.
  const point = (s: number, t: number, into: Vector3): Vector3 => {
    const own = chance(seed * 7 + s * 3.1);
    const stray = own > 0.72 ? (own - 0.72) * 3.2 : 0;
    const phase = (s / strands) * 0.34 + own * 0.05;
    const a =
      (t * curl.turns * (1 + 0.09 * stray) + phase) * Math.PI * 2 +
      0.5 * Math.sin(t * 5.3 + seed) +
      stray * 0.9 * Math.sin(t * 11 + s);
    const r =
      curl.wide *
      (0.35 + 0.8 * Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.5)) *
      (1 - 0.4 * t * t) *
      (1 +
        0.16 * Math.sin(t * 8.3 + seed * 1.7) +
        0.35 * stray * Math.sin(t * 9 + s * 2) +
        0.1 * (own - 0.5));
    const bend = curl.droop * t * t * curl.long * 0.95;
    return into.set(
      Math.cos(a) * r + 0.006 * Math.sin(t * 4 + seed),
      t * curl.long * (1 - 0.38 * curl.droop * t) + own * 0.0035,
      Math.sin(a) * r + bend,
    );
  };
  const here = new Vector3();
  const next = new Vector3();
  for (let s = 0; s < strands; s += 1)
    for (let k = 0; k <= steps; k += 1) {
      const t = k / steps;
      point(s, t, here);
      point(s, t + 0.004, next)
        .sub(here)
        .normalize();
      const base = at.length / 3;
      for (const edge of [-1, 1]) {
        at.push(here.x, here.y, here.z);
        along.push(next.x, next.y, next.z);
        side.push(edge, t);
      }
      if (k < steps)
        index.push(base, base + 1, base + 3, base, base + 3, base + 2);
    }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("normal", new Float32BufferAttribute(along, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(side, 2));
  shape.setIndex(index);
  return shape;
}

const up = new Vector3(0, 1, 0);

// The ridge she grows it on: a place along it (0 at her brow, 1 at her nape), and the way out from there.
function ridgeAt(u: number, place: Vector3, out: Vector3): void {
  const { ridge } = measured;
  const spot = u * (ridge.length - 1);
  const k = Math.min(ridge.length - 2, Math.floor(spot));
  const f = spot - k;
  const [a, b] = [ridge[k] ?? [0, 0, 1, 0], ridge[k + 1] ?? [0, 0, 1, 0]];
  const mix = (n: number): number => (a[n] ?? 0) * (1 - f) + (b[n] ?? 0) * f;
  place.set(0, mix(0), mix(1));
  out.set(0, mix(2), mix(3)).normalize();
}

export function createAfrohawk(detail: number): Afrohawk {
  const group = new Group();
  const bounce = { value: 0 };
  const total = [1000, 2400, 3600][Math.max(0, Math.min(2, detail))] ?? 2400;
  const [strands, steps, width] =
    detail < 1
      ? [3, 38, 0.0019]
      : detail < 2
        ? [4, 52, 0.0013]
        : [5, 60, 0.00115];
  const place = new Vector3();
  const out = new Vector3();
  const grow = new Vector3();
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const twist = new Quaternion();
  const size = new Vector3();
  const spot = new Vector3();
  const lean = new Vector3();
  const look = strandLook(width, bounce);
  const meshes = curls.map((curl, c) => {
    const count = Math.ceil(total / curls.length);
    const shape = ringlet(curl, strands, steps, c * 17 + 5);
    const mesh = new InstancedMesh(shape, look, count);
    const locks = new Float32Array(count * 4);
    for (let i = 0; i < count; i += 1) {
      const n = i * 4 + c;
      const u = chance(n * 1.7 + 0.3) ** 1.5;
      ridgeAt(u, place, out);
      // How high the crest stands here, and how wide.
      const high =
        0.05 +
        0.128 *
          Math.sin(Math.min(1, u * 1.75 + 0.16) * Math.PI * 0.5) *
          (1 - 0.72 * Math.max(0, u - 0.52) * 2);
      const wide =
        0.05 + 0.018 * Math.sin(Math.min(1, u * 1.5) * Math.PI) - 0.012 * u;
      const across =
        (chance(n * 2.3 + 1.1) * 2 - 1) * (0.92 + 0.16 * chance(n));
      const deep = Math.sqrt(chance(n * 3.1 + 2.2));
      const level = deep * Math.cos(across * 1.15) ** 0.8;
      spot
        .copy(place)
        .addScaledVector(out, high * level - 0.006 - 0.02 * across * across);
      spot.x += across * wide * (0.72 + 0.62 * deep);
      // Out from the middle of it, every one its own way, and over her brow at the front.
      const front = Math.max(0, 1 - u / 0.26);
      grow
        .copy(out)
        .multiplyScalar(1.05 - 0.4 * Math.abs(across))
        .add(lean.set(across * 0.72, 0, 0))
        .add(
          lean.set(
            (chance(n + 5) - 0.5) * 1.1,
            (chance(n + 6) - 0.5) * 0.9,
            (chance(n + 7) - 0.5) * 1.1,
          ),
        )
        .add(lean.set(0, -0.62 * front, 0.95 * front))
        .normalize();
      turn.setFromUnitVectors(up, grow);
      // Its droop is turned to fall, or for those already upright any way at all.
      lean.set(0, 0, 1).applyQuaternion(turn);
      const fall = Math.atan2(
        lean
          .clone()
          .cross(new Vector3(0, -1, 0).addScaledVector(grow, grow.y))
          .dot(grow),
        lean.dot(new Vector3(0, -1, 0).addScaledVector(grow, grow.y)),
      );
      twist.setFromAxisAngle(
        up,
        fall + (chance(n + 8) - 0.5) * (grow.y > 0.8 ? 6 : 1.4),
      );
      turn.multiply(twist);
      const big =
        (0.62 + 0.5 * chance(n + 9)) *
        (0.72 + 0.28 * Math.min(1, u * 4 + 0.35)) *
        (1 - 0.35 * Math.max(0, u - 0.6));
      mesh.setMatrixAt(i, matrix.compose(spot, turn, size.setScalar(big)));
      const sky =
        Math.max(
          0,
          Math.sin(spot.x * 26 + 0.9) * 0.6 +
            Math.sin(spot.y * 33 + spot.z * 24) * 0.55 -
            0.12,
        ) * deep;
      locks.set(
        [
          0.12 + 0.88 * deep ** 1.6,
          chance(n + 11),
          Math.min(1, sky * 1.15),
          chance(n + 12),
        ],
        i * 4,
      );
    }
    shape.setAttribute("lock", new InstancedBufferAttribute(locks, 4));
    mesh.frustumCulled = false;
    group.add(mesh);
    return { count, mesh };
  });
  // Something dark in the middle, so nothing shows through.
  const core = new MeshStandardMaterial({ color: "#070303", roughness: 1 });
  for (let k = 0; k < 13; k += 1) {
    const u = 0.12 + (k / 12) * 0.84;
    ridgeAt(u, place, out);
    const ball = new Mesh(new SphereGeometry(1, 14, 10), core);
    const high =
      0.022 +
      0.05 *
        Math.sin(Math.min(1, u * 1.75 + 0.1) * Math.PI * 0.5) *
        (1 - 0.7 * Math.max(0, u - 0.52) * 2);
    ball.position.copy(place).addScaledVector(out, high * 0.45);
    ball.scale.set(0.043, high * 0.9, 0.034);
    ball.quaternion.setFromUnitVectors(up, out);
    group.add(ball);
  }
  return {
    group,
    thin(share) {
      for (const { count, mesh } of meshes)
        mesh.count = Math.max(1, Math.round(count * share));
    },
    update(_time, bounced, sway) {
      bounce.value = bounced;
      group.rotation.z = sway * 0.4;
    },
  };
}

// The stars in it: where each hangs, from the joint of her head, for the game's own glows.
export const hairStars: readonly Vector3[] = Array.from(
  { length: 34 },
  (_, k) => {
    const place = new Vector3();
    const out = new Vector3();
    const u = 0.05 + 0.85 * chance(k * 5.1 + 3);
    ridgeAt(u, place, out);
    const across = chance(k * 3.7 + 1) * 2 - 1;
    return place
      .addScaledVector(
        out,
        0.03 + 0.15 * chance(k * 2.9) * Math.cos(across * 1.1),
      )
      .add(new Vector3(across * 0.1, 0, 0));
  },
);
export const starColours = ["#ffffff", "#bcd4ff", "#ffc2f0"].map(
  (name) => new Color(name),
);
