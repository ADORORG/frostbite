import { refuse } from "@frostbite/game-sdk/run-inputs";
import type { Stepped } from "@frostbite/game-sdk/run-record";

import { headingTo, stepFrom } from "./geometry.ts";
import { cracks, exitLine, pits, runMiddle } from "./level.ts";
import { visionFor } from "./powers.ts";
import { fluteWhole } from "./relics.ts";
import type { PlayState } from "./types.ts";
import { solids, standable } from "./world.ts";

// Help on the way out. The dragon that answers the flute while the Depths come down does more than guard: it takes the little one in its
// claws and flies it west, over the next few of the Fire Run's traps, and sets it down where there is floor to stand on. And dragon vision,
// opened in all that smoke, turns the dragon round to face the way out.
export const carryStep = 190;
const middling = 70;
const footing = 45;
// How far either side of a gap or a crack it will not be set down.
const room = 500;

// The way out from where the dragon is: one of the sixteen headings.
export const wayOut = (state: PlayState): number =>
  headingTo(state, { x: exitLine - 4_000, z: runMiddle });

// Lost in the smoke on the way out, it finds itself facing the right way, and if it was running, running that way.
export function turnedOut(state: PlayState): Partial<PlayState> {
  if (state.phase !== "escape") return {};
  const facing = wayOut(state);
  return { facing, way: state.way < 0 ? state.way : facing };
}

// Dragon vision opened.
export function visionInput(state: PlayState): Stepped<PlayState> {
  if (state.phase === "hatching") return refuse("the eggs are hatching");
  if (state.vision > 0 || state.visionRest > 0)
    return refuse("dragon vision is resting");
  return {
    ok: true,
    state: {
      ...state,
      ...turnedOut(state),
      vision: visionFor(state),
      visions: state.visions + 1,
    },
  };
}

export const carried = (state: PlayState): boolean =>
  state.phase === "escape" && state.helper > 0;
// Whether a friend could be called now to do it.
export const mayCarry = (state: PlayState): boolean =>
  state.phase === "escape" && fluteWhole(state) && state.callRest === 0;

const unsafe = (x: number): boolean =>
  pits.slice(0, 2).some((pit) => x > pit.x0 - room && x < pit.x1 + room) ||
  cracks.some(([from, to]) => x > from - room && x < to + room);

// One tick of it in the claws, in place of its own walking.
export function carry(state: PlayState): PlayState {
  // A little toward the middle of the tunnel as it goes.
  const off = runMiddle - state.z;
  const to = {
    x: state.x - carryStep,
    z: state.z + Math.max(-middling, Math.min(middling, off)),
  };
  const blocking = solids(state);
  const next = [to, { x: state.x, z: to.z }, stepFrom(state, 12, 90)].find(
    (point) => standable(point, blocking),
  );
  const x = next?.x ?? state.x;
  const last = state.helper === 1 && !unsafe(x);
  return {
    ...state,
    airborne: 4,
    facing: 12,
    falling: 0,
    flapping: !last,
    flown: last ? 0 : Math.max(1, state.flown),
    // It holds on until there is floor under it.
    helper: state.helper === 1 && !last ? 2 : state.helper,
    // And a moment to find its feet before anything can touch it.
    hurt: last ? Math.max(state.hurt, footing) : state.hurt,
    rolling: 0,
    x,
    z: next?.z ?? state.z,
  };
}
