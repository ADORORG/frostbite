import { carried } from "../../rules/carry.ts";
import { callMoment, inMoment, momentTicks } from "../../rules/moments.ts";
import { helperTicks } from "../../rules/relics.ts";
import type { PlayState } from "../../rules/types.ts";
import { blendInto, ease, neutral, type Stance } from "./stance.ts";

// Carried over the traps in a friend's claws: up off the floor with all four paws dangling and paddling, its tail streaming, its ears blown
// back and its mouth open for the joy of it.
export const borneHigh = 0.72;
const whole = helperTicks - (momentTicks[callMoment] ?? 0);

// How far up it is (0 to 1): snatched up at once, and set down gently.
export const borneNow = (state: PlayState): number =>
  !carried(state) || inMoment(state)
    ? 0
    : Math.min(
        ease((whole - state.helper + 1) / 12),
        ease((state.helper - 1) / 12),
      );

export function borne(stance: Stance, much: number, time: number): void {
  if (much <= 0) return;
  const pose = neutral();
  pose.lift = borneHigh + 0.04 * Math.sin(time * 3.1);
  pose.rear = 0.2;
  pose.lean = 0.12 * Math.sin(time * 1.9);
  pose.neck = 0.05;
  pose.head = 0.12 + 0.06 * Math.sin(time * 2.7);
  pose.jaw = 0.42;
  pose.lids = -0.8;
  pose.ears = -0.9;
  pose.wings = 0.55;
  pose.flap = 0.25 * Math.sin(time * 14);
  pose.tailLift = 0.35;
  pose.tailSwing = 0.5 * Math.sin(time * 6);
  pose.paws.forEach((paw, k) => {
    paw.free = 1;
    paw.y = -0.03;
    paw.z = 0.07 * Math.sin(time * 9 + k * 1.7);
    paw.pitch = 0.7;
  });
  blendInto(stance, pose, much);
}
