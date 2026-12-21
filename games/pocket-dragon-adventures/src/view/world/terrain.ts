import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { type RoomId, roomIds, rooms } from "../../rules/level.ts";
import { heightAt } from "./relief.ts";
import { stretchesOf } from "./halls.ts";

// The ground the Depths are built on, broken through their floors and walls: boulders of the living rock bulging from the foot of the
// walls, rubble and pebbles fallen about them, tufts of coarse grass where light and water get in, and roots crawling along the walls'
// feet. All of it hugs the walls (within a step of them), so it never stands where the dragon walks; and every kind is one instanced or
// merged mesh, so the whole lot costs a handful of draws.
export interface Terrain {
  readonly group: Group;
}

// A repeatable random number from 0 to 1.
const random = (n: number): number => {
  const s = Math.sin(n * 91.3 + 17.7) * 43758.5453;
  return s - Math.floor(s);
};

// A rock: an icosahedron pushed in and out by a few overlapping waves, so no two faces lie flat alike.
function rockShape(detail: number): BufferGeometry {
  const shape = new IcosahedronGeometry(1, detail);
  const position = shape.getAttribute("position");
  const point = new Vector3();
  for (let i = 0; i < position.count; i += 1) {
    point.fromBufferAttribute(position, i);
    const bump =
      1 +
      0.22 * Math.sin(point.x * 3.1 + point.y * 1.7) +
      0.14 * Math.sin(point.z * 5.3 - point.x * 2.2) +
      0.08 * Math.sin(point.y * 9.1 + point.z * 4.4);
    point.multiplyScalar(bump);
    point.y *= 0.7;
    position.setXYZ(i, point.x, point.y, point.z);
  }
  shape.computeVertexNormals();
  return shape;
}

// A tuft of grass: a fan of thin bent blades from one root.
function tuftShape(): BufferGeometry {
  const positions: number[] = [];
  const blades = 7;
  for (let b = 0; b < blades; b += 1) {
    const turn = (b / blades) * Math.PI * 2;
    const lean = 0.25 + (b % 3) * 0.12;
    const tall = 0.7 + (b % 4) * 0.12;
    const side = new Vector3(Math.cos(turn), 0, Math.sin(turn));
    const across = new Vector3(-side.z, 0, side.x).multiplyScalar(0.035);
    const tip = side.clone().multiplyScalar(lean).setY(tall);
    const mid = side
      .clone()
      .multiplyScalar(lean * 0.35)
      .setY(tall * 0.55);
    for (const [a, b2, c] of [
      [
        across.clone().negate(),
        across.clone(),
        mid.clone().addScaledVector(across, 0.6),
      ],
      [
        across.clone().negate(),
        mid.clone().addScaledVector(across, 0.6),
        mid.clone().addScaledVector(across, -0.6),
      ],
      [
        mid.clone().addScaledVector(across, -0.6),
        mid.clone().addScaledVector(across, 0.6),
        tip,
      ],
    ] as const)
      positions.push(a.x, a.y, a.z, b2.x, b2.y, b2.z, c.x, c.y, c.z);
  }
  const tuft = new BufferGeometry();
  tuft.setAttribute("position", new Float32BufferAttribute(positions, 3));
  tuft.computeVertexNormals();
  return tuft;
}

const grasses = [
  new Color("#4a5a2a"),
  new Color("#5d6b30"),
  new Color("#3c4a22"),
  new Color("#6b6a3a"),
];
const mosses = [
  new Color("#2f4a1e"),
  new Color("#3b5a24"),
  new Color("#4a6a2a"),
  new Color("#26401a"),
];
const rocks = [
  new Color("#5a5c58"),
  new Color("#4c4e4a"),
  new Color("#62605a"),
  new Color("#55524b"),
];

function instanced(
  shape: BufferGeometry,
  material: Material,
  placements: readonly Matrix4[],
  colours: readonly Color[],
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
      colours[Math.floor(random(index + seed) * colours.length)] ??
        new Color("#555555"),
    );
  });
  mesh.count = placements.length;
  mesh.receiveShadow = true;
  return mesh;
}

// The rooms with living rock showing (the savanna outside has its own ground).
const rocky: readonly RoomId[] = roomIds.filter((id) => id !== "outside");

