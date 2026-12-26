import { Vector3 } from "three";

import { ease } from "../beast/stance.ts";
import type { Over } from "../cast/runner.ts";
import type { DragonId } from "../dragons/catalog.ts";
import { blinkyAt } from "./blinky.ts";
import { dodges } from "./dodges.ts";
import { log, topples } from "./hazards.ts";
import { movesAt } from "./moves.ts";
import { hidden, type Placed } from "./placed.ts";
import { portalZ } from "./set.ts";
import { shotAt, shotStarts } from "./story.ts";

// Where each dragon is through the opening, shot by shot, in story time. Four cuts:
// 1. Close on the tiger's sleeping eyes, pulling out to four dragons asleep in a burning clearing. A burning tree cracks, leans and comes
//    down right on top of them; their eyes fly open and they throw themselves clear as it lands where they lay.
// 2. Four more race out of the blaze: a tree slams across the path in front of them (two go over, two under), boughs crash down where they
//    were about to be, and a burning boulder comes bounding across all four.
// 3. Four fliers blast through a thicket of burning thorns into a rockslide, diving, climbing and rolling between the boulders, until the
//    lava dragon blows the last one apart in their faces.
// 4. Every dragon streams down the path, over a burning log, a last tree coming down at their heels, for the portal; and a boulder as big
//    as a house comes bounding out of the trees at the very mouth of it. Blinky swoops in and blows it to bits, and the last of them leap
//    through the pieces.
// 5. Blinky, left behind, meets the title, and then whoever is watching (`blinky.ts`).
// Each has a line it would hold if nothing came at it (`lineAt`) and the dodges laid over it. Everything is fixed (no randomness), so the
// opening is the same every time.
export const vinesBurstAt = 6.76;
export const vinesZ = 0.9;
export const leapSeconds = 0.55;
const leapZ = portalZ - 2.3;
// When the great boulder first looms over those still running.
const looms = 10.35;
const pace = { fly: 2.9, run: 3.4, sprint: 5.2 } as const;

export const castOf: Readonly<Record<1 | 2 | 3, readonly DragonId[]>> = {
  1: ["tiger", "pinky", "panda", "ghost"],
  2: ["lightning", "speed", "light", "shadow"],
  3: ["lava", "acid", "space", "water"],
};

const beds = [
  [-0.75, -9.2],
  [-0.02, -9.6],
  [0.72, -9.15],
  [1.3, -8.7],
] as const;
const wakes = [1.42, 1.5, 1.55, 1.47] as const;
const lanes = [-1.5, -0.5, 0.5, 1.5] as const;
const ahead = [0.6, 0.3, 0, -0.3] as const;
const wings = [-1.35, -0.45, 0.45, 1.35] as const;
const flight = [-0.5, 0, 0.1, -0.4] as const;

// Where a dragon would be if nothing had come at it.
export function lineAt(shot: 1 | 2 | 3, slot: number, story: number): Vector3 {
  const s = story - (shotStarts[shot - 1] ?? 0);
  if (shot === 1) {
    const [x, z] = beds[slot] ?? [0, -9];
    // Up and away toward the camera, once clear.
    const off = Math.max(0, story - 2.55 - slot * 0.05);
    return new Vector3(x, 0, z + 5.5 * off * off * (off < 1 ? 1 : 1 / off));
  }
  if (shot === 2)
    return new Vector3(
      (lanes[slot] ?? 0) + 0.06 * Math.sin(s * 5 + slot * 2),
      0,
      -7.2 + pace.run * s + (ahead[slot] ?? 0),
    );
  return new Vector3(
    wings[slot] ?? 0,
    0.9 + 0.06 * Math.sin(story * 5 + slot * 1.7),
    -1.8 + pace.fly * s + (flight[slot] ?? 0),
  );
}

function bearing(shot: 1 | 2 | 3, slot: number, story: number): number {
  if (shot === 1) {
    const awake = ease((story - (wakes[slot] ?? 1.5)) / 0.2);
    const bed = 0.7 * Math.sin(slot * 2.3);
    const away = slot < 2 ? -0.75 : 0.75;
    const clear = ease((story - 1.75) / 0.25) * (1 - ease((story - 2.5) / 0.3));
    return bed * (1 - awake) + away * clear;
  }
  return shot === 2 ? 0.08 * Math.cos((story - shotStarts[1]) * 5 + slot) : 0;
}

const near = (story: number, from: number, to: number): boolean =>
  story > from && story < to;

