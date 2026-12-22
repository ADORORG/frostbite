import { Vector3 } from "three";

import {
  ease,
  neutral,
  pawFL,
  pawFR,
  pawHL,
  pawHR,
  type Stance,
} from "../beast/stance.ts";
import type { Over } from "../cast/runner.ts";
import { great } from "./hazards.ts";
import { hidden, type Placed } from "./placed.ts";
import { portalZ } from "./set.ts";
import { finaleSeconds, titleStory } from "./story.ts";

// Blinky's part. He swoops in over the camera's shoulder as the great boulder comes down on the last of the others, charges, and blows it
// to bits; and, left behind on the path, he is bowled over by the title, looks it up and down, gives it a couple of swats, then notices
// someone is watching: he trots up, puts both paws on the screen, peers in, gives it one long lick, slides off, and is away into the
// portal. The times are seconds after the title comes in; the page (`page/opening.ts`) shakes the title when he hits it.
export const beats = {
  away: 7.15,
  curious: 0.95,
  leap: 7.8,
  lick: [5.15, 6.2],
  off: 6.75,
  paws: [3.8, 3.94],
  seen: 2.95,
  startled: 0.16,
  swats: [1.95, 2.45],
  trot: 3.15,
} as const;

// When he charges and when he fires (story time), and where the great boulder is hit.
export const chargeFrom = 10.5;
export const fireFrom = 10.74;
export const burstAt = great?.burst ?? 10.95;

// The way he comes: story time, then where (metres).
const flight: readonly (readonly [number, number, number, number])[] = [
  [9.95, -3.9, 4.2, -4.6],
  [10.25, -2.9, 3.1, -1.2],
  [10.48, -1.9, 1.9, 2.1],
  [10.66, -1.35, 1.45, 3.7],
  [10.95, -1.25, 1.42, 3.95],
  [11.1, -1.55, 1.6, 3.6],
  [11.5, -1.35, 1.2, 3.6],
  [11.9, -0.7, 0, 3.3],
  [12.3, -0.12, 0, 2.95],
];

function flown(story: number): Vector3 {
  const last = flight.length - 1;
  let k = 0;
  while (k < last - 1 && story > (flight[k + 1]?.[0] ?? 0)) k += 1;
  const key = (i: number) =>
    flight[Math.max(0, Math.min(last, i))] ?? ([0, 0, 0, 0] as const);
  const [before, from, to, after] = [
    key(k - 1),
    key(k),
    key(k + 1),
    key(k + 2),
  ];
  const span = Math.max(1e-3, to[0] - from[0]);
  const u = Math.max(0, Math.min(1, (story - from[0]) / span));
  const at = ([1, 2, 3] as const).map((axis) => {
    // Through every place without a stop, however unevenly they are timed.
    const m0 =
      ((to[axis] - before[axis]) / Math.max(1e-3, to[0] - before[0])) * span;
    const m1 =
      ((after[axis] - from[axis]) / Math.max(1e-3, after[0] - from[0])) * span;
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * from[axis] +
      (u3 - 2 * u2 + u) * m0 +
      (3 * u2 - 2 * u3) * to[axis] +
      (u3 - u2) * m1
    );
  });
  return new Vector3(at[0] ?? 0, Math.max(0, at[1] ?? 0), at[2] ?? 0);
}

const bell = (u: number): number =>
  Math.sin(Math.PI * Math.max(0, Math.min(1, u)));
const placed = (at: Vector3, heading: number, over: Over): Placed => ({
  ...hidden,
  at,
  heading,
  over,
  shown: true,
});

