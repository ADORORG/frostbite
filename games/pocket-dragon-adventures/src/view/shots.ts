import { eggs, nestSize, rooms } from "../rules/level.ts";
import type { PlayState } from "../rules/types.ts";
import { shrineReady } from "../rules/world.ts";
import { inEncore } from "../encore.ts";
import type { Shot } from "./camera.ts";

// Which shot the camera takes for the moment, and how far out of the Depths the dragon is.

// How far out of the Depths the dragon is, 0 inside to 1 out on the savanna.
export const outsideShare = (x: number): number =>
  Math.max(0, Math.min(1, (-58.5 - x) / 5));

// The shot the moment asks for: arriving in the beam, reaching into the nest, the shrine coming down, the hatching, the end.
export function shotFor(
  state: PlayState,
  running: boolean,
  idling = false,
): Shot {
  if (inEncore(state)) return "beside";
  const nest = eggs[2];
  if (!running && state.tick === 0) return "arrive";
  if (running && state.phase === "explore" && state.tick < 72) return "arrive";
  if (state.ended && state.cause === "fainted") return "faint";
  if (state.ended && state.cause !== "hatched") return "over";
  if (state.phase === "hatching") return "hatch";
  if (state.phase === "explore" && nest !== undefined && shrineReady(state)) {
    const near =
      Math.hypot(state.x - nest.x, state.z - nest.z) < nestSize + 1_200;
    if (near) return "nest";
  }
  if (state.phase === "escape" && state.x > rooms.fireRun.x1) return "collapse";
  if (
    idling &&
    !state.ended &&
    (state.phase === "explore" || state.phase === "out")
  )
    return "idle";
  return "follow";
}