function placeIn(shot: 1 | 2 | 3, slot: number, story: number): Placed {
  const at = lineAt(shot, slot, story);
  const moved = movesAt(dodges[shot][slot] ?? [], story);
  at.x += moved.aside;
  at.y = Math.max(0, at.y + moved.up);
  at.z += moved.along;
  let over: Over = { fright: 1, ...moved.over };
  if (shot === 1) {
    const awake = story - (wakes[slot] ?? 1.5);
    const diving =
      moved.over.hop !== undefined || moved.over.roll !== undefined;
    if (awake < 0) over = { asleep: 1, clip: "Pose_Sit" };
    else if (!diving && story < 2)
      over = { clip: "Sit_Surprised", clipTime: 0.25 + awake, fright: 1 };
  }
  if (shot === 3) over = { ...over, fly: 1, fright: 0.7 };
  return {
    at,
    breathing:
      shot === 3 &&
      (near(story, 6.35, vinesBurstAt) ||
        (slot === 0 && near(story, 8.18, 8.62))),
    flare: 0,
    heading: bearing(shot, slot, story),
    over,
    scale: 1,
    shown: true,
  };
}

// What lies across the last run: the log, and the tree once it is down. Each is leapt in `seconds`, by those that meet it.
const [, , last] = topples;
export const bars = [
  { down: 0, seconds: 0.52, z: log.foot.z },
  {
    down: (last?.land ?? 0) - shotStarts[3],
    seconds: 0.5,
    z: last?.foot.z ?? 0,
  },
] as const;
// The dragon the last tree all but lands on, and the room it leaves behind the one ahead.
export const nearest = 7;
const room = 0.6;

// Where a dragon starts the last run, and how far through a leap over a bar it is (or null, on its feet).
export const startOf = (slot: number): number =>
  4.6 - slot * 0.58 - (slot >= nearest ? room : 0);
function vaultAt(start: number, run: number): number | null {
  for (const bar of bars) {
    const meets = (bar.z - start) / pace.sprint;
    if (start > bar.z - 0.45 || meets < bar.down - 0.05) continue;
    const hop = (run - meets) / bar.seconds + 0.5;
    if (hop > 0 && hop < 1) return hop;
  }
  return null;
}

// The last shot: every dragon in a line down the path, flat out, over the log and under and over the falling tree, each leaping into the
// portal and gone in a flash.
function sprint(slot: number, story: number, flyer: boolean): Placed {
  const run = story - shotStarts[3];
  const start = startOf(slot);
  const leapAt = (leapZ - start) / pace.sprint;
  const leap = Math.max(0, Math.min(1, (run - leapAt) / leapSeconds));
  const high = flyer ? 0.6 : 0;
  const at = new Vector3(
    0.45 * Math.sin(slot * 1.7 + run * 2) * (1 - ease(leap)),
    high,
    Math.min(leapZ, start + pace.sprint * run),
  );
  const hop = vaultAt(start, run);
  if (hop !== null) at.y += (flyer ? 0.45 : 1) * Math.sin(hop * Math.PI);
  if (leap > 0) {
    at.z = leapZ + (portalZ - leapZ + 0.3) * leap;
    at.y = high * (1 - leap) + 1.25 * Math.sin(leap * Math.PI * 0.62);
  }
  return {
    at,
    breathing: false,
    flare:
      leap < 1
        ? ease((leap - 0.7) / 0.3)
        : Math.exp(-(run - leapAt - leapSeconds) * 3),
    heading: 0,
    over:
      leap > 0
        ? { fly: 1, hop: 0.35 + leap * 0.4 }
        : hop !== null
          ? {
              fly: flyer ? 1 : 0.6,
              fright: 0.8,
              hop,
              pitch: 0.45 * Math.cos(Math.PI * hop),
            }
          : {
              // Cowering from what is coming down on them.
              duck: 0.55 * ease((story - looms) / 0.3),
              fly: flyer ? 1 : 0,
              fright: 0.8 + 0.2 * ease((story - looms) / 0.3),
            },
    scale: 1 - ease((leap - 0.7) / 0.3),
    shown: leap < 1,
  };
}

// Where a dragon is at `story`: `index` is its place in the cast without Blinky (its slot in the last run), `flyer` whether it flies there.
export function placeAt(
  id: DragonId,
  index: number,
  flyer: boolean,
  story: number,
): Placed {
  if (id === "blinky") return blinkyAt(story);
  const shot = shotAt(story);
  if (shot === 5) return hidden;
  if (shot === 4) return sprint(index, story, flyer);
  const slot = castOf[shot].indexOf(id);
  return slot < 0 ? hidden : placeIn(shot, slot, story);
}