function rescue(story: number): Placed {
  const at = flown(story);
  const target = great?.through ?? at;
  // Turned to where he is going, then onto the boulder, then (landed) to the portal.
  const swoop = 0.35;
  const aimed = Math.atan2(target.x + 0.7 - at.x, target.z - at.z);
  const onto = ease((story - 10.42) / 0.2) * (1 - ease((story - 11.35) / 0.4));
  const kick = bell((story - burstAt) / 0.35);
  const grounded = ease((story - 11.8) / 0.12);
  const charge = ease((story - chargeFrom) / 0.2) * (story < fireFrom ? 1 : 0);
  const firing = story >= fireFrom && story < burstAt + 0.04;
  const pose = neutral();
  pose.jaw = firing ? 1 : 0.15 + 0.3 * charge;
  pose.neck = 0.35 * charge - 0.1 * (firing ? 1 : 0);
  pose.head = 0.25 * charge;
  pose.arch = 0.4 * charge;
  pose.wings = 1;
  pose.flap = 0.75 * Math.sin(story * 34);
  pose.ears = -0.8;
  pose.lids = -0.2;
  pose.tailLift = 0.4;
  for (const paw of pose.paws) {
    paw.free = 1;
    paw.y = 0.05;
    paw.pitch = 0.8;
  }
  const over: Over =
    grounded >= 1
      ? { fright: 0.35 * (1 - ease((story - 12) / 0.4)) }
      : {
          bank: -0.55 * bell((story - 9.95) / 0.65),
          fly: 1 - grounded,
          pitch: -0.5 * bell((story - 9.95) / 0.7) + 0.35 * charge + 0.6 * kick,
          pose: { stance: pose, weight: 1 - grounded },
        };
  return {
    ...placed(at, swoop * (1 - onto) * (1 - grounded) + aimed * onto, over),
    breathing: firing,
  };
}

// Up on his hind legs with his paws flat on the screen, `press` (0 to 1) hard against it; his face stays level, turned a little by `peer`.
function onGlass(press: number, peer: number, low: number): Stance {
  const s = neutral();
  s.rear = 1.02 * press;
  s.sink = 0.05 * press;
  s.neck = -0.5 * press;
  s.head = -0.42 * press;
  s.headYaw = 0.35 * peer;
  s.headRoll = -0.3 * peer;
  s.ears = 0.8;
  s.lids = -0.75;
  s.tailLift = -0.2;
  for (const index of [pawFL, pawFR]) {
    const paw = s.paws[index];
    if (paw === undefined) continue;
    paw.y = (0.6 - 0.22 * low) * press;
    paw.z = 0.13 * press;
    paw.x = 0.13 * press;
    paw.pitch = -1.45 * press;
  }
  for (const index of [pawHL, pawHR]) {
    const paw = s.paws[index];
    if (paw !== undefined) paw.z = 0.07 * press;
  }
  return s;
}

// Rearing up to bat at the title, one paw after the other.
function swatting(q: number): Stance {
  const s = neutral();
  const up =
    ease((q - beats.swats[0] + 0.32) / 0.26) *
    (1 - ease((q - beats.swats[1] - 0.12) / 0.25));
  s.rear = 1.1 * up;
  s.sink = 0.04 * up;
  s.neck = -0.25 * up;
  s.head = -0.05 * up;
  s.ears = 0.7;
  s.jaw = 0.25 * up;
  s.lids = -0.6;
  s.wings = 0.5 * up;
  s.flap = 0.3 * Math.sin(q * 20) * up;
  s.tailSwing = 0.8 * Math.sin(q * 12) * up;
  beats.swats.forEach((at, k) => {
    const hit = bell((q - at + 0.2) / 0.34);
    const paw = s.paws[k === 0 ? pawFR : pawFL];
    if (paw === undefined) return;
    paw.free = up;
    paw.z = 0.06 * up + 0.12 * hit;
    paw.y = -0.04 * up + 0.24 * hit;
    paw.x = -0.05 * hit;
    paw.pitch = -0.7 * hit;
    s.twist += (k === 0 ? 0.35 : -0.35) * hit;
    s.lift += 0.05 * hit;
  });
  for (const index of [pawHL, pawHR]) {
    const paw = s.paws[index];
    if (paw !== undefined) paw.z = 0.07 * up;
  }
  return s;
}

// Where he plays with the title, where he stands at the screen, and which way he faces (toward the camera).
const stage = new Vector3(-0.12, 0, 2.95);
export const atGlass = new Vector3(0, 0, 2.12);
const leapFrom = portalZ - 2.3;

