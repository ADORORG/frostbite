import {
  ease,
  envelope,
  neutral,
  pawFL,
  pawFR,
  pawHL,
  pawHR,
  type Stance,
} from "./stance.ts";

// The actions laid over the gait, each a stance at its time t (0 to 1) and how strongly it shows then, eased in and out so nothing snaps.
export type Action =
  | "none"
  | "fire"
  | "roll"
  | "hop"
  | "reach"
  | "hurt"
  | "cheer"
  | "sit"
  | "land"
  | "super"
  | "faint"
  | "fly";

export interface Acted {
  readonly stance: Stance;
  readonly weight: number;
}

// Up on its hind legs, sitting back on its haunches, head kept level, front paws lifted in front of the chest.
function upright(stance: Stance, amount: number, armsOut = 0): Stance {
  stance.rear = 1.12 * amount;
  stance.sink = 0.05 * amount;
  stance.neck = -0.55 * amount;
  stance.head = -0.42 * amount;
  stance.tailLift = -0.25 * amount;
  for (const index of [pawFL, pawFR]) {
    const paw = stance.paws[index];
    if (paw === undefined) continue;
    paw.free = amount;
    paw.z = 0.1 * amount;
    paw.y = -0.09 * amount;
    paw.x = armsOut * 0.11;
  }
  for (const index of [pawHL, pawHR]) {
    const paw = stance.paws[index];
    if (paw !== undefined) paw.z = 0.07 * amount;
  }
  return stance;
}

function fire(t: number): Acted {
  const s = neutral();
  s.rear = -0.06;
  s.neck = 0.12;
  s.head = 0.08;
  s.jaw = 1;
  s.lids = 0.45;
  s.ears = -0.8;
  s.wings = 0.9;
  s.tailLift = 0.35;
  s.sink = 0.02;
  const fl = s.paws[pawFL];
  const fr = s.paws[pawFR];
  if (fl !== undefined && fr !== undefined) {
    fl.x = 0.02;
    fr.x = 0.02;
    fl.z = 0.04;
    fr.z = 0.04;
  }
  return { stance: s, weight: envelope(t, 0.12, 0.15) };
}

function roll(t: number): Acted {
  const s = neutral();
  s.flip = t * Math.PI * 2;
  s.lift = 0.06 * Math.sin(Math.PI * t);
  s.arch = -1.1;
  s.neck = -0.8;
  s.head = -0.5;
  s.tailCurl = 1.4;
  s.wings = 0;
  s.lids = 0.9;
  s.ears = -1;
  for (const paw of s.paws) {
    paw.free = 1;
    paw.y = 0.13;
  }
  return { stance: s, weight: envelope(t, 0.1, 0.12) };
}

function hop(t: number): Acted {
  const s = neutral();
  const crouch = Math.max(0, 1 - t / 0.18) * ease(t / 0.06);
  const air = ease((t - 0.18) / 0.12) * (1 - ease((t - 0.8) / 0.15));
  s.sink = 0.07 * crouch;
  s.rear = 0.25 * air - 0.05 * crouch;
  s.wings = 0.4 + 0.6 * air;
  s.flap = air * 0.6 * Math.sin(t * Math.PI * 6);
  s.tailLift = 0.5 * air;
  s.ears = -0.6 * air;
  for (const paw of s.paws) {
    paw.free = air;
    paw.y = 0.05 * air;
    paw.pitch = 0.6 * air;
  }
  return { stance: s, weight: 1 };
}

function reach(t: number): Acted {
  const s = upright(neutral(), ease(t / 0.3));
  const paw = s.paws[pawFL];
  const out = ease((t - 0.25) / 0.3);
  if (paw !== undefined) {
    paw.z += 0.12 * out;
    paw.y += 0.1 * out;
    paw.x = -0.03 * out;
  }
  s.lids = -0.5 * out;
  s.ears = 0.6 * out;
  return { stance: s, weight: envelope(t, 0.15, 0.25) };
}

function hurt(t: number): Acted {
  const s = neutral();
  const jolt = Math.sin(Math.PI * Math.min(1, t * 1.6));
  s.rear = 0.18 * jolt;
  s.sink = 0.03 * jolt;
  s.neck = -0.25 * jolt;
  s.headRoll = 0.25 * jolt;
  s.lids = 1;
  s.ears = -1;
  s.jaw = 0.35 * jolt;
  s.wings = 0.1;
  s.tailCurl = 0.6 * jolt;
  return { stance: s, weight: envelope(t, 0.06, 0.4) };
}

