import { inMoment } from "./rules/moments.ts";
import { countOf } from "./rules/state.ts";
import type { PlayState } from "./rules/types.ts";

// The aftershocks between the great shocks: once an egg is lifted the Depths never quite lie still again, and with two they shake about
// twice as often. Worked out from the run's own clock alone, so the picture shakes and the dragon speaks on the same beat, and a replay
// shakes with them. They are only seen and heard: nothing in the rules knows of them.
const every = [0, 750, 420] as const;

const beat = (state: PlayState): number => {
  const apart = every[Math.min(2, countOf(state.eggs))] ?? 0;
  return apart === 0 ? 0 : Math.floor(state.tick / apart);
};

// Whether an aftershock comes between two moments of a run, and its number.
export function aftershock(before: PlayState, after: PlayState): number | null {
  if (
    after.phase !== "explore" ||
    after.eggs === 0 ||
    after.eggs !== before.eggs ||
    after.tick <= before.tick ||
    inMoment(after)
  )
    return null;
  const now = beat(after);
  return now > beat(before) ? now : null;
}
