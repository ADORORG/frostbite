import { clipSeconds } from "./beast/clips.ts";
import { type ClipName, idleClipNames } from "./dragons/load.ts";

// Keeps time for the dragon's idles, the official nine: once it has stood still for a moment it sits and plays them one after another, in
// order and round again, with a pause between, each long enough to be seen (a short one plays round more than once) and eased in and out
// (it sits down into it and gets up after). Anything it does (a step, an action) stops the one playing at once, and the next time it
// stands still it carries on with the one after.
export interface IdleNow {
  readonly name: ClipName;
  // Seconds into the clip, and how much of it shows (0 to 1, easing in and out).
  readonly time: number;
  readonly weight: number;
}

export interface Idling {
  update(dt: number, free: boolean): IdleNow | null;
  now(): IdleNow | null;
  // How long it has stood free to idle, in seconds.
  still(): number;
}

export const idleAfter = 2.4;
export const idleGap = 1.3;
// How long easing into and out of an idle takes.
export const idleEase = 0.55;

// How long an idle lasts, easing included: at least four seconds of the clip.
export function idleLength(name: ClipName): number {
  const clip = Math.max(0.5, clipSeconds(name));
  return Math.ceil(4 / clip) * clip + idleEase * 2;
}

export function createIdling(): Idling {
  let clock = 0;
  let still = 0;
  let next = 0;
  let resume = 0;
  let playing: { name: ClipName; start: number } | null = null;
  let current: IdleNow | null = null;
  const nameAt = (index: number): ClipName =>
    idleClipNames[index % idleClipNames.length] ?? "Sit_Idle";
  return {
    now: () => current,
    still: () => still,
    update(dt, free) {
      clock += dt;
      if (!free) {
        if (playing !== null) next = (next + 1) % idleClipNames.length;
        still = 0;
        playing = null;
        current = null;
        return null;
      }
      still += dt;
      if (playing !== null) {
        const into = clock - playing.start;
        const length = idleLength(playing.name);
        if (into < length) {
          const weight = Math.min(
            1,
            into / idleEase,
            (length - into) / idleEase,
          );
          current = {
            name: playing.name,
            time: Math.max(0, into - idleEase),
            weight: weight * weight * (3 - 2 * weight),
          };
          return current;
        }
        playing = null;
        resume = clock + idleGap;
        next = (next + 1) % idleClipNames.length;
      }
      current = null;
      if (still < idleAfter || clock < resume) return null;
      playing = { name: nameAt(next), start: clock };
      current = { name: playing.name, time: 0, weight: 0 };
      return current;
    },
  };
}
