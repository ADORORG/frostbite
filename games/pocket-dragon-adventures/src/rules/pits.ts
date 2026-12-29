import { escapeScene, fallTicks, full, pitHurt } from "./constants.ts";
import { harder } from "./harm.ts";
import { pits, runMiddle } from "./level.ts";
import { crumbled } from "./snare.ts";
import type { PlayState } from "./types.ts";

// Where the floor falls away. As the Heart Egg is taken: a gap across the shrine, a hop wide, and the great drop at the head of the Fire
// Run, too wide for a hop, that has to be flown. As the cyan egg is lifted: a crack across the sanctum, and a drop beyond its gate. Over
// them on the wing the dragon is safe. On foot it goes down: it drops out of sight, takes a knock, and claws its way back up on the side
// it came from to try again (or, in the escape, on the far side if the collapse is close behind).

// How close behind the collapse must be for it to be put across.
const closing = 4_500;
// How far from the edge it climbs out.
const clear = 550;
// The first two are the escape's, the rest the sanctum's; every other one is wide enough that it must be flown.
export const mustFly = (pit: number): boolean => pit % 2 === 1;

// Whether a pit is open (the escape's go during its opening scene; none ever closes while it matters).
export const pitOpen = (state: PlayState, pit: number): boolean =>
  pit < 2
    ? state.phase === "escape" && state.tick - state.escapeAt >= escapeScene / 2
    : state.phase === "explore" && crumbled(state);

// The open pit at a place on the floor, or -1.
export const pitAt = (state: PlayState, x: number, z: number): number =>
  pits.findIndex(
    (pit, index) =>
      x > pit.x0 &&
      x < pit.x1 &&
      z > pit.z0 &&
      z < pit.z1 &&
      pitOpen(state, index),
  );

export function pitfall(state: PlayState): PlayState {
  const index = pitAt(state, state.x, state.z);
  if (state.falling > 0) {
    const falling = state.falling - 1;
    const pit = pits[index];
    if (falling > 0 || pit === undefined) return { ...state, falling };
    // Facing west it came from the east, and the other way about.
    const west = state.facing > 8;
    const across = state.phase === "escape" && state.front - pit.x1 < closing;
    return {
      ...state,
      falling,
      x: west !== across ? pit.x1 + clear : pit.x0 - clear,
      z:
        state.phase === "escape"
          ? runMiddle
          : Math.max(pit.z0 + 700, Math.min(pit.z1 - 700, state.z)),
    };
  }
  if (index < 0 || state.airborne > 0) return state;
  return {
    ...state,
    falling: fallTicks,
    falls: state.falls + 1,
    health: state.health - harder(pitHurt, state),
    // It climbs out with its wind back, enough to fly on.
    stamina: Math.max(state.stamina, Math.trunc(full * 0.7)),
    lastHurt: state.tick,
    rolling: 0,
    scratched: state.scratched || state.phase === "escape",
  };
}

// Seconds since a pit began to go, or negative before: only for how it looks and sounds, so it need not be whole.
export function goneFor(state: PlayState, pit: number, alpha = 0): number {
  if (pit < 2)
    return state.phase === "escape"
      ? (state.tick - state.escapeAt + alpha) / 30 -
          (escapeScene / 30) * (pit === 0 ? 0.22 : 0.56)
      : state.phase === "explore"
        ? -1
        : 99;
  return state.phase === "explore" && state.snareAt >= 0
    ? (state.world - state.snareAt + alpha) / 30 + 0.25
    : state.snareAt >= 0
      ? 99
      : -1;
}
