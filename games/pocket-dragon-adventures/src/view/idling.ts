import {
  type Idle,
  idleAfter,
  idleGap,
  idleNames,
  idleSeconds,
} from "./beast/idles.ts";

// Keeps time for the dragon's idles: once it has stood still for a moment it plays them one after another, in order and round again, with a
// pause between; anything it does (a step, an action) stops the one playing at once, and the next time it stands still it carries on
// with the one after.
export interface Idling {
  update(
    dt: number,
    free: boolean,
  ): { readonly name: Idle; readonly t: number } | null;
  now(): { readonly name: Idle; readonly t: number } | null;
  // How long it has stood free to idle, in seconds.
  still(): number;
}

export function createIdling(): Idling {
  let clock = 0;
  let still = 0;
  let next = 0;
  let resume = 0;
  let playing: { name: Idle; start: number } | null = null;
  let current: { name: Idle; t: number } | null = null;
  return {
    now: () => current,
    still: () => still,
    update(dt, free) {
      clock += dt;
      if (!free) {
        if (playing !== null) next = (next + 1) % idleNames.length;
        still = 0;
        playing = null;
        current = null;
        return null;
      }
      still += dt;
      if (playing !== null) {
        const t = (clock - playing.start) / idleSeconds[playing.name];
        if (t < 1) {
          current = { name: playing.name, t };
          return current;
        }
        playing = null;
        resume = clock + idleGap;
        next = (next + 1) % idleNames.length;
      }
      current = null;
      if (still < idleAfter || clock < resume) return null;
      const name = idleNames[next] ?? "look";
      playing = { name, start: clock };
      current = { name, t: 0 };
      return current;
    },
  };
}
