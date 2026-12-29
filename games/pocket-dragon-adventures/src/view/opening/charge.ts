import { Color, Vector3 } from "three";

import { ease, neutral } from "../beast/stance.ts";
import type { Over } from "../cast/runner.ts";
import { great } from "./hazards.ts";
import type { Painter } from "./painter.ts";
import { hidden, type Placed } from "./placed.ts";

// Blinky to the rescue. Everyone else is streaming one way, into the portal; he comes the other way, alone, out of the dark behind it:
// low over the burnt ground, up over the portal's rim wrapped in gold fire, and head first into the great boulder, clean through it. He
// comes out of the dust on the near side, throws his wings wide, lands, and skids round to look at what he did.
//
// When he is first seen, when he is well alight, and where the great boulder is hit (story time).
export const rushFrom = 9.9;
const alight = 10.2;
export const burstAt = great?.burst ?? 10.95;
export const landsAt = 11.78;

// The way he comes: story time, then where (metres).
const flight: readonly (readonly [number, number, number, number])[] = [
  [rushFrom, -8.4, 1.4, 17.6],
  [10.2, -6.3, 2.6, 13.6],
  [10.42, -4.6, 3.5, 10.6],
  [10.62, -3.1, 3.85, 8.6],
  [10.8, -1.35, 3.6, 7.4],
  [burstAt, 1.05, 2.75, 6.75],
  [11.08, 2.15, 2.05, 5.4],
  [11.4, 1.75, 1.35, 3.7],
  [landsAt, 0.75, 0, 2.7],
  [12.05, 0.08, 0, 2.86],
  [12.3, -0.12, 0, 2.95],
];

export function flown(story: number): Vector3 {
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

// Which way he faces (radians, 0 toward the portal): the way he flies, against all the rest; then, down, he skids round to the portal.
const rushing = Math.atan2(2.75, -2.25) - 2 * Math.PI;
const landing = -Math.PI - 0.35;
function facing(story: number): number {
  const turned = ease((story - burstAt) / 0.5);
  const skid = ease((story - landsAt + 0.05) / 0.45);
  return (rushing + (landing - rushing) * turned) * (1 - skid);
}

export function rescue(story: number): Placed {
  if (story < rushFrom) return hidden;
  const down = ease((story - landsAt) / 0.1);
  // Wings beating on the way in, swept back for the blow, thrown wide to stop.
  const ram = ease((story - 10.55) / 0.16) * (1 - ease((story - 11.1) / 0.14));
  const brake = ease((story - 11.12) / 0.16) * (1 - down);
  const pose = neutral();
  pose.jaw = 0.2 + 0.7 * brake;
  pose.neck = -0.35 * ram + 0.3 * brake;
  pose.head = -0.5 * ram + 0.25 * brake;
  pose.arch = 0.5 * ram - 0.25 * brake;
  pose.wings = 1 - 0.55 * ram;
  pose.flap = (0.8 - 0.75 * ram) * Math.sin(story * 34) + 0.35 * brake;
  pose.ears = -0.9 * (1 - brake);
  pose.lids = -0.35 + 0.5 * ram;
  pose.tailLift = 0.5 * ram + 0.6 * brake;
  for (const [k, paw] of pose.paws.entries()) {
    paw.free = 1;
    paw.y = 0.06;
    paw.pitch = 0.8 - 1.2 * brake;
    paw.z = (k < 2 ? 0.1 : -0.12) * ram + (k < 2 ? 0.08 : 0.05) * brake;
  }
  const over: Over =
    down >= 1
      ? {
          // The skid: low, leaning into it, all his fur on end.
          bank: 0.4 * bell((story - landsAt) / 0.5),
          fright: 0.4 * (1 - ease((story - 12) / 0.4)),
        }
      : {
          bank: 0.5 * bell((story - rushFrom) / 0.7) - 0.35 * brake,
          fly: 1 - down,
          pitch: 0.55 * ram - 0.55 * brake,
          pose: { stance: pose, weight: 1 - down },
        };
  return {
    ...hidden,
    at: flown(story),
    heading: facing(story),
    over,
    // Larger than life until he is down.
    scale: 1.3 - 0.3 * ease((story - 11.2) / 0.5),
    shown: true,
  };
}

// The fire he comes in: a shell of it round him, a tail of it strung out along the way he has come, and, as he goes through, a ring of
// light bursting out from the blow.
const white = new Color("#fff0b0");
const gold = new Color("#ffb02a");
const deep = new Color("#ff6a12");
const spot = new Vector3();
export function drawCharge(story: number, painter: Painter): void {
  const power =
    ease((story - alight + 0.25) / 0.35) * (1 - ease((story - 11.05) / 0.25));
  if (power > 0) {
    const at = flown(story);
    at.y += 0.35;
    painter.put(at, 2.4, gold, 0.34 * power, 0);
    painter.put(at, 1.1, white, 0.36 * power, 0);
    for (let k = 0; k < 9; k += 1) {
      const a = k * 2.4 + story * 19;
      const b = k * 1.7 + story * 11;
      spot
        .set(Math.cos(a), Math.sin(a) * 0.8, Math.sin(b))
        .multiplyScalar(0.5)
        .add(at);
      painter.put(spot, 0.7, gold, 0.5 * power, 1);
    }
    for (let k = 1; k < 40; k += 1) {
      const back = flown(Math.max(rushFrom, story - k * 0.011));
      const thin = 1 - k / 40;
      back.y += 0.35 + 0.1 * Math.sin(k * 2.1 + story * 30);
      back.x += 0.1 * Math.cos(k * 3.7 + story * 23);
      painter.put(
        back,
        0.4 + 1.1 * thin,
        k < 10 ? gold : deep,
        0.6 * thin * power,
        1,
      );
      if (k % 4 === 0) painter.put(back, 1.3 * thin, deep, 0.2 * power, 0);
    }
  }
  const since = story - burstAt;
  if (since < 0 || since > 0.32) return;
  const fade = Math.pow(1 - since / 0.32, 2);
  const hit = flown(burstAt);
  for (let k = 0; k < 30; k += 1) {
    const a = (k / 30) * Math.PI * 2;
    spot
      .set(Math.cos(a), Math.sin(a), 0.25 * Math.sin(a * 3))
      .multiplyScalar(0.8 + since * 13)
      .add(hit);
    painter.put(spot, 0.9, white, 0.5 * fade, 0);
  }
}
