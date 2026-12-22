import { arrive, frontPaws, hump, wave } from "./shapes.ts";
import {
  ease,
  neutral,
  pawFL,
  pawFR,
  pawHL,
  pawHR,
  type Stance,
} from "./stance.ts";

// What the dragon does to whoever is watching: it breathes fire full in the camera's face; and it comes up to the glass, puts both paws on
// it, peers in, and gives it one long lick.

// The fire: when it comes out and when it stops (shares of its time).
export const scorchSeconds = 7.4;
export const scorchFrom = 0.3;
export const scorchTo = 0.51;

export function scorch(t: number): Stance {
  const s = neutral();
  // It sees you. Low, narrowing its eyes; back, filling its chest; then all of it thrown forward; after, it looks at what it has done.
  const eye = ease(t / 0.05) * (1 - ease((t - 0.13) / 0.05));
  const crouch = hump(t, 0.03, 0.17);
  const fill =
    arrive(t, 0.13, 0.09) * (1 - ease((t - scorchFrom + 0.06) / 0.045));
  const open = ease((t - scorchFrom + 0.05) / 0.04);
  const roar = open * (1 - ease((t - scorchTo) / 0.05));
  const shake = roar * (0.6 * wave(t, 43) + 0.4 * wave(t, 71));
  const sorry = ease((t - 0.56) / 0.05) * (1 - ease((t - 0.93) / 0.06));
  const blow = hump(t, 0.52, 0.565);
  s.sink = 0.05 * crouch + 0.012 * roar - 0.012 * fill;
  s.rear = 0.3 * fill - 0.1 * crouch - 0.05 * roar + 0.05 * blow;
  s.arch = 0.22 * fill - 0.2 * roar;
  s.neck = -0.24 * crouch + 0.3 * fill + 0.02 * roar + 0.12 * sorry;
  s.head = 0.1 * crouch + 0.1 * fill + 0.24 * roar + 0.03 * shake;
  s.headYaw = 0.13 * roar * wave(t, 6) + 0.02 * shake;
  s.headRoll =
    0.34 * sorry * (ease((t - 0.62) / 0.03) - 2 * ease((t - 0.76) / 0.03));
  s.breath = t < scorchFrom ? fill : -open * (1 - sorry);
  s.jaw = Math.max(roar, 0.25 * blow, 0.16 * sorry);
  s.wings = 0.6 * fill + 0.9 * roar + 0.12 * sorry;
  s.flap = 0.25 * roar * wave(t, 17);
  s.ears = -0.7 * (crouch + roar) + 0.9 * sorry;
  s.lids = 0.5 * eye + 0.42 * roar - 0.75 * sorry + 1.6 * hump(t, 0.68, 0.7);
  s.tailLift = 0.4 * roar;
  s.tailSwing = 0.4 * wave(t, 5) * (crouch + fill) + 0.5 * wave(t, 9) * sorry;
  frontPaws(s, (paw, side) => {
    // Dug in, wide.
    paw.z = 0.05 * roar;
    paw.x = 0.03 * roar;
    const lift = side === 0 ? hump(t, 0.82, 0.9) : 0;
    paw.free = lift;
    paw.y = 0.07 * lift;
    paw.pitch = 0.6 * lift;
  });
  return s;
}

// Up on its hind legs with its paws flat on the screen, `press` (0 to 1) hard against it; its face stays level, turned a little by `peer`.
export function onGlass(press: number, peer: number, low: number): Stance {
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

// The visit to the glass, `q` seconds into it: when each paw lands, when it licks, and when it gets down.
export const visit = {
  lick: [2.35, 3.4],
  off: 3.95,
  paws: [1, 1.14],
} as const;
export const visitSeconds = 6;

export interface GlassPose {
  readonly stance: Stance;
  // How far up on the glass it is, and its tongue: how far out, and which way it bends.
  readonly press: number;
  readonly tongue: { readonly bend: number; readonly out: number };
}

export function atGlass(q: number): GlassPose {
  const [from, to] = visit.lick;
  const press =
    ease((q - visit.paws[0] + 0.2) / 0.22) * (1 - ease((q - visit.off) / 0.26));
  // Side to side, trying to see who is in there; still while it licks; then its paws squeak down the screen.
  const licking = ease((q - from + 0.12) / 0.15);
  const peer =
    Math.sin((q - visit.paws[1]) * 4.4) * press * (1 - licking) * 0.9;
  const slide = ease((q - to - 0.12) / 0.42);
  const lick = (q - from) / (to - from);
  const s = onGlass(press, peer, slide);
  const long = ease(lick / 0.16) * (1 - ease((lick - 0.93) / 0.14));
  // The lick goes from the bottom to the top: the whole head goes with it.
  s.neck += (-0.4 + 0.75 * ease(lick)) * long;
  s.head += (-0.1 + 0.55 * ease(lick)) * long;
  s.jaw = 0.9 * long + 0.35 * press * (1 - licking);
  s.lids = 0.55 * long - 0.75 * (1 - long) * press;
  s.sink += 0.07 * slide * press;
  s.tailSwing = 0.9 * Math.sin(q * 13) * press;
  // Before: it has seen you, and wiggles; after: very pleased with itself.
  const eager = ease(q / 0.2) * (1 - ease((q - 0.75) / 0.2));
  const pleased = ease((q - visit.off - 0.25) / 0.3);
  s.headRoll += 0.3 * eager * Math.sin(q * 9) + 0.22 * pleased;
  s.sink += 0.03 * eager;
  s.tailSwing += 0.8 * (eager + pleased) * Math.sin(q * 15);
  s.ears = 0.8 * Math.max(eager, press, pleased);
  s.jaw += 0.2 * pleased;
  return {
    press,
    stance: s,
    tongue: { bend: -0.4 + 1.5 * ease(lick), out: long },
  };
}