function play(q: number): Placed {
  if (q < beats.trot) {
    // Knocked back by the title, round in the air to face it; then its head on one side, and the other.
    const jump = (q - beats.startled) / 0.6;
    const round = Math.PI * ease(jump);
    const at = stage.clone();
    at.z += 0.35 * ease(jump);
    at.y = 0.42 * bell(jump);
    const look = neutral();
    const up = ease((q - 0.7) / 0.35) * (1 - ease((q - beats.seen) / 0.2));
    const seen = ease((q - beats.seen) / 0.18);
    look.neck = 0.42 * up;
    look.head = 0.42 * up;
    look.headRoll =
      0.42 * ease((q - beats.curious) / 0.2) -
      0.84 * ease((q - 1.32) / 0.2) +
      0.42 * ease((q - 1.62) / 0.15) +
      0.3 * seen;
    look.ears = 0.8 * Math.max(up, seen);
    look.lids = -0.7 * Math.max(up, seen);
    look.tailSwing = 0.5 * Math.sin(q * 9) * up;
    const swat =
      ease((q - 1.63) / 0.15) * (1 - ease((q - beats.swats[1] - 0.35) / 0.2));
    return placed(at, round, {
      ...(jump > 0 && jump < 1 ? { fly: 0.8, hop: jump } : {}),
      fright: 1 - ease((q - 0.75) / 0.4),
      pose:
        swat > 0
          ? { stance: swatting(q), weight: swat }
          : { stance: look, weight: ease((q - 0.7) / 0.15) },
    });
  }
  if (q < beats.off) {
    const run = Math.min(1, (q - beats.trot) / (beats.paws[0] - beats.trot));
    const from = stage.clone();
    from.z += 0.35;
    const at = from.lerp(atGlass, run * run * (3 - 2 * run));
    const press = ease((q - beats.paws[0] + 0.2) / 0.22);
    // Side to side, trying to see who is in there; still while he licks; then his paws squeak down the screen.
    const licking = ease((q - beats.lick[0] + 0.12) / 0.15);
    const peer =
      Math.sin((q - beats.paws[1]) * 4.4) * press * (1 - licking) * 0.9;
    const slide = ease((q - beats.lick[1] - 0.12) / 0.42);
    const lick = (q - beats.lick[0]) / (beats.lick[1] - beats.lick[0]);
    const s = onGlass(press, peer, slide);
    const long = ease(lick / 0.16) * (1 - ease((lick - 0.93) / 0.14));
    // The lick goes from the bottom to the top: the whole head goes with it.
    s.neck += (-0.4 + 0.75 * ease(lick)) * long;
    s.head += (-0.1 + 0.55 * ease(lick)) * long;
    s.jaw = 0.9 * long + 0.35 * press * (1 - licking);
    s.lids = 0.55 * long - 0.75 * (1 - long);
    s.sink += 0.07 * slide;
    s.tailSwing = 0.9 * Math.sin(q * 13) * press;
    return placed(at, Math.PI, {
      pose: { stance: s, weight: press },
      ...(long > 0
        ? { tongue: { bend: -0.4 + 1.5 * ease(lick), out: long } }
        : {}),
    });
  }
  // Down, a last look over his shoulder, and away: a run at the portal and in.
  const round = Math.PI * (1 - ease((q - beats.off - 0.08) / 0.36));
  const run = Math.max(0, q - beats.away);
  const drop = 1 - ease((q - beats.off) / 0.2);
  const long = leapFrom - atGlass.z;
  const share = Math.min(1, run / (beats.leap - beats.away));
  const leap = Math.max(0, Math.min(1, (q - beats.leap) / 0.55));
  const at = atGlass.clone();
  at.z += long * share * share * (1.6 - 0.6 * share);
  if (leap > 0) {
    at.z = leapFrom + (portalZ - leapFrom + 0.3) * leap;
    at.y = 1.25 * Math.sin(leap * Math.PI * 0.62);
  }
  return {
    ...placed(at, round, {
      ...(leap > 0 ? { fly: 1, hop: 0.35 + leap * 0.4 } : {}),
      pose: { stance: onGlass(drop, 0, 1), weight: drop },
    }),
    flare:
      leap < 1
        ? ease((leap - 0.7) / 0.3)
        : Math.exp(-(q - beats.leap - 0.55) * 3),
    scale: 1 - ease((leap - 0.7) / 0.3),
    shown: leap < 1,
  };
}

export function blinkyAt(story: number): Placed {
  const q = story - titleStory;
  if (story < (flight[0]?.[0] ?? 0) || q > finaleSeconds) return hidden;
  return q < 0 ? rescue(story) : play(q);
}
