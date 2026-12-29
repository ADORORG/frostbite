import { ticksPerSecond } from "../rules/constants.ts";
import { doorMoment, inMoment, momentTicks } from "../rules/moments.ts";
import type { PlayState } from "../rules/types.ts";

// What Defu tells the world, over and over, from the great screens on the lower floors of her Lair (the owner's words): when each line begins,
// in thousandths of a second, and how long the whole of it takes before it comes round again.
export const mantra = [
  { at: 600, says: "NOT TODAY, KEEPER..." },
  { at: 4_000, says: "YOU CAN'T STOP ME" },
  { at: 7_200, says: "I MUST!" },
  { at: 9_600, says: "BUY THEM ALL!" },
  { at: 12_600, says: "BURN THEM ALL UP!" },
] as const;
export const mantraLong = 18_600;

// Where in it so many ticks are, and which line that is (-1 before the first).
export const mantraAt = (tick: number, perSecond: number): number =>
  Math.trunc((tick * 1_000) / perSecond) % mantraLong;
// And as a run stands: from the top as the dragon comes on to her floor, all through the film of that, and on from there while it plays.
export function mantraOf(state: PlayState): number {
  const { lair } = state;
  if (lair === null) return 0;
  const ticks =
    state.moment === doorMoment && inMoment(state)
      ? state.tick - state.momentAt
      : state.world - lair.at + (momentTicks[doorMoment] ?? 0);
  return mantraAt(Math.max(0, ticks), ticksPerSecond);
}
export const lineAt = (into: number): number =>
  mantra.filter((line) => into >= line.at).length - 1;
