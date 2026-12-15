import type { Acted } from "./acts.ts";
import { sitStance } from "./acts.ts";
import {
  ease,
  envelope,
  neutral,
  pawFL,
  pawFR,
  pawHL,
  type Stance,
} from "./stance.ts";

// What the dragon does when left standing: nine little turns, played in order and round again, with a pause between. It turns to look at
// the player; licks a paw and scratches behind an ear; bows to play and pounces; growls; puffs a little fire at the ceiling; chases a
// butterfly and swats at it; sits and makes a cute face; stretches with a big yawn; and spins round after its own tail.
export const idleNames = [
  "look",
  "groom",
  "play",
  "growl",
  "puff",
  "butterfly",
  "cute",
  "stretch",
  "chase",
] as const;
export type Idle = (typeof idleNames)[number];

// How long each lasts, in seconds.
export const idleSeconds: Readonly<Record<Idle, number>> = {
  butterfly: 4.6,
  chase: 3.4,
  cute: 3.6,
  groom: 5.2,
  growl: 3,
  look: 3,
  play: 3.4,
  puff: 3,
  stretch: 3.6,
};
// The pause between one and the next, and how long it stands before the first.
export const idleGap = 1.3;
export const idleAfter = 2.4;

// Where the butterfly flutters at time t of its idle, in the dragon's frame (metres on the grown dragon): round and round its head.
export function butterflyAt(t: number): {
  readonly x: number;
  readonly y: number;
  readonly z: number;
} {
  const a = t * Math.PI * 2 * 1.2;
  return {
    x: Math.sin(a) * 0.32,
    y: 0.78 + 0.08 * Math.sin(t * 23) + 0.1 * Math.sin(a * 0.5),
    z: 0.42 + Math.cos(a) * 0.22,
  };
}

function look(t: number, toward: number): Stance {
  const s = neutral();
  const on = envelope(t, 0.2, 0.25);
  s.headYaw = Math.max(-1.1, Math.min(1.1, toward)) * on;
  s.neck = 0.1 * on;
  s.headRoll = 0.28 * Math.sin(Math.PI * ease((t - 0.3) / 0.5)) * on;
  s.lids = -0.35 * on;
  s.ears = 0.6 * on;
  s.twist = 0.25 * Math.max(-1, Math.min(1, toward)) * on;
  return s;
}

function groom(t: number, time: number): Stance {
  const s = sitStance();
  const licking = 1 - ease((t - 0.45) / 0.1);
  const scratching = ease((t - 0.5) / 0.08) * (1 - ease((t - 0.92) / 0.08));
  const paw = s.paws[pawFR];
  if (paw !== undefined) {
    paw.free = licking;
    paw.z = 0.16 * licking;
    paw.y = 0.2 * licking;
    paw.x = -0.05 * licking;
  }
  s.neck += -0.25 * licking;
  s.head += -0.25 * licking + 0.05 * Math.sin(time * 14) * licking;
  s.jaw = (0.25 + 0.15 * Math.sin(time * 14)) * licking;
  s.lids = 1;
  const hind = s.paws[pawHL];
  if (hind !== undefined) {
    hind.free = scratching;
    hind.y = (0.2 + 0.025 * Math.sin(time * 38)) * scratching;
    hind.z = 0.13 * scratching;
    hind.x = 0.05 * scratching;
  }
  s.headRoll = 0.35 * scratching;
  s.headYaw = 0.3 * scratching;
  s.lean = -0.12 * scratching;
  s.ears = -0.2;
  return s;
}

function play(t: number, time: number): Stance {
  const s = neutral();
  const bow = envelope(t, 0.15, 0.3) * (1 - ease((t - 0.55) / 0.1));
  const pounce = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.6) / 0.25)));
  s.rear = -0.38 * bow + 0.3 * pounce;
  s.sink = 0.02 * bow;
  s.lift = 0.12 * pounce;
  s.head = 0.3 * bow;
  s.ears = 0.9;
  s.lids = -0.4;
  s.jaw = 0.3 * bow;
  s.tailLift = 0.7 * bow;
  s.tailSwing = 1.1 * Math.sin(time * 13) * bow;
  for (const index of [pawFL, pawFR]) {
    const paw = s.paws[index];
    if (paw === undefined) continue;
    paw.z = 0.1 * bow;
    paw.free = pounce;
    paw.y = 0.06 * pounce;
  }
  return s;
}

