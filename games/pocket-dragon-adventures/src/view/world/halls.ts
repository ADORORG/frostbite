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
import type { Surfacing } from "./stone.ts";
import { ceilingBox, flat, ribsOf } from "./vaults.ts";

// The halls of the Forgotten Depths, built from the rules' floor plan: a flagstone floor for every room, walls wherever a room's edge does
// not open onto another room, a header over each doorway where a lower room opens out of a taller one, a dark ceiling, and stone ribs
// arching across every hall and corridor every few metres on pilasters, so the halls read as vaulted. Everything of one stone is merged.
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

export const tile = 3;
const metres = (mm: number): number => mm / 1000;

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

// A wall piece facing into the room, from height `bottom` to `top`, along an edge between two points (millimetres).
function wallPiece(
  a: readonly [number, number],
  b: readonly [number, number],
  bottom: number,
  top: number,
): BufferGeometry {
  const ax = metres(a[0]);
  const az = metres(a[1]);
  const bx = metres(b[0]);
  const bz = metres(b[1]);
  const along = Math.hypot(bx - ax, bz - az);
  const u0 = (ax + az) / tile;
  return quad(
    [
      [ax, bottom, az],
      [bx, bottom, bz],
      [bx, top, bz],
      [ax, top, az],
    ],
    [
      [u0, bottom / tile],
      [u0 + along / tile, bottom / tile],
      [u0 + along / tile, top / tile],
      [u0, top / tile],
    ],
  );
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

function wallsOf(id: RoomId, pieces: BufferGeometry[]): void {
  const height = heights[id];
  for (const stretch of stretchesOf(id)) {
    const bottom =
      stretch.opening === null
        ? 0
        : Math.min(height, heights[stretch.opening] || height);
    if (bottom < height)
      pieces.push(wallPiece(stretch.a, stretch.b, bottom, height));
  }
}

export function buildHalls(walls: Surfacing, floors: Surfacing): Group {
  const group = new Group();
  group.name = "halls";
  const wallPieces: BufferGeometry[] = [];
  const floorPieces: BufferGeometry[] = [];
  const ceilingPieces: BufferGeometry[] = [];
  const ribPieces: BufferGeometry[] = [];
  roomIds.forEach((id, index) => {
    if (id === "outside") return;
    floorPieces.push(reliefFloor(rooms[id], index * 0.0009, tile));
    wallsOf(id, wallPieces);
    ceilingPieces.push(flat(ceilingBox(id), heights[id], false));
    ribsOf(id, ribPieces);
  });
  const stone = (surfacing: Surfacing): MeshStandardMaterial =>
    new MeshStandardMaterial({
      map: surfacing.map,
      normalMap: surfacing.normalMap,
      roughnessMap: surfacing.roughnessMap,
    });
  const merged = (
    pieces: BufferGeometry[],
    material: MeshStandardMaterial,
    name: string,
  ): Mesh => {
    const geometry = mergeGeometries(
      pieces.map((piece) =>
        piece.index === null ? piece : piece.toNonIndexed(),
      ),
      false,
    );
    const mesh = new Mesh(geometry ?? new BufferGeometry(), material);
    mesh.name = name;
    mesh.receiveShadow = true;
    return mesh;
  };
  const ceiling = stone(walls);
  ceiling.color.set("#5b6461");
  group.add(
    merged(wallPieces, stone(walls), "walls"),
    merged(floorPieces, stone(floors), "floors"),
    merged(ceilingPieces, ceiling, "ceilings"),
    merged(ribPieces, stone(walls), "ribs"),
  );
  return group;
}