export function buildTerrain(amount: number, stone: Material): Terrain {
  const group = new Group();
  group.name = "terrain";
  const boulders: Matrix4[] = [];
  const pebbles: Matrix4[] = [];
  const tufts: Matrix4[] = [];
  const cushions: Matrix4[] = [];
  let seed = 3;
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  // Moss cushions: thick along the feet of the walls, and in patches out across the floors.
  const cushion = (x: number, z: number, wide: number): void => {
    seed += 1;
    cushions.push(
      new Matrix4().compose(
        new Vector3(x, heightAt(x, z), z),
        turn.setFromAxisAngle(up, random(seed) * 6.28).clone(),
        new Vector3(
          wide,
          wide * (0.35 + random(seed * 3) * 0.2),
          wide * (0.7 + random(seed * 5) * 0.5),
        ),
      ),
    );
  };
  for (const id of rocky) {
    const room = rooms[id];
    const area = ((room.x1 - room.x0) * (room.z1 - room.z0)) / 1e6;
    for (let k = 0; k < Math.round((area / 5) * amount); k += 1) {
      seed += 1;
      const x = (room.x0 + random(seed) * (room.x1 - room.x0)) / 1000;
      const z = (room.z0 + random(seed + 0.5) * (room.z1 - room.z0)) / 1000;
      cushion(x, z, 0.08 + random(seed * 7) * 0.16);
    }
  }
  const roots: BufferGeometry[] = [];
  for (const id of rocky)
    for (const stretch of stretchesOf(id)) {
      if (stretch.opening !== null) continue;
      const a = new Vector3(stretch.a[0] / 1000, 0, stretch.a[1] / 1000);
      const b = new Vector3(stretch.b[0] / 1000, 0, stretch.b[1] / 1000);
      const inward = new Vector3(-stretch.out[0], 0, -stretch.out[1]);
      const length = a.distanceTo(b);
      const count = Math.floor((length / 2.2) * amount);
      for (let k = 0; k < count; k += 1) {
        seed += 1;
        const at = a.clone().lerp(b, random(seed));
        const size = 0.18 + random(seed * 3) * 0.3;
        // Half sunk into the wall and the floor: its centre stays within a step of the wall.
        boulders.push(
          new Matrix4().compose(
            at
              .clone()
              .addScaledVector(inward, size * 0.35)
              .setY(size * 0.15),
            turn.setFromAxisAngle(up, random(seed * 5) * 6.28).clone(),
            new Vector3(size * 1.3, size, size),
          ),
        );
        for (let p = 0; p < 4; p += 1) {
          const small = 0.03 + random(seed * 7 + p) * 0.06;
          pebbles.push(
            new Matrix4().compose(
              at
                .clone()
                .addScaledVector(inward, 0.15 + random(seed + p * 11) * 0.3)
                .add(
                  new Vector3(
                    (random(seed + p) - 0.5) * 0.8,
                    small * 0.4,
                    (random(seed * 2 + p) - 0.5) * 0.8,
                  ).multiply(
                    new Vector3(Math.abs(inward.z), 1, Math.abs(inward.x)),
                  ),
                ),
              turn.setFromAxisAngle(up, random(seed + p * 3) * 6.28).clone(),
              new Vector3(small, small, small),
            ),
          );
        }
        for (let m = 0; m < 2; m += 1) {
          const along = at.clone().lerp(b, random(seed * 29 + m) * 0.3);
          along.addScaledVector(inward, 0.1 + random(seed * 31 + m) * 0.25);
          cushion(along.x, along.z, 0.12 + random(seed * 37 + m) * 0.2);
        }
        if (random(seed * 13) < 0.6)
          for (let t = 0; t < 3; t += 1) {
            const tall = 0.18 + random(seed * 17 + t) * 0.2;
            tufts.push(
              new Matrix4().compose(
                at
                  .clone()
                  .addScaledVector(inward, 0.12 + random(seed + t * 5) * 0.2)
                  .add(
                    new Vector3(
                      (random(seed * 9 + t) - 0.5) * 0.9,
                      0,
                      (random(seed * 4 + t) - 0.5) * 0.9,
                    ).multiply(
                      new Vector3(Math.abs(inward.z), 0, Math.abs(inward.x)),
                    ),
                  ),
                turn.setFromAxisAngle(up, random(seed + t) * 6.28).clone(),
                new Vector3(tall, tall, tall),
              ),
            );
          }
      }
      // A root or two crawling along the foot of the wall.
      if (length > 4 && random(seed * 19) < 0.7 * amount) {
        const from = random(seed * 23) * 0.5;
        const points = [0, 0.25, 0.5, 0.75, 1].map((f) =>
          a
            .clone()
            .lerp(b, from + f * 0.4)
            .addScaledVector(inward, 0.05 + 0.08 * Math.sin(f * 7 + seed))
            .setY(0.03 + 0.05 * Math.abs(Math.sin(f * 5 + seed))),
        );
        roots.push(
          new TubeGeometry(new CatmullRomCurve3(points), 24, 0.035, 5),
        );
      }
    }
  const grass = new MeshStandardMaterial({ roughness: 0.95, side: DoubleSide });
  const bark = new MeshStandardMaterial({ color: "#3a2a1c", roughness: 0.95 });
  const moss = new MeshStandardMaterial({ roughness: 1 });
  group.add(
    instanced(rockShape(1), stone, boulders, rocks, 1),
    instanced(rockShape(0), stone, pebbles, rocks, 5),
    instanced(tuftShape(), grass, tufts, grasses, 9),
    instanced(rockShape(1), moss, cushions, mosses, 13),
  );
  if (roots.length > 0) {
    const crawl = new Mesh(mergeGeometries(roots), bark);
    crawl.receiveShadow = true;
    group.add(crawl);
  }
  return { group };
}
