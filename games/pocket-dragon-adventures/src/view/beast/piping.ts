import { ticksPerSecond } from "../../rules/constants.ts";
import { inMoment, pipeTicks, vaultMoment } from "../../rules/moments.ts";
import type { PlayState } from "../../rules/types.ts";
import {
  blendInto,
  ease,
  neutral,
  pawFL,
  pawFR,
  pawHL,
  pawHR,
  type Stance,
} from "./stance.ts";

// The Dragon Flute played for the way up into the sky: the dragon sits up, lifts it in both paws, breathes in, shuts its eyes and plays,
// swaying; and at the first shudder of the stone over its head its eyes fly open. When each part of that comes, in seconds.
export const pipeBeats = {
  lifts: 0.25,
  breath: 1.1,
  plays: 1.55,
  shuts: 1.9,
  down: 3.3,
  close: 5,
  hears: 5.95,
  end: pipeTicks / ticksPerSecond,
} as const;

// How far into that the run is (seconds), or null when it is not being played.
export function pipingAt(state: PlayState, alpha = 0): number | null {
  if (state.moment !== vaultMoment || !inMoment(state)) return null;
  const s = (state.tick - state.momentAt + alpha) / ticksPerSecond;
  return s < pipeBeats.end ? s : null;
}

// How hard it is blowing (0 to 1), a note at a time.
export const blowing = (s: number): number =>
  s < pipeBeats.plays || s > pipeBeats.hears
    ? 0
    : 0.55 + 0.45 * Math.abs(Math.sin((s - pipeBeats.plays) * 4.1));

// Lays that over how it stands.
export function piped(stance: Stance, s: number | null, time: number): void {
  if (s === null) return;
  const b = pipeBeats;
  const up = ease((s - b.lifts) / 0.8);
  const breath = ease((s - b.breath) / 0.35) * (1 - ease((s - b.plays) / 0.5));
  const playing = ease((s - b.plays) / 0.4) * (1 - ease((s - b.hears) / 0.2));
  const heard = ease((s - b.hears) / 0.16);
  const pose = neutral();
  pose.rear = 0.92;
  pose.sink = 0.05;
  pose.neck = -0.4 + 0.1 * breath;
  pose.head = -0.3 + 0.16 * breath + 0.06 * Math.sin(time * 2.1) * playing;
  pose.head += 0.34 * heard;
  pose.headRoll = 0.1 * Math.sin(time * 1.6) * playing;
  pose.twist = 0.07 * Math.sin(time * 1.6 + 0.6) * playing;
  pose.shift = 0.012 * Math.sin(time * 1.6) * playing;
  pose.breath = breath * 1.2 - 0.5 * playing;
  pose.jaw = 0.1 * breath + 0.05 * playing + 0.32 * heard;
  // Shut to play; and wide.
  pose.lids =
    0.1 +
    0.9 * ease((s - b.shuts) / 0.4) * (1 - heard) -
    1.1 * heard -
    0.3 * ease(s / 0.5) * (1 - ease((s - b.breath) / 0.4));
  pose.ears = 0.3 * playing + heard;
  pose.tailCurl = 0.7;
  pose.tailLift = -0.3;
  pose.tailSwing = 0.5 * Math.sin(time * 1.6);
  for (const index of [pawHL, pawHR]) {
    const paw = pose.paws[index];
    if (paw !== undefined) paw.z = 0.09;
  }
  for (const index of [pawFL, pawFR]) {
    const paw = pose.paws[index];
    if (paw === undefined) continue;
    const near = index === pawFL ? 1 : 0;
    // One paw above the other along the flute, each pressing and lifting in its turn.
    const press = Math.max(0, Math.sin(time * 8.2 + index * 1.9)) * playing;
    paw.free = 1;
    paw.x = -0.085;
    paw.y = 0.085 + 0.035 * near + 0.008 * press;
    paw.z = 0.225 - 0.045 * near;
    paw.pitch = 0.5;
  }
  blendInto(stance, pose, up);
}
