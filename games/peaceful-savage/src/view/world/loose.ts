import {
  BoxGeometry,
  type BufferGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  type Material,
  Quaternion,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { type Box, zoneAt } from "../../rules/geometry.ts";
import { frontDoor, walls } from "../../rules/layout.ts";
import {
  createRubble,
  type Loose,
  type Piece,
  type Walker,
} from "../fx/rubble.ts";
import { painted } from "../palette.ts";
import { groundAt } from "./ground.ts";
import { coloured, shapesOf } from "./modelled.ts";
import type { Rooms } from "./rooms.ts";

// What a foot sends flying: the children's blocks, built into a little wall on their floor and strewn about it, a ball in their room and two
// out on the grass, and lumps of earth where the great snake has been. They stay wherever they are left.
export interface LooseThings {
  readonly group: Group;
  readonly pieces: readonly Piece[];
  // Answers how hard something was knocked (0 to 1), and what it was.
  update(walkers: readonly Walker[], dt: number): { hard: number; on: Kind };
}
export type Kind = "ball" | "block" | "clod";

interface Placed extends Loose {
  readonly kind: Kind;
  readonly model: string;
}

const blockSize = 0.17;
const signs = ["block-star", "block-moon", "block-heart"] as const;
const block = (x: number, z: number, row: number, sign: number): Placed => ({
  kind: "block",
  model: signs[sign % 3] ?? "block-star",
  roll: 0.12,
  size: blockSize,
  square: true,
  x,
  y: blockSize * (row + 0.5),
  z,
});
const ball = (x: number, z: number): Placed => ({
  kind: "ball",
  model: "ball",
  roll: 0.94,
  size: 0.31,
  square: false,
  x,
  y: 0.155,
  z,
});
const clod = (x: number, z: number, size: number): Placed => ({
  kind: "clod",
  model: "clod",
  roll: 0.35,
  size,
  square: false,
  x,
  y: size * 0.42,
  z,
});

// A little wall three rows high, and more blocks about it.
const wall = [5, 4, 3].flatMap((across, row) =>
  Array.from({ length: across }, (_, k) =>
    block(-6.1 + (k + row / 2) * (blockSize + 0.012), 9.25, row, k + row * 2),
  ),
);
const strewn = (
  [
    [-5.2, 9.9],
    [-6.6, 11.6],
    [-7.6, 9.1],
    [-5.0, 11.3],
    [-8.1, 11.9],
    [-4.6, 9.5],
  ] as const
).map(([x, z], k) => block(x, z, 0, k));

const placed: readonly Placed[] = [
  ...wall,
  ...strewn,
  ball(-7.2, 12.1),
  ball(3.4, -9.4),
  ball(9.2, -9.6),
  clod(-3.2, -11.5, 0.3),
  clod(-2.6, -11.9, 0.22),
  clod(5.4, -13.6, 0.34),
  clod(5.9, -13.1, 0.2),
  clod(-8.6, -12.2, 0.28),
  clod(-9.4, -11.7, 0.2),
  clod(1.8, -12.9, 0.24),
  clod(10.6, -14.2, 0.3),
];

// Put back out of any wall it is in, the shortest way. (Millimetres on the plan, metres here.)
const solid: readonly Box[] = [...walls, frontDoor];
export function keepOut(
  x: number,
  z: number,
  half: number,
): readonly [number, number] {
  let [px, pz] = [x * 1000, z * 1000];
  const r = half * 1000;
  for (const { x0, x1, z0, z1 } of solid) {
    if (px <= x0 - r || px >= x1 + r || pz <= z0 - r || pz >= z1 + r) continue;
    const ways = [px - (x0 - r), x1 + r - px, pz - (z0 - r), z1 + r - pz];
    const least = Math.min(...ways);
    if (least === ways[0]) px = x0 - r;
    else if (least === ways[1]) px = x1 + r;
    else if (least === ways[2]) pz = z0 - r;
    else pz = z1 + r;
  }
  return [px / 1000, pz / 1000];
}
const floor = (x: number, z: number): number =>
  zoneAt({ x: x * 1000, z: z * 1000 }) === "meadow" ? groundAt(x, z) : 0;

const oneShape = (model: string): BufferGeometry =>
  mergeGeometries([...shapesOf(model).values()]);
// The same in a few faces, for a picture drawn in software.
const plainly: Readonly<Record<Kind, () => BufferGeometry>> = {
  ball: () => coloured(new IcosahedronGeometry(0.155, 1), "#d8472f"),
  block: () =>
    coloured(new BoxGeometry(blockSize, blockSize, blockSize), "#3a6fd8"),
  clod: () => coloured(new IcosahedronGeometry(0.45, 0), "#6b4a32"),
};

// `fine` is whether they are drawn as they were modelled.
export function buildLoose(rooms: Rooms, fine = true): LooseThings {
  const group = new Group();
  group.name = "loose";
  const rubble = createRubble(placed, { floor, keep: keepOut }, 5);
  const lacquer = painted(rooms.tones.kids, {
    color: "#ffffff",
    stuff: "lacquer",
    vertexColors: true,
  });
  const leather = painted(rooms.tones.meadow, {
    color: "#ffffff",
    stuff: "leather",
    vertexColors: true,
  });
  const soil = painted(rooms.tones.meadow, {
    color: "#ffffff",
    stuff: "soil",
    vertexColors: true,
  });
  const stuffs: Readonly<Record<Kind, Material>> = {
    ball: leather,
    block: lacquer,
    clod: soil,
  };
  const drawn = [...signs, "ball", "clod"].map((model) => {
    const which = placed.flatMap((one, k) => (one.model === model ? [k] : []));
    const kind = placed[which[0] ?? 0]?.kind ?? "block";
    const mesh = new InstancedMesh(
      fine ? oneShape(model) : plainly[kind](),
      stuffs[kind],
      which.length,
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.name = model;
    group.add(mesh);
    return { kind, mesh, which };
  });
  const [matrix, size] = [new Matrix4(), new Vector3()];
  const turn = new Quaternion();
  const place = (): void => {
    for (const { kind, mesh, which } of drawn) {
      which.forEach((k, n) => {
        const piece = rubble.pieces[k];
        if (piece === undefined) return;
        // (Clods are modelled a metre across, and lie at their own size.)
        size.setScalar(kind === "clod" ? piece.what.size : 1);
        mesh.setMatrixAt(
          n,
          matrix.compose(piece.at, turn.copy(piece.turn), size),
        );
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  // The wall stands square to begin with.
  rubble.pieces.forEach((piece, k) => {
    if (k < wall.length) piece.turn.identity();
  });
  place();
  return {
    group,
    pieces: rubble.pieces,
    update(walkers, dt) {
      const { hard, which } = rubble.update(walkers, dt);
      if (rubble.pieces.some(({ still }) => still < 0.7)) place();
      return { hard, on: placed[which]?.kind ?? "block" };
    },
  };
}
