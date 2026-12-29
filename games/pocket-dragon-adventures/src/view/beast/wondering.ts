import { ticksPerSecond } from "../../rules/constants.ts";
import { inMoment, omenMoment, omenTicks } from "../../rules/moments.ts";
import type { PlayState } from "../../rules/types.ts";
import { blendInto, ease, neutral, type Stance } from "./stance.ts";

// The last shard found: every one the dragon carries leaves it as a light, and it watches them go, up on its hind legs, turning its head after
// them; the ceiling of the Crossing takes them in and beats; and the dragon, bouncing with it, says what to do. When each part comes, in seconds.
export const omenBeats = {
  leave: 0.25,
  hall: 1.7,
  home: 3.1,
  back: 5.6,
  end: omenTicks / ticksPerSecond,
} as const;

// How far into that the run is (seconds), or null when it is not playing.
export function omenAt(state: PlayState, alpha = 0): number | null {
  return state.moment === omenMoment && inMoment(state)
    ? (state.tick - state.momentAt + alpha) / ticksPerSecond
    : null;
}

// Lays that over how it stands.
export function wondered(stance: Stance, s: number | null, time: number): void {
  if (s === null) return;
  const b = omenBeats;
  const talks = ease((s - b.back) / 0.25);
  const looks = ease((s - b.leave) / 0.5) * (1 - talks);
  const pose = neutral();
  const bounce = Math.abs(Math.sin(time * 5.2)) * talks;
  pose.rear = 0.55 * looks + 0.62 * talks;
  pose.sink = 0.02 * (1 - bounce);
  pose.lift = 0.05 * bounce;
  pose.neck = 0.35 * looks;
  pose.head = 0.42 * looks + 0.06 * Math.sin(time * 5.2) * talks;
  pose.headYaw = 0.35 * Math.sin(s * 2.4) * looks;
  pose.headRoll = 0.12 * Math.sin(time * 2.6) * talks;
  pose.jaw = 0.4 * looks + 0.22 * talks * (0.5 + 0.5 * Math.sin(time * 17));
  pose.lids = -0.9 * looks - 0.5 * talks;
  pose.ears = 1;
  pose.wings = 0.55 * talks + 0.2 * looks;
  pose.flap = 0.5 * Math.sin(time * 10.4) * talks;
  pose.tailLift = 0.5;
  pose.tailSwing = 0.8 * Math.sin(time * (3 + 5 * talks));
  for (const [index, paw] of pose.paws.entries()) {
    if (index > 1) continue;
    // Its front paws up before it, clasped, and beating the air as it talks.
    paw.free = 1;
    paw.x = -0.02 + 0.05 * talks;
    paw.y = 0.17 + 0.05 * bounce;
    paw.z = 0.2;
    paw.pitch = 0.3;
  }
  blendInto(
    stance,
    pose,
    ease(s / 0.35) * (1 - ease((s - b.end + 0.35) / 0.35)),
  );
}
