import {
  BufferGeometry,
  Color,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";

import { type RoomId, vines } from "../../rules/level.ts";
import { heights, stretchesOf } from "./halls.ts";
import { ivyLeaf } from "./ivy.ts";

// The green that has crept into the Depths: curtains of hanging vines across three doorways (fire burns them away), ivy trailing down the
// walls from the high places, and ferns at the foot of the walls. Every leaf is one instance of one small leaf, so thousands cost one draw.
export interface Greenery {
  readonly group: Group;
  // Each vine curtain, hidden once burnt; and the middle of each, for the embers.
  readonly curtains: readonly InstancedMesh[];
  readonly curtainAt: readonly Vector3[];
}

const metres = (mm: number): number => mm / 1000;

// A fern's frond, 1 long: a stalk arching up and over, with leaflets in pairs down both sides, longest near its foot.
function frondShape(): BufferGeometry {
  const points: number[] = [];
  const stalk = (t: number): Vector3 =>
    new Vector3(0, t * (1 - 0.22 * t * t), -0.42 * t * t);
  const pairs = 13;
  for (let k = 0; k < pairs; k += 1) {
    const t = 0.1 + (k / pairs) * 0.88;
    const at = stalk(t);
    const on = stalk(Math.min(1, t + 0.05));
    const reach = 0.27 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.8)) + 0.02;
    for (const side of [1, -1]) {
      const tip = at
        .clone()
        .lerp(on, 1.6)
        .add(new Vector3(side * reach, 0.05, -0.05 - reach * 0.25));
      const [a, b] = side > 0 ? [at, on] : [on, at];
      points.push(a.x, a.y, a.z, tip.x, tip.y, tip.z, b.x, b.y, b.z);
    }
  }
  const frond = new BufferGeometry();
  frond.setAttribute("position", new Float32BufferAttribute(points, 3));
  frond.computeVertexNormals();
  return frond;
}

// A repeatable random number from 0 to 1.
const random = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const greens = [
  new Color("#2f5a24"),
  new Color("#3f6e2c"),
  new Color("#24461d"),
  new Color("#557a34"),
];

function leaves(
  shape: BufferGeometry,
  placements: readonly Matrix4[],
  material: MeshStandardMaterial,
  seed: number,
): InstancedMesh {
  const mesh = new InstancedMesh(
    shape,
    material,
    Math.max(1, placements.length),
  );
  placements.forEach((matrix, index) => {
    mesh.setMatrixAt(index, matrix);
    mesh.setColorAt(
      index,
      greens[Math.floor(random(index + seed) * greens.length)] ??
        new Color("#2f5a24"),
    );
  });
  mesh.count = placements.length;
  return mesh;
}

const place = (at: Vector3, turn: Euler, size: number): Matrix4 =>
  new Matrix4().compose(
    at,
    new Quaternion().setFromEuler(turn),
    new Vector3(size, size, size),
  );

// Leaves hanging down a strand from `top` to `bottom`, turning this way and that.
function strand(
  top: Vector3,
  bottom: Vector3,
  every: number,
  seed: number,
  into: Matrix4[],
): void {
  const length = top.distanceTo(bottom);
  const count = Math.floor(length / every);
  for (let i = 0; i < count; i += 1) {
    const t = i / count;
    const at = top.clone().lerp(bottom, t);
    at.x += (random(seed + i) - 0.5) * 0.08;
    at.z += (random(seed + i * 3) - 0.5) * 0.08;
    into.push(
      place(
        at,
        new Euler(
          Math.PI + (random(seed + i * 5) - 0.5) * 1.2,
          random(seed + i * 7) * 6.28,
          (random(seed + i) - 0.5) * 1.4,
        ),
        0.09 + random(i + seed) * 0.05,
      ),
    );
  }
}

const climbed: readonly RoomId[] = [
  "beamHall",
  "crossing",
  "crypt",
  "shrine",
  "sanctum",
  "westChamber",
  "gallery",
];

export function buildGreenery(amount: number): Greenery {
  const group = new Group();
  group.name = "greenery";
  const material = new MeshStandardMaterial({
    roughness: 0.92,
    side: DoubleSide,
  });
  const curtains: InstancedMesh[] = [];
  const curtainAt: Vector3[] = [];
  vines.forEach((vine, index) => {
    const alongX = vine.x1 - vine.x0 > vine.z1 - vine.z0;
    const span = metres(alongX ? vine.x1 - vine.x0 : vine.z1 - vine.z0);
    const middle = new Vector3(
      metres((vine.x0 + vine.x1) / 2),
      0,
      metres((vine.z0 + vine.z1) / 2),
    );
    const height = index === 0 ? heights.cryptHall : heights.cryptNorth;
    const placements: Matrix4[] = [];
    const strands = Math.round((span / 0.11) * Math.max(0.5, amount));
    for (let s = 0; s < strands; s += 1) {
      const offset = -span / 2 + (s + 0.5) * (span / strands);
      const bottom = 0.15 + random(s + index * 50) * 0.5;
      const top = new Vector3(
        middle.x + (alongX ? offset : 0),
        height,
        middle.z + (alongX ? 0 : offset),
      );
      strand(
        top,
        top.clone().setY(bottom),
        0.09,
        s * 13 + index * 991,
        placements,
      );
    }
    const curtain = leaves(ivyLeaf(), placements, material, index * 1000);
    curtains.push(curtain);
    curtainAt.push(middle.setY(1.6));
    group.add(curtain);
  });
  // Ivy trailing from the tops of the walls, and ferns at their feet, along the walls of the halls.
  const ivy: Matrix4[] = [];
  const ferns: Matrix4[] = [];
  let seed = 1;
  for (const id of climbed) {
    for (const stretch of stretchesOf(id)) {
      if (stretch.opening !== null) continue;
      const a = new Vector3(metres(stretch.a[0]), 0, metres(stretch.a[1]));
      const b = new Vector3(metres(stretch.b[0]), 0, metres(stretch.b[1]));
      const inward = new Vector3(-stretch.out[0], 0, -stretch.out[1]);
      const length = a.distanceTo(b);
      const clusters = Math.floor((length / 3.5) * amount);
      for (let c = 0; c < clusters; c += 1) {
        seed += 1;
        const at = a
          .clone()
          .lerp(b, random(seed))
          .addScaledVector(inward, 0.06);
        const top = at.clone().setY(heights[id] - 0.2);
        for (let s = 0; s < 4; s += 1) {
          const from = top
            .clone()
            .add(
              new Vector3(
                (random(seed + s) - 0.5) * 0.6,
                0,
                (random(seed * 3 + s) - 0.5) * 0.6,
              ).multiply(
                new Vector3(Math.abs(inward.z), 0, Math.abs(inward.x)),
              ),
            );
          strand(
            from,
            from.clone().setY(heights[id] - 0.6 - random(seed + s * 9) * 2.4),
            0.1,
            seed * 31 + s,
            ivy,
          );
        }
        const fern = a
          .clone()
          .lerp(b, random(seed * 7))
          .addScaledVector(inward, 0.25);
        for (let f = 0; f < 7; f += 1)
          ferns.push(
            place(
              fern,
              new Euler(
                -0.9 - random(seed + f) * 0.5,
                (f / 7) * 6.28 + random(seed),
                0,
                "YXZ",
              ),
              0.32 + random(seed + f * 3) * 0.18,
            ),
          );
      }
    }
  }
  group.add(
    leaves(ivyLeaf(), ivy, material, 7),
    leaves(frondShape(), ferns, material, 9),
  );
  return { curtainAt, curtains, group };
}
