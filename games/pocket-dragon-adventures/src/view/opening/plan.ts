import { Vector3 } from "three";

import { ease } from "../beast/stance.ts";
import type { Dragon } from "../dragons/catalog.ts";
import type { ClipName } from "../dragons/load.ts";
import type { Over } from "../cast/runner.ts";
import { portalZ, seeded } from "./set.ts";

// Where each dragon of the cast is through the opening. They lie curled up asleep in a clearing of the burning forest; one by one they wake
// with a start (or a yawn), look about, and bolt for the portal down the path, each as fast as its speed lets it, the flyers taking to the
// air, the others hopping over what falls in their way and weaving; at the portal each leaps, shrinks into the light and is gone. Every
// dragon's wake, lane, hop and pace come from a seeded source, so the opening is the same every time.
export interface Plan {
  readonly dragon: Dragon;
  readonly start: Vector3;
  readonly wake: number;
  readonly wakeClip: ClipName;
  readonly runAt: number;
  // Metres a second, flat out.
  readonly pace: number;
  readonly flyer: boolean;
  readonly hopAt: number;
  readonly sway: number;
  // When it leaps for the portal (seconds into the opening).
  readonly leapAt: number;
}

export interface Placed {
  readonly at: Vector3;
  readonly heading: number;
  readonly over: Over;
  // Its size against its full size (it shrinks into the portal), and whether it is still in the picture.
  readonly scale: number;
  readonly shown: boolean;
  // How brightly the portal flares as it goes through (0 to 1).
  readonly flare: number;
}

export const leapSeconds = 0.6;
const leapZ = portalZ - 2.3;
const startHop = 0.45;
const hopSeconds = 0.5;
// The ground covered `t` seconds after setting off at `pace`, getting up to speed over the first `startHop` seconds.
const covered = (t: number, pace: number): number =>
  t <= 0
    ? 0
    : t < startHop
      ? (pace * t * t) / (2 * startHop)
      : pace * (t - startHop / 2);

export function planCast(cast: readonly Dragon[]): Plan[] {
  const random = seeded(16);
  return cast.map((dragon, i) => {
    const row = Math.floor(i / 6);
    const start = new Vector3(
      ((i % 6) - 2.5) * 0.8 + (random() - 0.5) * 0.3,
      0,
      -9.2 + row * 1.25 + (random() - 0.5) * 0.4,
    );
    const wake = 0.35 + random() * 1.1;
    const runAt = wake + 0.7 + random() * 0.4;
    const pace = 2.6 + dragon.speed * 0.3;
    const distance = leapZ - start.z;
    const run = distance / pace + startHop / 2;
    return {
      dragon,
      flyer: dragon.flight >= 8,
      hopAt: runAt + 1.1 + (i % 3) * 0.45,
      leapAt: runAt + run,
      pace,
      runAt,
      start,
      sway: random() * Math.PI * 2,
      wake,
      wakeClip: i % 4 === 1 ? "Yawn" : "Sit_Surprised",
    };
  });
}

const spot = new Vector3();

export function placeAt(plan: Plan, t: number): Placed {
  const { start } = plan;
  // Asleep, then waking where it lay.
  if (t < plan.runAt) {
    const awake = t >= plan.wake;
    return {
      at: start.clone(),
      flare: 0,
      heading: 0.5 * Math.sin(plan.sway),
      over: awake
        ? { clip: plan.wakeClip, clipTime: t - plan.wake }
        : { asleep: 1, clip: "Pose_Sit" },
      scale: 1,
      shown: true,
    };
  }
  // Running: up to speed, weaving toward the middle of the path; flyers lift off, the rest hop once.
  const running = t - plan.runAt;
  const leap = Math.max(0, Math.min(1, (t - plan.leapAt) / leapSeconds));
  const z = Math.min(start.z + covered(running, plan.pace), leapZ);
  const lane = start.x * 0.45 + 0.28 * Math.sin(running * 2.1 + plan.sway);
  const x = start.x + (lane - start.x) * ease(running / 1.2);
  const lift = plan.flyer ? 0.65 * ease((running - 0.9) / 0.6) : 0;
  const hop = (t - plan.hopAt) / hopSeconds;
  const hopping = !plan.flyer && hop > 0 && hop < 1;
  spot.set(
    x * (1 - ease(leap)),
    lift +
      (hopping ? 0.42 * Math.sin(hop * Math.PI) : 0) +
      (plan.flyer ? 0.06 * Math.sin(t * 5 + plan.sway) : 0),
    z,
  );
  if (leap > 0) {
    spot.z = leapZ + (portalZ - leapZ + 0.3) * leap;
    spot.y = lift * (1 - leap) + 1.25 * Math.sin(leap * Math.PI * 0.62);
  }
  const fly = plan.flyer ? ease((running - 0.7) / 0.5) : leap > 0 ? 1 : 0;
  const over: Over = hopping
    ? { fly, hop }
    : leap > 0
      ? { fly, hop: 0.35 + leap * 0.4 }
      : { fly };
  return {
    at: spot.clone(),
    flare:
      leap < 1
        ? ease((leap - 0.7) / 0.3)
        : Math.exp(-(t - plan.leapAt - leapSeconds) * 3),
    heading: 0.25 * Math.cos(running * 2.1 + plan.sway) * (1 - leap),
    over,
    scale: 1 - ease((leap - 0.7) / 0.3),
    shown: leap < 1,
  };
}

// When the last of them is through.
export const lastThrough = (plans: readonly Plan[]): number =>
  plans.reduce((last, plan) => Math.max(last, plan.leapAt + leapSeconds), 0);
