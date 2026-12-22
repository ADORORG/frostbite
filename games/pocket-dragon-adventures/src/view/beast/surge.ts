import { frontPaws, hump, wave } from "./shapes.ts";
import {
  blendInto,
  ease,
  neutral,
  pawHL,
  pawHR,
  type Stance,
} from "./stance.ts";

// The dragon as its power grows. It stops, and feels it coming; crouches down round it, shaking, eyes screwed shut, while it gathers; and it
// tears out: up off the ground, thrown open, wings cracking wide, head back, roaring; hangs there with it pouring through; and comes down
// with all of it, on three paws; and stands up into what it now is.
export const surgeBeats = {
  burst: 0.36,
  gather: 0.1,
  slam: 0.745,
  stand: 0.82,
} as const;

// How far off the ground it is (0 to 1).
export function surgeLift(t: number): number {
  const { burst, slam } = surgeBeats;
  if (t < burst || t >= slam) return 0;
  const up = ease((t - burst) / 0.13);
  // It falls faster than it rose.
  const fall = Math.max(0, (t - slam + 0.075) / 0.075);
  return (up + 0.06 * wave(t, 9)) * (1 - fall * fall);
}

export function surge(t: number, time: number): Stance {
  const { burst, gather, slam, stand } = surgeBeats;
  const s = neutral();
  const feels = hump(t, 0, 0.13);
  const crouch =
    ease((t - gather) / 0.1) * (1 - ease((t - burst + 0.012) / 0.03));
  const open =
    ease((t - burst + 0.01) / 0.045) * (1 - ease((t - slam + 0.07) / 0.05));
  const down = ease((t - slam + 0.03) / 0.03) * (1 - ease((t - stand) / 0.07));
  const proud = ease((t - stand) / 0.08) * (1 - ease((t - 0.965) / 0.035));
  const building = crouch * ease((t - gather) / (burst - gather));
  const tremble =
    (0.7 * Math.sin(time * 61) + 0.5 * Math.sin(time * 47 + 1)) *
    (0.25 * building + 0.16 * open);
  const roar = open * (0.86 + 0.14 * Math.sin(time * 33));
  s.lift = 0.4 * surgeLift(t);
  s.sink = 0.075 * crouch + 0.085 * down;
  s.rear = -0.1 * crouch + 0.5 * open - 0.12 * down + 0.05 * proud;
  s.arch = -0.5 * crouch + 0.62 * open - 0.25 * down + 0.12 * proud;
  s.twist = 0.1 * tremble;
  s.lean = 0.05 * wave(t, 5) * open;
  s.neck =
    0.16 * feels - 0.12 * crouch + 0.06 * open - 0.16 * down + 0.05 * proud;
  s.head =
    -0.2 * feels +
    0.12 * crouch +
    0.02 * open +
    0.2 * down -
    0.02 * proud +
    0.12 * tremble;
  s.headYaw = 0.34 * feels * wave(t, 8) + 0.1 * tremble;
  s.headRoll = 0.12 * open * wave(t, 6);
  s.breath = -0.4 * crouch + building * 1.2 - open + 0.5 * proud;
  s.jaw = 0.12 * feels + 0.3 * building + roar + 0.25 * down;
  s.lids =
    -0.7 * feels +
    0.95 * crouch * ease((t - gather - 0.04) / 0.05) -
    0.6 * open +
    0.35 * down +
    0.2 * proud;
  s.ears = 0.8 * feels - 0.9 * crouch - 0.7 * open - 0.6 * down + 0.6 * proud;
  s.wings = -0.1 * crouch + 1.1 * open + 0.8 * down + 0.5 * proud;
  s.flap =
    0.55 * hump(t, burst - 0.01, burst + 0.1) +
    0.32 * open * Math.sin(time * 9) -
    0.5 * down;
  s.tailLift = 0.2 * feels - 0.3 * crouch + 0.8 * open + 0.35 * proud;
  s.tailSwing = 0.8 * tremble + 0.5 * open * Math.sin(time * 11);
  s.tailCurl = 0.9 * crouch - 0.3 * open;
  frontPaws(s, (paw, side) => {
    const out = side === 0 ? 1 : -1;
    // Dug in; then thrown wide; then one down hard and the other back.
    paw.x = 0.025 * crouch + 0.1 * open + 0.05 * down;
    paw.free = open;
    paw.y = 0.02 * open;
    paw.z = 0.02 * crouch + 0.03 * open + (side === 0 ? 0.07 : -0.05) * down;
    paw.pitch = -0.5 * open + 0.08 * out * open;
    const look = side === 0 ? hump(t, 0.015, 0.12) : 0;
    paw.free = Math.max(paw.free, look);
    paw.y += 0.1 * look;
    paw.z += 0.06 * look;
    paw.pitch -= 0.7 * look;
  });
  for (const index of [pawHL, pawHR]) {
    const paw = s.paws[index];
    if (paw === undefined) continue;
    paw.free = open;
    paw.z = -0.05 * open + 0.03 * down;
    paw.x = 0.02 * open + 0.02 * down;
    paw.pitch = 0.6 * open;
  }
  return s;
}

// Lays it over a stance, if one is playing (`t` null when none is).
export function surged(into: Stance, t: number | null, time: number): void {
  if (t !== null) blendInto(into, surge(t, time), 1);
}
