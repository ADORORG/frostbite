import type { Vector3 } from "three";

import { breathe, growl, play } from "./bold.ts";
import { arrive, frontPaws, hump, wave } from "./shapes.ts";
import { ease, neutral, type Stance } from "./stance.ts";

// The dragon's own idles, played between the official ones while it waits: it drops into a play bow, wiggles and bounces, growls low
// with its ears back, rears up and breathes fire at the vault, chases a butterfly round its head and bats at it, makes its cutest face,
// and spins round after its own tail till it is dizzy. Each is a stance at its time t (0 to 1), told as a body tells it: a wind-up the
// other way first, the move with its parts coming one after another, a little too far, and a settling back; the idling clock eases it in
// and out, and the dragon's follow-through (`flow.ts`) carries it on from there.
export type Antic =
  "play" | "growl" | "breathe" | "butterfly" | "cute" | "chase";

export const anticSeconds: Readonly<Record<Antic, number>> = {
  breathe: 3.1,
  butterfly: 4.6,
  chase: 4,
  cute: 3.4,
  growl: 2.8,
  play: 3.4,
};

// Where the butterfly flutters, round the dragon's head (in the dragon's own frame, metres of the model, before the hero's size).
export function butterflyAt(t: number, out: Vector3): Vector3 {
  return out.set(
    0.32 * wave(t, 1.5),
    0.5 + 0.12 * wave(t, 3.5),
    0.42 + 0.12 * Math.cos(t * Math.PI * 2 * 1.5),
  );
}

// When it bats at the butterfly: with its right paw, with its left, then up on its haunches with both.
const bats = [
  { from: 0.3, long: 0.13, paws: [0, 1] },
  { from: 0.5, long: 0.13, paws: [1, 0] },
  { from: 0.7, long: 0.18, paws: [1, 0.85] },
] as const;

function butterfly(t: number): Stance {
  const s = neutral();
  const on = ease(t / 0.12) * (1 - ease((t - 0.92) / 0.08));
  // Its head follows the butterfly a little late, its shoulders later; its weight goes to that side.
  const seen = wave(t - 0.012, 1.5);
  const behind = wave(t - 0.05, 1.5);
  const bob = wave(t - 0.01, 3.5);
  let crouch = 0;
  let swat = 0;
  const reached = [0, 0];
  for (const bat of bats) {
    crouch += hump(t, bat.from - 0.09, bat.from + 0.035);
    const now = hump(t, bat.from, bat.from + bat.long);
    swat = Math.max(swat, now);
    bat.paws.forEach((share, side) => {
      reached[side] = Math.max(reached[side] ?? 0, share * now);
    });
  }
  s.headYaw = 0.75 * seen * on;
  s.head = (0.35 + 0.15 * bob) * on - 0.12 * crouch;
  s.headRoll = -0.14 * behind * on;
  s.neck = 0.25 * on - 0.2 * crouch + 0.2 * swat;
  s.twist = 0.2 * behind * on;
  s.lean = -0.06 * behind * on;
  s.shift = 0.012 * behind * on;
  s.ears = on - 0.6 * swat;
  s.lids = -0.5 * on;
  s.jaw = 0.12 * on + 0.35 * swat;
  s.sink = 0.028 * crouch;
  s.rear = 0.6 * swat - 0.08 * crouch;
  s.tailSwing = (0.45 * wave(t - 0.08, 2) + 0.5 * crouch * wave(t, 9)) * on;
  s.tailLift = 0.4 * on;
  s.wings = 0.25 * on + 0.6 * swat;
  s.flap = 0.3 * swat * wave(t, 12);
  frontPaws(s, (paw, side) => {
    const now = reached[side] ?? 0;
    // The one that stays down still lifts with the body as it rears.
    paw.free = Math.max(now, swat > 0.35 ? (swat - 0.35) / 0.65 : 0);
    paw.y = 0.09 * now;
    paw.z = 0.15 * now;
    paw.x = -0.03 * now;
    paw.pitch = 0.9 * now;
  });
  return s;
}

