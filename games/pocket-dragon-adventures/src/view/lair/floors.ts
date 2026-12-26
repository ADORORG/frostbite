import type { Lair } from "../../rules/types.ts";
import type { LairDraw } from "./lair.ts";
import type { LairParts } from "./parts.ts";

// What is alive on the two floors under Defu's: the riddles of the engine floor; and on the loading floor its pumps and then its stones.
export function lowerFloor(
  now: LairParts,
  draw: LairDraw,
  lair: Lair,
  from: number,
): { readonly glows: number; readonly shake: number } {
  const { dt, dust, fire, glows, lamps, state, time } = draw;
  if (lair.stage === 1)
    return {
      glows: now.hall.update(
        state,
        lair,
        time,
        dt,
        glows,
        from,
        lamps,
        dust,
        fire,
      ),
      shake: 0,
    };
  const glow = now.loaders.update(
    state,
    lair,
    time,
    glows,
    from,
    lamps,
    fire,
    dust,
  );
  return now.stones.update({ ...draw, from: glow, lair });
}