function cheer(time: number): Acted {
  const s = upright(neutral(), 1, 0.4);
  const beat = Math.sin(time * 9);
  s.lift = 0.03 * Math.max(0, beat);
  s.jaw = 0.55;
  s.lids = -0.4;
  s.ears = 0.8;
  s.wings = 1;
  s.flap = 0.35 * Math.sin(time * 12);
  s.tailSwing = 1.2 * Math.sin(time * 10);
  const fl = s.paws[pawFL];
  const fr = s.paws[pawFR];
  if (fl !== undefined && fr !== undefined) {
    fl.y += 0.12 + 0.06 * beat;
    fr.y += 0.12 - 0.06 * beat;
  }
  return { stance: s, weight: 1 };
}

// Sitting like a cat: haunches down, front legs straight, tail round its paws.
// Spent: it sinks down onto its belly, rolls a little onto its side, lays its head on the ground, its tail curling round and its ears
// going back, and last of all its eyes close.
function faint(t: number): Acted {
  const s = neutral();
  const down = ease(t / 0.45);
  const over = ease((t - 0.3) / 0.45);
  s.sink = 0.17 * down;
  s.lean = 0.32 * over;
  s.neck = -0.45 * down;
  s.head = -0.35 * down;
  s.headRoll = 0.3 * over;
  s.tailLift = -0.45 * down;
  s.tailCurl = 0.75 * over;
  s.ears = -0.7 * down;
  s.lids = ease((t - 0.55) / 0.35);
  for (const index of [pawFL, pawFR]) {
    const paw = s.paws[index];
    if (paw !== undefined) paw.z = 0.07 * down;
  }
  return { stance: s, weight: 1 };
}

// Flying: wings wide and beating hard, paws tucked under, tail streaming.
function fly(time: number): Acted {
  const s = neutral();
  const beat = Math.sin(time * 15);
  s.wings = 1;
  s.flap = 0.95 * beat;
  s.rear = 0.12;
  s.lift = 0.04 * beat;
  s.neck = 0.15;
  s.ears = -0.7;
  s.tailLift = 0.45;
  s.tailSwing = 0.2 * Math.sin(time * 4);
  for (const paw of s.paws) {
    paw.free = 1;
    paw.y = 0.06;
    paw.pitch = 0.9;
  }
  return { stance: s, weight: 1 };
}

export function sitStance(): Stance {
  const s = neutral();
  s.rear = 0.58;
  s.sink = 0.07;
  s.neck = -0.28;
  s.head = -0.22;
  s.tailCurl = 0.7;
  s.tailLift = -0.3;
  for (const index of [pawHL, pawHR]) {
    const paw = s.paws[index];
    if (paw !== undefined) paw.z = 0.09;
  }
  return s;
}

// The beam-in's landing: standing tall in the light with paws out (t to 0.55), touching down and crouching (to 0.75), then dropping onto
// all fours and giving itself a shake.
function land(t: number): Acted {
  const tall = 1 - ease((t - 0.55) / 0.3);
  const s = upright(neutral(), tall, 0.9 * (1 - ease((t - 0.5) / 0.2)));
  const touch = envelope((t - 0.55) / 0.35, 0.3, 0.5);
  s.sink += 0.06 * touch;
  s.lift = 0.22 * (1 - ease((t - 0.35) / 0.25));
  s.wings = 0.5 + 0.5 * tall;
  s.lids = -0.3;
  s.ears = 0.4;
  const shake = envelope((t - 0.78) / 0.22, 0.2, 0.4);
  s.headRoll = 0.35 * Math.sin(t * 60) * shake;
  s.lean += 0.12 * Math.sin(t * 60) * shake;
  return { stance: s, weight: t >= 1 ? 0 : 1 };
}

// The supercharged move: rearing up, wings spread wide with a roar, then slamming down onto the front paws.
function charged(t: number): Acted {
  const up = ease(t / 0.35) * (1 - ease((t - 0.5) / 0.12));
  const s = upright(neutral(), up, 0.6);
  s.wings = 0.4 + 0.6 * ease(t / 0.3);
  s.flap = 0.3 * Math.sin(t * 30) * up;
  s.jaw = up;
  s.ears = -0.7;
  s.lids = -0.2;
  const slam = envelope((t - 0.5) / 0.5, 0.1, 0.8);
  s.sink += 0.06 * slam;
  s.rear -= 0.12 * slam;
  return { stance: s, weight: envelope(t, 0.08, 0.25) };
}

export function acted(action: Action, t: number, time: number): Acted {
  switch (action) {
    case "fire":
      return fire(t);
    case "roll":
      return roll(t);
    case "hop":
      return hop(t);
    case "reach":
      return reach(t);
    case "hurt":
      return hurt(t);
    case "cheer":
      return cheer(time);
    case "sit":
      return { stance: sitStance(), weight: 1 };
    case "land":
      return land(t);
    case "super":
      return charged(t);
    case "faint":
      return faint(t);
    case "fly":
      return fly(time);
    case "none":
      return { stance: neutral(), weight: 0 };
  }
}