function growl(t: number, time: number): Stance {
  const s = neutral();
  s.sink = 0.04;
  s.rear = -0.14;
  s.neck = -0.25;
  s.head = 0.22;
  s.jaw = 0.22 + 0.06 * Math.sin(time * 45) * Math.sin(Math.PI * t);
  s.lids = 0.55;
  s.ears = -1;
  s.wings = 0.75;
  s.tailSwing = 0.8 * Math.sin(time * 9);
  s.tailLift = 0.25;
  return s;
}

function puff(t: number): Stance {
  const s = neutral();
  const up = envelope(t, 0.25, 0.25);
  const open = envelope((t - 0.3) / 0.45, 0.2, 0.3);
  s.rear = 0.28 * up;
  s.neck = 0.45 * up;
  s.head = 0.35 * up;
  s.jaw = open;
  s.lids = 0.3 + 0.5 * open;
  s.wings = 0.4 + 0.4 * open;
  s.ears = -0.5 * open;
  return s;
}

function butterfly(t: number): Stance {
  const s = sitStance();
  const at = butterflyAt(t);
  const head = { x: 0, y: 0.75, z: 0.3 };
  s.headYaw = Math.atan2(at.x - head.x, at.z - head.z) * 0.85;
  s.head +=
    Math.atan2(at.y - head.y, Math.hypot(at.x - head.x, at.z - head.z)) * 0.7;
  s.lids = -0.55;
  s.ears = 0.9;
  const swat = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.72) / 0.22)));
  s.rear += 0.45 * swat;
  const paw = s.paws[at.x > 0 ? pawFL : pawFR];
  if (paw !== undefined) {
    paw.free = swat;
    paw.y = 0.3 * swat;
    paw.z = 0.14 * swat;
  }
  s.tailSwing = 0.5 * Math.sin(t * 20);
  return s;
}

function cute(t: number, time: number): Stance {
  const s = sitStance();
  const on = envelope(t, 0.2, 0.2);
  s.headRoll = 0.38 * on;
  s.head += 0.08 * on;
  const blink = Math.max(0, 1 - Math.abs(t - 0.55) / 0.07);
  s.lids = -0.7 * on * (1 - blink) + blink;
  s.jaw = 0.12 * on;
  s.ears = 0.5;
  s.tailSwing = 0.4 * Math.sin(time * 4);
  s.tailCurl = 0.9;
  return s;
}

function stretch(t: number, time: number): Stance {
  const s = neutral();
  const bow = envelope(t, 0.2, 0.3) * (1 - ease((t - 0.7) / 0.1));
  s.rear = -0.42 * bow;
  s.head = 0.45 * bow;
  s.tailLift = 0.6 * bow;
  for (const index of [pawFL, pawFR]) {
    const paw = s.paws[index];
    if (paw !== undefined) paw.z = 0.14 * bow;
  }
  const yawn = envelope((t - 0.22) / 0.4, 0.25, 0.35);
  s.jaw = yawn;
  s.lids = Math.max(0.2, yawn);
  s.ears = -0.6 * yawn;
  const shake = envelope((t - 0.75) / 0.25, 0.15, 0.4);
  s.headRoll = 0.4 * Math.sin(time * 40) * shake;
  s.lean = 0.12 * Math.sin(time * 40 + 1) * shake;
  return s;
}

function chase(t: number, time: number): Stance {
  const s = neutral();
  const on = envelope(t, 0.12, 0.15);
  s.spin = -ease(t) * Math.PI * 2;
  s.twist = -0.55 * on;
  s.headYaw = -0.7 * on;
  s.tailSwing = 1.4 * on;
  s.ears = 0.7;
  s.lids = -0.4;
  s.paws.forEach((paw, i) => {
    paw.y = 0.04 * Math.max(0, Math.sin(time * 16 + i * Math.PI * 0.5)) * on;
  });
  return s;
}

// The idle stance at time t (0 to 1) of its run; `toward` is how far round the player's eye is from the way the dragon faces.
export function idled(
  idle: Idle,
  t: number,
  time: number,
  toward: number,
): Acted {
  const weight = envelope(t, 0.12, 0.15);
  switch (idle) {
    case "look":
      return { stance: look(t, toward), weight: 1 };
    case "groom":
      return { stance: groom(t, time), weight };
    case "play":
      return { stance: play(t, time), weight };
    case "growl":
      return { stance: growl(t, time), weight };
    case "puff":
      return { stance: puff(t), weight };
    case "butterfly":
      return { stance: butterfly(t), weight };
    case "cute":
      return { stance: cute(t, time), weight };
    case "stretch":
      return { stance: stretch(t, time), weight };
    case "chase":
      return { stance: chase(t, time), weight: 1 };
  }
}
