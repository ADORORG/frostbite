import type { PlayState } from "../../rules/types.ts";
import {
  blendInto,
  ease,
  pawFL,
  pawFR,
  pawHL,
  pawHR,
  type Stance,
} from "../beast/stance.ts";
import { sitStance } from "../beast/acts.ts";
import { hopIn, type KartPose } from "./pose.ts";

// The dragon in the go-kart: sat down in it with its paws on the wheel, leaning with the bends, thrown back as it speeds up, looking where
// it is going; and how it gets in, one bound from beside it.
const wheel = { x: 0.055, y: 0.115, z: 0.075 } as const;

export function drive(
  into: Stance,
  state: PlayState,
  pose: KartPose,
  time: number,
): void {
  const sat = sitStance();
  const turn = Math.max(-1, Math.min(1, pose.drift / 200));
  const fast = pose.speed / 1_000;
  const shaking = 0.012 * Math.sin(time * 43) * (0.4 + fast);
  sat.rear = 0.5;
  sat.neck = -0.12 + 0.1 * fast;
  sat.head = 0.02 + shaking;
  sat.headYaw = -turn * 0.45;
  sat.headRoll = -turn * 0.14 + shaking;
  sat.lean = turn * 0.2;
  sat.twist = -turn * 0.18;
  sat.wings = 0.1 + 0.34 * Math.max(0, fast - 0.55);
  sat.flap = 0.14 * Math.sin(time * 27) * fast;
  sat.ears = -0.55 * fast;
  sat.tailLift = 0.2;
  sat.tailCurl = 0.3;
  sat.tailSwing = turn * 0.4 + 0.2 * Math.sin(time * 5);
  sat.lids = state.chase !== null && state.chase.spin > 0 ? -1 : 0.1;
  sat.jaw = state.running || pose.speed > 900 ? 0.32 : 0;
  // One paw goes over the top as the other comes under.
  for (const [index, side] of [
    [pawFL, 1],
    [pawFR, -1],
  ] as const) {
    const paw = sat.paws[index];
    if (paw === undefined) continue;
    paw.free = 1;
    paw.x = -side * wheel.x * 0.3;
    paw.y = wheel.y + side * turn * 0.05 + shaking;
    paw.z = wheel.z;
    paw.pitch = -0.7;
  }
  for (const index of [pawHL, pawHR]) {
    const paw = sat.paws[index];
    if (paw === undefined) continue;
    paw.free = 0.6;
    paw.z = 0.12;
    paw.y = 0.03;
  }
  blendInto(into, sat, pose.seated);
  const hop = (pose.scene - hopIn.from) / hopIn.long;
  if (hop > 0 && hop < 1) {
    into.wings = 0.8 * Math.sin(Math.PI * hop);
    into.flap = 0.5 * Math.sin(time * 34);
  }
}

// Where it is from the middle of the kart, in the kart's own frame (metres: to its left, up, forward), and how far it is still turned to it.
export function seatOf(pose: KartPose): {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turned: number;
} {
  const walk = ease(pose.scene / 1.3);
  const t = ease((pose.scene - hopIn.from) / hopIn.long);
  const arc = Math.sin(Math.PI * t) * 0.75;
  const beside = { x: 3.4 - 1.75 * walk, y: 0, z: -0.9 + 0.65 * walk };
  return {
    turned: (Math.PI / 2) * (1 - t),
    x: beside.x * (1 - t),
    y: 0.27 * t + arc,
    z: beside.z + (-0.36 - beside.z) * t,
  };
}
// Whether it is walking up to it, and how fast (metres a second).
export const strolling = (pose: KartPose): number =>
  pose.scene < 1.3 ? 1.5 : 0;