function cute(t: number): Stance {
  const s = neutral();
  const down = ease((t - 0.88) / 0.12);
  const on = arrive(t, 0.05, 0.24) * (1 - down);
  // Its head tips one way, thinks about it, and tips the other; its paws knead the air.
  const tip = arrive(t, 0.14, 0.18) - 2 * arrive(t, 0.5, 0.18);
  const sway = wave(t, 1.6);
  s.rear = 0.75 * on - 0.12 * hump(t, 0, 0.14);
  s.sink = 0.04 * on + 0.008 * wave(t, 3) * on;
  s.lean = 0.035 * sway * on;
  // Its face stays turned to whoever is watching, however far back it sits up.
  s.neck = -0.4 * on + 0.03 * wave(t, 3) * on;
  s.head = -0.22 * on;
  s.headRoll = 0.36 * tip * (1 - down);
  s.headYaw = -0.12 * tip * (1 - down);
  s.lids = -0.9 * on + 1.5 * hump(t, 0.4, 0.5) + 1.5 * hump(t, 0.76, 0.84);
  s.ears = 0.85 * on + 0.25 * wave(t, 3) * on;
  s.jaw = 0.12 * on;
  s.tailSwing = 0.55 * wave(t, 3.4) * on;
  s.tailCurl = 0.6 * on;
  s.wings = 0.12 * on + 0.08 * wave(t, 1.6) * on;
  frontPaws(s, (paw, side) => {
    const knead = side === 0 ? wave(t, 3) : -wave(t, 3);
    paw.free = Math.max(0, Math.min(1, on));
    paw.z = (0.05 + 0.012 * knead) * on;
    paw.y = (-0.02 + 0.02 * knead) * on;
    paw.x = -0.03 * on;
    paw.pitch = (0.3 + 0.25 * knead) * on;
  });
  return s;
}

// When its spin after its tail begins and ends; after that it is dizzy.
const spinFrom = 0.1;
const spinTo = 0.76;

function chase(t: number, time: number): Stance {
  const s = neutral();
  // It spots its tail, crouches, and goes round after it (its turning round is the whole dragon's, `anticTurn`), leaning in; stops, and
  // sways on its paws till its head stops going round.
  const spot = hump(t, 0, 0.16);
  const run = ease((t - 0.06) / 0.14) * (1 - ease((t - 0.7) / 0.1));
  const since = Math.max(0, t - spinTo);
  const dizzy = since > 0 ? Math.exp(-since * 9) * ease(since / 0.03) : 0;
  const reel = Math.sin(since * 46);
  const reelLate = Math.sin(since * 46 - 1.1);
  s.lean = 0.3 * run - 0.1 * dizzy * reelLate;
  s.sink = 0.03 * spot + 0.02 * run;
  s.shift = 0.03 * dizzy * reelLate;
  s.headYaw = -0.8 * Math.max(run, spot) + 0.15 * dizzy * reel;
  s.headRoll = 0.12 * run + 0.42 * dizzy * reel;
  s.twist = -0.3 * run;
  s.neck = -0.1 * run - 0.12 * dizzy;
  s.head = 0.12 * dizzy * reelLate;
  s.ears = 0.6 * run + 0.5 * spot - 0.7 * dizzy;
  s.jaw = 0.32 * run + 0.25 * dizzy;
  s.lids = -0.3 * run + 0.55 * dizzy;
  s.tailSwing = 0.95 * run + 0.4 * dizzy * reel;
  s.tailLift = 0.5 * run;
  s.wings = 0.35 * run + 0.4 * dizzy;
  s.paws.forEach((paw, index) => {
    const step = Math.max(0, Math.sin(time * 18 + (index * Math.PI) / 2));
    paw.free = step * run;
    paw.y = 0.045 * step * run;
    // Its paws spread to stop it falling over.
    paw.x = 0.022 * dizzy;
  });
  return s;
}

// How far round the whole dragon has turned in an antic (radians): two turns after its tail, fastest in the middle, a touch too far and
// back; none for the rest.
export const anticTurn = (name: Antic, t: number): number =>
  name === "chase"
    ? ease((t - spinFrom) / (spinTo - spinFrom)) * Math.PI * 4 +
      0.22 * hump(t, spinTo - 0.03, spinTo + 0.12)
    : 0;

export function antic(name: Antic, t: number, time: number): Stance {
  switch (name) {
    case "play":
      return play(t);
    case "growl":
      return growl(t, time);
    case "breathe":
      return breathe(t);
    case "butterfly":
      return butterfly(t);
    case "cute":
      return cute(t);
    case "chase":
      return chase(t, time);
  }
}
