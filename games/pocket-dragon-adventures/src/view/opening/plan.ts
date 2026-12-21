import { Vector3 } from "three";

import { ease } from "../beast/stance.ts";
import type { Over } from "../cast/runner.ts";
import type { DragonId } from "../dragons/catalog.ts";
import { portalZ } from "./set.ts";

// Where each dragon is through the opening, shot by shot. Four cuts, each a few seconds:
// 1. Close on the tiger's sleeping eyes, pulling out to four dragons asleep in a burning clearing; a burning tree crashes down behind
//    them and they are thrown awake, leaping away.
// 2. Four more burst out of the blaze, two taking to the air and two bounding in great leaps, flames and falling branches all round.
// 3. Four fly low at a curtain of burning vines and a heap of rubble across the way, and blast through both with their fire.
// 4. Every dragon streams down the path, the camera tracking beside them, then swinging round behind as they leap into the portal one
//    after another; and the title comes in.
// Everything is fixed (no randomness), so the opening is the same every time.
export const shotStarts = [0, 3, 6, 8.8] as const;
export const lastShotEnds = 11.6;
// When the tree comes down in the first shot, when the vines and the rubble burst in the third.
export const crashAt = 1.5;
export const vinesBurstAt = 6.9;
export const rubbleBurstAt = 7.6;
export const vinesZ = 3;
export const rubbleZ = 4.6;
export const leapSeconds = 0.55;
const leapZ = portalZ - 2.3;

export const castOf: Readonly<Record<1 | 2 | 3, readonly DragonId[]>> = {
  1: ["tiger", "pinky", "panda", "ghost"],
  2: ["lightning", "speed", "light", "shadow"],
  3: ["lava", "acid", "space", "water"],
};

export interface Placed {
  readonly at: Vector3;
  readonly heading: number;
  readonly over: Over;
  // Its size against its full size (it shrinks into the portal), and whether it is in the picture.
  readonly scale: number;
  readonly shown: boolean;
  // How brightly the portal flares as it goes through (0 to 1), and whether it is breathing fire.
  readonly flare: number;
  readonly breathing: boolean;
}

const hidden: Placed = {
  at: new Vector3(0, -50, 0),
  breathing: false,
  flare: 0,
  heading: 0,
  over: {},
  scale: 1,
  shown: false,
};

const beds = [
  [-0.75, -9.2],
  [0, -9.65],
  [0.72, -9.15],
  [1.15, -8.75],
] as const;

function shot1(slot: number, t: number): Placed {
  const [x, z] = beds[slot] ?? [0, -9];
  const side = x < 0 ? -1 : 1;
  const awake = t - crashAt - 0.1 * slot;
  const jump = (awake - 0.45) / 0.5;
  const away = ease(jump);
  const over: Over =
    awake < 0
      ? { asleep: 1, clip: "Pose_Sit" }
      : jump > 0 && jump < 1
        ? { fly: 0.6, hop: jump }
        : { clip: "Sit_Surprised", clipTime: awake };
  return {
    at: new Vector3(
      x + side * 0.9 * away,
      0.4 * Math.sin(Math.min(1, Math.max(0, jump)) * Math.PI),
      z + 1.3 * away,
    ),
    breathing: false,
    flare: 0,
    heading: awake < 0 ? 0.7 * Math.sin(slot * 2.3) : 0.45 * side,
    over,
    scale: 1,
    shown: true,
  };
}

function shot2(slot: number, t: number): Placed {
  const run = t - shotStarts[1] + 0.18 * slot;
  const flyer = slot % 2 === 0;
  const lift = flyer ? 0.7 * ease((run - 0.35) / 0.5) : 0;
  const hop = ((run - 0.7) % 1.1) / 0.55;
  const hopping = !flyer && run > 0.7 && hop < 1;
  return {
    at: new Vector3(
      (slot - 1.5) * 0.55 + 0.2 * Math.sin(run * 2.4 + slot),
      lift +
        (hopping ? 0.55 * Math.sin(hop * Math.PI) : 0) +
        (flyer ? 0.07 * Math.sin(t * 6 + slot) : 0),
      -6.2 + 3.3 * run,
    ),
    breathing: false,
    flare: 0,
    heading: 0.2 * Math.cos(run * 2.4 + slot),
    over: hopping
      ? { fly: 0.8, hop }
      : { fly: flyer ? ease((run - 0.25) / 0.4) : 0 },
    scale: 1,
    shown: true,
  };
}

const near = (t: number, at: number, before: number): boolean =>
  t > at - before && t < at + 0.1;

function shot3(slot: number, t: number): Placed {
  const flight = t - shotStarts[2];
  return {
    at: new Vector3(
      (slot - 1.5) * 0.6,
      0.85 + 0.1 * Math.sin(t * 5 + slot),
      0.2 + 2.6 * flight - 0.25 * slot,
    ),
    breathing: near(t, vinesBurstAt, 0.4) || near(t, rubbleBurstAt, 0.45),
    flare: 0,
    heading: 0,
    over: { fly: 1 },
    scale: 1,
    shown: true,
  };
}

// The last shot: every dragon in a line down the path, flat out, each leaping into the portal and gone in a flash.
function shot4(slot: number, t: number, flyer: boolean): Placed {
  const run = t - shotStarts[3];
  const start = 4.6 - slot * 0.62;
  const pace = 5.2;
  const leapAt = (leapZ - start) / pace;
  const leap = Math.max(0, Math.min(1, (run - leapAt) / leapSeconds));
  const high = flyer ? 0.6 : 0;
  const at = new Vector3(
    0.45 * Math.sin(slot * 1.7 + run * 2) * (1 - ease(leap)),
    high,
    Math.min(leapZ, start + pace * run),
  );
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
      leap > 0 ? { fly: 1, hop: 0.35 + leap * 0.4 } : { fly: flyer ? 1 : 0 },
    scale: 1 - ease((leap - 0.7) / 0.3),
    shown: leap < 1,
  };
}

// Which shot is playing at `t` (1 to 4).
export const shotAt = (t: number): 1 | 2 | 3 | 4 =>
  t < shotStarts[1] ? 1 : t < shotStarts[2] ? 2 : t < shotStarts[3] ? 3 : 4;

// Where a dragon is at `t`: `index` is its place in the cast (its slot in the last shot), `flyer` whether it flies.
export function placeAt(
  id: DragonId,
  index: number,
  flyer: boolean,
  t: number,
): Placed {
  const shot = shotAt(t);
  if (shot === 4) return shot4(index, t, flyer);
  const slot = castOf[shot].indexOf(id);
  if (slot < 0) return hidden;
  return shot === 1
    ? shot1(slot, t)
    : shot === 2
      ? shot2(slot, t)
      : shot3(slot, t);
}
