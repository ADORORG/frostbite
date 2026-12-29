import { reliefFloor } from "./relief.ts";
import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import type { Box } from "../../rules/geometry.ts";
import { type RoomId, roomIds, rooms } from "../../rules/level.ts";
import { vaultSpot } from "../../rules/places.ts";
import { caveHalf } from "../loft/cave.ts";
import { holed } from "./holes.ts";
import { spans, type Surfacing, surfacing } from "./stone.ts";
import { straining } from "./strain.ts";
import { ceilingBox, flat, ribsOf } from "./vaults.ts";
import { reliefWall } from "./walling.ts";

// The halls of the Forgotten Depths, built from the rules' floor plan: a floor of dirt, moss and half-buried rock for every room, walls of
// split stone wherever a room's edge does not open onto another room, a header over each doorway where a lower room opens out of a taller
// one, a dark ceiling, and stone ribs arching across every hall and corridor every few metres on pilasters, so the halls read as vaulted.
// The walls and the ground are really shaped (`walling.ts`, `relief.ts`), not flat with a picture on them.
export const heights: Readonly<Record<RoomId, number>> = {
  beamHall: 6.5,
  beamNook: 3,
  crossing: 6,
  crypt: 5.5,
  cryptHall: 4,
  cryptNook: 3,
  cryptNorth: 3.5,
  cryptSouth: 3.5,
  fireRun: 4.4,
  gallery: 4,
  hallNeck: 4,
  outside: 0,
  sanctum: 4.5,
  shrine: 7.5,
  shrineNeck: 4.2,
  shrineNook: 3.2,
  westChamber: 5,
};

export const tile = spans.wall;
// A flat quad from four corners (x, y, z in metres), its uv in metres over the tile size.
export function quad(
  corners: readonly (readonly [number, number, number])[],
  uvs: readonly (readonly [number, number])[],
): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(corners.flat(), 3),
  );
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs.flat(), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

const inRoom = (x: number, z: number, room: Box): boolean =>
  x > room.x0 && x < room.x1 && z > room.z0 && z < room.z1;

// The room (other than `self`) a point lies in, if any.
function neighbourAt(x: number, z: number, self: RoomId): RoomId | null {
  return roomIds.find((id) => id !== self && inRoom(x, z, rooms[id])) ?? null;
}

interface Run {
  readonly from: number;
  readonly to: number;
  readonly opening: RoomId | null;
}

// Walks one edge of a room in steps of 100 mm and splits it into runs of wall and runs of opening (onto which room).
function runsAlong(
  self: RoomId,
  from: readonly [number, number],
  to: readonly [number, number],
  out: readonly [number, number],
): Run[] {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const steps = Math.max(1, Math.round(length / 100));
  const runs: Run[] = [];
  for (let i = 0; i < steps; i += 1) {
    const t = (i + 0.5) / steps;
    const x = from[0] + (to[0] - from[0]) * t + out[0] * 60;
    const z = from[1] + (to[1] - from[1]) * t + out[1] * 60;
    const opening = neighbourAt(x, z, self);
    const last = runs[runs.length - 1];
    if (last !== undefined && last.opening === opening)
      runs[runs.length - 1] = { ...last, to: (i + 1) / steps };
    else runs.push({ from: i / steps, opening, to: (i + 1) / steps });
  }
  return runs;
}

// One straight stretch of a room's edge: from `a` to `b` (millimetres), the way out of the room, and the room it opens onto (null for wall).
export interface Stretch {
  readonly a: readonly [number, number];
  readonly b: readonly [number, number];
  readonly out: readonly [number, number];
  readonly opening: RoomId | null;
}

export function stretchesOf(id: RoomId): Stretch[] {
  const room = rooms[id];
  // Each edge runs so the room is on its left as seen from above, so every wall faces in.
  const edges: readonly (readonly [
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
  ])[] = [
    [
      [room.x0, room.z0],
      [room.x1, room.z0],
      [0, -1],
    ],
    [
      [room.x1, room.z0],
      [room.x1, room.z1],
      [1, 0],
    ],
    [
      [room.x1, room.z1],
      [room.x0, room.z1],
      [0, 1],
    ],
    [
      [room.x0, room.z1],
      [room.x0, room.z0],
      [-1, 0],
    ],
  ];
  const stretches: Stretch[] = [];
  for (const [from, to, out] of edges)
    for (const run of runsAlong(id, from, to, out))
      stretches.push({
        a: [
          from[0] + (to[0] - from[0]) * run.from,
          from[1] + (to[1] - from[1]) * run.from,
        ],
        b: [
          from[0] + (to[0] - from[0]) * run.to,
          from[1] + (to[1] - from[1]) * run.to,
        ],
        opening: run.opening,
        out,
      });
  return stretches;
}

function wallsOf(id: RoomId, step: number, pieces: BufferGeometry[]): void {
  const height = heights[id];
  for (const { a, b, opening, out } of stretchesOf(id)) {
    const bottom =
      opening === null ? 0 : Math.min(height, heights[opening] || height);
    if (bottom < height)
      pieces.push(reliefWall({ a, b, bottom, out, top: height }, step));
  }
}

// A ceiling with the square left out that the Crossing's broken stones fill (`loft/cave.ts`).
function roundHole(box: Box): Box[] {
  const half = caveHalf * 1000;
  const [x0, x1] = [vaultSpot.x - half, vaultSpot.x + half];
  const [z0, z1] = [vaultSpot.z - half, vaultSpot.z + half];
  return [
    { ...box, x1: x0 },
    { ...box, x0: x1 },
    { x0, x1, z0: box.z0, z1: z0 },
    { x0, x1, z0: z1, z1: box.z1 },
  ];
}

const stone = (look: Surfacing): MeshStandardMaterial =>
  straining(new MeshStandardMaterial({ ...look }));

// `detail` says how finely the rock is really shaped (its pictures carry the rest). Each room is its own meshes, so only those in the
// picture are drawn.
export function buildHalls(detail: number): Group {
  const group = new Group();
  group.name = "halls";
  const step = detail >= 2 ? 0.25 : detail >= 1 ? 0.32 : 0.5;
  const walls = stone(surfacing("wall"));
  const floors = holed(stone(surfacing("floor")));
  const ceilings = stone(surfacing("wall"));
  ceilings.color.set("#6a716d");
  const add = (
    pieces: BufferGeometry[],
    material: MeshStandardMaterial,
    name: string,
  ): void => {
    const mesh = new Mesh(
      mergeGeometries(pieces, false) ?? new BufferGeometry(),
      material,
    );
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  roomIds.forEach((id, index) => {
    if (id === "outside") return;
    const pieces: BufferGeometry[] = [];
    wallsOf(id, step, pieces);
    ribsOf(id, pieces);
    add(pieces, walls, "walls");
    add(
      [
        reliefFloor(
          rooms[id],
          index * 0.0009,
          detail >= 2 ? 0.16 : detail >= 1 ? 0.25 : 0.5,
        ),
      ],
      floors,
      "floors",
    );
    add(
      (id === "crossing" ? roundHole(ceilingBox(id)) : [ceilingBox(id)]).map(
        (box) => flat(box, heights[id], false),
      ),
      ceilings,
      "ceilings",
    );
  });
  return group;
}
