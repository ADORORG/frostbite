import { type Antic, anticSeconds, atCamera } from "./beast/antics.ts";
import { clipSeconds } from "./beast/clips.ts";
import { type ClipName, idleClipNames } from "./dragons/load.ts";

// Keeps time for the dragon's idles: once it has stood still for a moment it sits down into the official Sit_Idle, which loops for as long
// as it stays; and every little while something else plays once over it, eased in from the loop and back out to it, in order and round
// again: the bigger official idles (surprised, a yawn, a scratch, a sneeze) taking turns with the dragon's own antics (a play bow, a
// growl, breathing fire over the lens, licking it, chasing a butterfly, its cutest face, chasing its tail), for which it gets up off its haunches and sits back
// after. Anything it does (a step, an action) brings it up off its haunches at once, and the next time it sits it carries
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
  // The antic it is playing, if any: how far through it (0 to 1) and how much of it shows (0 to 1).
  readonly antic: {
    readonly name: Antic;
    readonly t: number;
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
export const sitSeconds = 0.9;
export const idleGap = 2;
export const idleEase = 0.45;
// What plays over the loop, in turn: an official clip or one of the dragon's antics. The quieter official idles (looking about,
// grooming, a deep breath) are left out.
export type Turn = { readonly clip: ClipName } | { readonly antic: Antic };
export const idleTurns: readonly Turn[] = [
  { antic: "play" },
  { antic: "lick" },
  { clip: "Sit_Surprised" },
  { antic: "breathe" },
  { antic: "butterfly" },
  { clip: "Yawn" },
  { antic: "chase" },
  { clip: "Scratch" },
  { antic: "growl" },
  { clip: "Sit_Sneeze" },
  { antic: "cute" },
];
// The official clips among them.
export const overNames: readonly ClipName[] = idleClipNames.filter((name) =>
  idleTurns.some((turn) => "clip" in turn && turn.clip === name),
);
const lengthOf = (turn: Turn): number =>
  "clip" in turn ? clipSeconds(turn.clip) : anticSeconds[turn.antic];
// How long an antic takes to get up into, and to sit back from.
const anticEase = 0.55;

const smooth = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

// For a dragon no camera comes up to, as in the ring of them to choose from.
export const atEase = idleTurns.filter(
  (turn) => "clip" in turn || !atCamera(turn.antic),
);

export function createIdling(turns: readonly Turn[] = idleTurns): Idling {
  let still = 0;
  let next = 0;
  // Seconds since it sat, and since the one playing over the loop began (or the gap before it).
  let sat = 0;
  let since = 0;
  let playing: Turn | null = null;
  let current: IdleNow | null = null;
  const loop = Math.max(0.5, clipSeconds("Sit_Idle"));
  return {
    now: () => current,
    still: () => still,
    update(dt, free) {
      if (!free) {
        if (playing !== null) next = (next + 1) % turns.length;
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
      let antic: IdleNow["antic"] = null;
      if (playing === null && since >= idleGap) {
        playing = turns[next % turns.length] ?? null;
        since = 0;
      }
      if (playing !== null) {
        const length = lengthOf(playing);
        if (since >= length) {
          playing = null;
          since = 0;
          next = (next + 1) % turns.length;
        } else if ("clip" in playing)
          over = {
            name: playing.clip,
            time: since,
            weight: Math.min(
              smooth(since / idleEase),
              smooth((length - since) / idleEase),
            ),
          };
        else
          antic = {
            name: playing.antic,
            t: since / length,
            weight: Math.min(
              smooth(since / anticEase),
              smooth((length - since) / anticEase),
            ),
          };
      }
      // Getting up for an antic, it rises off its haunches as the antic comes in, and sits back as it goes.
      const sitting = smooth(sat / sitSeconds) * (1 - (antic?.weight ?? 0));
      current = { antic, base: sat % loop, over, weight: sitting };
      return current;
    },
  };
}
