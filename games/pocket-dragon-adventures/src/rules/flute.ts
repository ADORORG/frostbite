import { callMoment, inMoment } from "./moments.ts";
import { burst } from "./powers.ts";
import { callRest, fluteWhole, helperReach, helperTicks } from "./relics.ts";
import type { PlayState } from "./types.ts";

// Plays the flute: another dragon answers, and its fire takes everything near.
export function callInput(
  state: PlayState,
): { ok: true; state: PlayState } | { ok: false; reason: string } {
  if (state.phase === "hatching")
    return { ok: false, reason: "the eggs are hatching" };
  if (!fluteWhole(state))
    return { ok: false, reason: "the flute is not whole" };
  if (state.callRest > 0) return { ok: false, reason: "the flute must rest" };
  if (inMoment(state)) return { ok: false, reason: "the dragon is watching" };
  const called = burst(
    {
      ...state,
      calls: state.calls + 1,
      callRest,
      helper: helperTicks,
      moment: callMoment,
      momentAt: state.tick,
    },
    { lands: state.tick, reach: helperReach, x: state.x, z: state.z },
  );
  return { ok: true, state: called };
}
