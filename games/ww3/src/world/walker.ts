import { step } from "../rules/geometry.ts";
import { depthAt, inlandAt, slopeAlong, tide } from "./land.ts";
import { settle } from "./solids.ts";
import { doorAt, rooms, type Where } from "./street.ts";
import { aroundCourt, court, frontAngle, fronts } from "./town-map.ts";
import { pick } from "./pick.ts";

// A point on the line through a front's door from its court's middle, `by` metres further out (negative: in toward the middle).
export const aroundDoor = (
  front: number,
  by: number,
): readonly [number, number] =>
  aroundCourt(pick(fronts, front).court, frontAngle(front), court.door + by);

// The player walking: where they are (the town, inside a store, at home), which way they face (a yaw, as the bodies turn), whether they
// are moving, and whether they ride their hoverboard. The camera looks north from behind and above them everywhere, so up on the stick
// walks north (-z) and right walks east (+x), as on the small map. Outdoors the whole island is theirs, hills, beach and sea: only what is
// solid stops them, and they slide round it (`solids.ts`); indoors the room's walls hold them.

export interface Walker {
  where: Where;
  store: number;
  x: number;
  z: number;
  yaw: number;
  moving: boolean;
  board: boolean;
}

export const walkSpeed = 4;
export const boardSpeed = 10;

// North, as a way to look (an angle in the ground plane: x is cos, z is sin): the camera's way indoors, and on a map.
export const north = -Math.PI / 2;
// The way a walker facing `yaw` looks, as an angle like the camera's.
export const facing = (yaw: number): number => Math.PI / 2 - yaw;
// The board is for the town: indoors everyone walks, and the board is back under their feet when they step outside.
export const riding = (walker: Walker): boolean =>
  walker.board && walker.where === "town";
const paceOf = (walker: Walker, dt: number): number =>
  (riding(walker) ? boardSpeed : walkSpeed) * Math.min(dt, 0.25);

// Moves the walker by (dx, dz) as far as the place allows.
function stepBy(walker: Walker, dx: number, dz: number): void {
  if (walker.where !== "town") {
    const box = rooms[walker.where];
    walker.x = Math.max(box.minX, Math.min(box.maxX, walker.x + dx));
    walker.z = Math.max(box.minZ, Math.min(box.maxZ, walker.z + dz));
    return;
  }
  const far = Math.hypot(dx, dz);
  if (far < 1e-6) return;
  const [ux, uz] = [dx / far, dz / far];
  // Slower up a hill and quicker down it, and slower the deeper the water (the board skims over the top of it).
  const steep = slopeAlong(walker.x, walker.z, ux, uz);
  const hill = Math.max(0.45, Math.min(1.15, 1 - steep * 0.55));
  const wade = riding(walker)
    ? 1
    : 1 - 0.5 * Math.min(1, depthAt(walker.x, walker.z) / 1.1);
  // Far out the tide sets in, and past where it turns nobody gets any further from the shore.
  const out = -inlandAt(walker.x, walker.z);
  const seaward =
    (walker.x * ux + walker.z * uz) / Math.hypot(walker.x, walker.z);
  const swept =
    out > tide.starts && seaward > 0
      ? Math.max(0, 1 - (out - tide.starts) / (tide.turns - tide.starts))
      : 1;
  const pace = hill * wade * swept;
  const [x, z] = settle(walker.x + dx * pace, walker.z + dz * pace);
  walker.x = x;
  walker.z = z;
}

export function createWalker(): Walker {
  const made: Walker = {
    board: false,
    moving: false,
    store: 0,
    where: "town",
    x: 0,
    yaw: 0,
    z: 0,
  };
  outside(made, 0);
  return made;
}

// `look`: which way the camera looks (x is cos, z is sin). The stick is the camera's: up walks the way it looks, right to its right.
export function walk(
  walker: Walker,
  stick: number,
  dt: number,
  look = north,
): void {
  if (stick < 0 || stick > 7) {
    walker.moving = false;
    return;
  }
  const [ax, az] = step(stick);
  const turn = look - north;
  const sx = ax * Math.cos(turn) - az * Math.sin(turn);
  const sz = ax * Math.sin(turn) + az * Math.cos(turn);
  const pace = paceOf(walker, dt);
  const dx = (sx / 1_000) * pace;
  const dz = (sz / 1_000) * pace;
  stepBy(walker, dx, dz);
  walker.yaw = Math.atan2(dx, dz);
  walker.moving = true;
}

// Tap to walk: steps the walker straight toward (x, z), and true once they stand there.
export function walkTo(
  walker: Walker,
  x: number,
  z: number,
  dt: number,
): boolean {
  const left = Math.hypot(x - walker.x, z - walker.z);
  if (left < 0.3) {
    walker.moving = false;
    return true;
  }
  const share = Math.min(paceOf(walker, dt), left) / left;
  const dx = (x - walker.x) * share;
  const dz = (z - walker.z) * share;
  stepBy(walker, dx, dz);
  walker.yaw = Math.atan2(dx, dz);
  walker.moving = true;
  return false;
}

// Puts the walker somewhere, standing, facing `yaw`.
export function arrive(
  walker: Walker,
  where: Where,
  x: number,
  z: number,
  yaw: number,
  store = walker.store,
): void {
  walker.where = where;
  walker.store = store;
  walker.x = x;
  walker.z = z;
  walker.yaw = yaw;
  walker.moving = false;
}

// Out in front of a front's door, facing away from it.
export function outside(walker: Walker, front: number): void {
  const [x, z] = doorAt(front);
  const [ax, az] = aroundDoor(front, -1.2);
  arrive(walker, "town", ax, az, Math.atan2(ax - x, az - z));
}

// In through the door of a room, facing in.
export function inside(walker: Walker, where: Where, store = 0): void {
  arrive(walker, where, 0, 3.6, Math.PI, store);
}
