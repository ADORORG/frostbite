import { clipSeconds } from "./beast/clips.ts";
import { type ClipName, idleClipNames } from "./dragons/load.ts";

// Keeps time for the dragon's idles, the official nine, as Pocket Dragons play them: once it has stood still for a moment it sits down
// into Sit_Idle, which loops for as long as it stays; and every little while one of the other eight (looking about, surprised, grooming,
// a sneeze, a yawn, a scratch, a deep breath) plays once over it, eased in from the loop and back out to it in a quarter of a second, in
// order and round again. Anything it does (a step, an action) brings it up off its haunches at once, and the next time it sits it carries
// on with the one after.
export interface IdleNow {
  // How far it has sat down (0 standing, 1 sitting), and seconds into the looping Sit_Idle.
  readonly weight: number;
  readonly base: number;
  // The one playing over the loop, if any: seconds into it, and how much of it shows (0 to 1).
  readonly over: {
    readonly name: ClipName;
    readonly time: number;
    readonly weight: number;
  } | null;
}

export interface Idling {
  update(dt: number, free: boolean): IdleNow | null;
  now(): IdleNow | null;
  // How long it has stood free to idle, in seconds.
  still(): number;
}

export const idleAfter = 1.6;
// How long sitting down takes, how long the loop plays between the others, and how long easing into and out of one takes.
export const sitSeconds = 0.5;
export const idleGap = 2;
export const idleEase = 0.25;
// The eight that play over the loop.
export const overNames: readonly ClipName[] = idleClipNames.filter(
  (name) => name !== "Sit_Idle",
);

const smooth = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

export function createIdling(): Idling {
  let still = 0;
  let next = 0;
  // Seconds since it sat, and since the one playing over the loop began (or the gap before it).
  let sat = 0;
  let since = 0;
  let playing: ClipName | null = null;
  let current: IdleNow | null = null;
  const loop = Math.max(0.5, clipSeconds("Sit_Idle"));
  return {
    now: () => current,
    still: () => still,
    update(dt, free) {
      if (!free) {
        if (playing !== null) next = (next + 1) % overNames.length;
        still = 0;
        sat = 0;
        since = 0;
        playing = null;
        current = null;
        return null;
      }
      still += dt;
      if (still < idleAfter) return (current = null);
      sat += dt;
      since += dt;
      let over: IdleNow["over"] = null;
      if (playing === null && since >= idleGap) {
        playing = overNames[next % overNames.length] ?? null;
        since = 0;
      }
      if (playing !== null) {
        const length = clipSeconds(playing);
        if (since >= length) {
          playing = null;
          since = 0;
          next = (next + 1) % overNames.length;
        } else
          over = {
            name: playing,
            time: since,
            weight: Math.min(
              smooth(since / idleEase),
              smooth((length - since) / idleEase),
            ),
          };
      }
      current = { base: sat % loop, over, weight: smooth(sat / sitSeconds) };
      return current;
    },
  };
}
