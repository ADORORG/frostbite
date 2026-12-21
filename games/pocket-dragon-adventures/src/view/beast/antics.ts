import type { Vector3 } from "three";

import { ease, neutral, pawFL, pawFR, type Stance } from "./stance.ts";

// The dragon's own idles, played between the official ones while it waits: it drops into a play bow and bounces, growls low with its
// ears back, rears up and breathes fire at the vault, chases a butterfly round its head and swats at it, makes its cutest face, and
// spins round after its own tail. Each is a stance at its time t (0 to 1); the idling clock eases it in and out.
export type Antic =
  "play" | "growl" | "breathe" | "butterfly" | "cute" | "chase";

export const anticSeconds: Readonly<Record<Antic, number>> = {
  breathe: 2.6,
  butterfly: 4,
  chase: 3,
  cute: 2.4,
  growl: 2,
  play: 2.4,
};

// When, in the breathe idle, the fire comes out (as a share of its time).
export const breatheFrom = 0.32;
export const breatheTo = 0.74;

const wave = (t: number, times: number): number =>
  Math.sin(t * Math.PI * 2 * times);

function frontPaws(s: Stance, set: (paw: Stance["paws"][number]) => void) {
  for (const index of [pawFL, pawFR]) {
    const paw = s.paws[index];
    if (paw !== undefined) set(paw);
  }
}

function play(t: number): Stance {
  const s = neutral();
  const bow = ease(t / 0.15);
  const bounce = Math.max(0, wave(t, 4)) * ease((t - 0.25) / 0.1);
  s.rear = -0.32 * bow;
  s.sink = 0.03 * bow;
  s.arch = 0.35 * bow;
  s.neck = 0.25 * bow;
  s.head = 0.2;
  s.jaw = 0.35;
  s.ears = 1;
  s.lids = -0.4;
  s.tailLift = 0.7;
  s.tailSwing = 0.7 * wave(t, 6);
  s.lift = 0.07 * bounce;
  s.wings = 0.3 + 0.3 * bounce;
  frontPaws(s, (paw) => {
    paw.free = bounce;
    paw.y = 0.04 * bounce;
    paw.z = 0.06 * bow;
  });
  return s;
}

function growl(t: number, time: number): Stance {
  const s = neutral();
  const low = ease(t / 0.2);
  const shudder = Math.sin(time * 47) * 0.04;
  s.sink = 0.05 * low;
  s.rear = -0.1 * low;
  s.neck = -0.35 * low;
  s.head = 0.22 * low;
  s.jaw = (0.4 + shudder * 2) * low;
  s.lids = 0.45 * low;
  s.ears = -1 * low;
  s.shift = shudder * low;
  s.tailLift = 0.5 * low;
  s.tailSwing = 0.15 * wave(t, 3);
  s.wings = 0.45 * low;
  return s;
}

function breathe(t: number): Stance {
  const s = neutral();
  const up = ease(t / 0.25);
  const open = ease((t - breatheFrom + 0.06) / 0.06);
  const shut = 1 - ease((t - breatheTo) / 0.1);
  s.rear = 0.42 * up;
  s.neck = 0.55 * up;
  s.head = 0.6 * up;
  s.breath = t < breatheFrom ? up : -1 * open;
  s.jaw = open * shut;
  s.wings = 0.9 * up;
  s.flap = 0.25 * up * wave(t, 3);
  s.tailLift = 0.4 * up;
  s.ears = -0.6 * up;
  s.lids = 0.3 * open * shut;
  frontPaws(s, (paw) => {
    paw.free = up;
    paw.z = 0.08 * up;
    paw.y = -0.05 * up;
  });
  return s;
}

// Where the butterfly flutters, round the dragon's head (in the dragon's own frame, metres of the model, before the hero's size).
export function butterflyAt(t: number, out: Vector3): Vector3 {
  return out.set(
    0.32 * wave(t, 1.5),
    0.5 + 0.12 * wave(t, 3.5),
    0.42 + 0.12 * Math.cos(t * Math.PI * 2 * 1.5),
  );
}

function butterfly(t: number): Stance {
  const s = neutral();
  // The head follows it; twice the dragon rears up and swats at it with both paws.
  s.headYaw = 0.75 * wave(t, 1.5);
  s.head = 0.35 + 0.15 * wave(t, 3.5);
  s.neck = 0.25;
  s.ears = 1;
  s.lids = -0.5;
  s.jaw = 0.2;
  s.tailSwing = 0.4 * wave(t, 2);
  s.tailLift = 0.4;
  const swat = Math.max(
    Math.max(0, Math.sin(((t - 0.45) / 0.15) * Math.PI)) * (t > 0.45 ? 1 : 0),
    Math.max(0, Math.sin(((t - 0.72) / 0.15) * Math.PI)) * (t > 0.72 ? 1 : 0),
  );
  s.rear = 0.65 * swat;
  s.wings = 0.3 + 0.5 * swat;
  frontPaws(s, (paw) => {
    paw.free = swat;
    paw.y = 0.06 * swat;
    paw.z = 0.14 * swat;
    paw.pitch = 0.8 * swat;
  });
  return s;
}

function cute(t: number): Stance {
  const s = neutral();
  const on = ease(t / 0.2);
  s.rear = 0.75 * on;
  s.sink = 0.04 * on;
  s.neck = -0.2 * on;
  s.head = 0.15 * on;
  s.headRoll = 0.38 * on * (0.8 + 0.2 * wave(t, 1));
  s.lids = -0.9 * on;
  s.ears = 1;
  s.jaw = 0.12 * on;
  s.tailSwing = 0.5 * wave(t, 4);
  s.tailCurl = 0.6;
  frontPaws(s, (paw) => {
    paw.free = on;
    paw.z = 0.05 * on;
    paw.y = -0.02 * on;
    paw.x = -0.03 * on;
  });
  return s;
}

function chase(t: number, time: number): Stance {
  const s = neutral();
  // Its turning round is the whole dragon's (`anticTurn`); here it leans into the turn and looks back at its tail.
  s.lean = 0.3 * Math.sin(Math.PI * t);
  s.headYaw = -0.7 * Math.sin(Math.PI * t);
  s.neck = -0.1;
  s.ears = 0.6;
  s.jaw = 0.3;
  s.tailSwing = 0.9 * Math.sin(Math.PI * t);
  s.tailLift = 0.5;
  s.paws.forEach((paw, index) => {
    const step = Math.max(0, Math.sin(time * 18 + (index * Math.PI) / 2));
    paw.free = step * Math.sin(Math.PI * t);
    paw.y = 0.04 * step * Math.sin(Math.PI * t);
  });
  return s;
}

// How far round the whole dragon has turned in an antic (radians): two turns after its tail, fastest in the middle; none for the rest.
export const anticTurn = (name: Antic, t: number): number =>
  name === "chase" ? ease(t) * Math.PI * 4 : 0;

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
