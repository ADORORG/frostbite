import { refuse } from "@frostbite/game-sdk/run-inputs";
import type { Stepped } from "@frostbite/game-sdk/run-record";

import {
  novaCost,
  novaGuard,
  novaReach,
  novaRestTicks,
  novaSlam,
  novaTicks,
  plasmaReach,
} from "./constants.ts";
import { blastBananas } from "./bananas.ts";
import { burnables, scorch } from "./fire.ts";
import { within } from "./geometry.ts";
import { plasmaMotes } from "./level.ts";
import { blastGuards } from "./guards.ts";
import { breakWalls } from "./secrets.ts";
import { smashGate } from "./snare.ts";
import type { PlayState } from "./types.ts";

// Plasma and the plasma nova. The dragon gathers every mote of plasma it comes near; with enough gathered, it can spend some on its
// supercharged move: it rears up, wings wide, and slams down in a blast of plasma that lights every brazier, burns every vine and puts out
// every rune trap within its reach at once. It cannot move while it does it, and the plasma shields it from every hurt until a moment
// after; then the plasma has to settle before it can do it again.
const perWord = 30;

export const moteTaken = (motes: readonly number[], index: number): boolean =>
  (((motes[Math.trunc(index / perWord)] ?? 0) >> (index % perWord)) & 1) === 1;

export const plasmaLeft = (state: PlayState): number =>
  state.plasma - state.spent;

export function gatherPlasma(state: PlayState): PlayState {
  if (state.phase === "hatching") return state;
  let motes: number[] | null = null;
  let plasma = state.plasma;
  plasmaMotes.forEach((mote, index) => {
    if (
      moteTaken(motes ?? state.motes, index) ||
      !within(state, mote, plasmaReach)
    )
      return;
    motes ??= [...state.motes];
    const word = Math.trunc(index / perWord);
    motes[word] = (motes[word] ?? 0) | (1 << (index % perWord));
    plasma += 1;
  });
  return motes === null ? state : { ...state, motes, plasma };
}

export function startNova(state: PlayState): Stepped<PlayState> {
  if (state.phase === "hatching") return refuse("the eggs are hatching");
  if (state.nova > 0 || state.novaRest > 0)
    return refuse("the plasma is still settling");
  if (state.rolling > 0 || state.airborne > 0)
    return refuse("not on the ground");
  if (plasmaLeft(state) < novaCost) return refuse("not enough plasma");
  return {
    ok: true,
    state: {
      ...state,
      breathing: false,
      hurt: Math.max(state.hurt, novaTicks + novaGuard),
      nova: novaTicks,
      novas: state.novas + 1,
      spent: state.spent + novaCost,
    },
  };
}

// Everything that burns within the blast's reach catches at once, cracked walls in reach break, and rocks still coming down in reach are
// smashed before they land.
function blast(state: PlayState): PlayState {
  let next = state;
  let caught = 0;
  const heat = [...state.heat];
  burnables.forEach((thing, index) => {
    if (thing.done(next) || !within(state, thing.where, novaReach)) return;
    next = scorch(next, index, heat);
    caught += 1;
  });
  const rocks = next.rocks.filter(
    (rock) => rock.lands <= next.world || !within(state, rock, novaReach),
  );
  return blastGuards(
    blastBananas(
      smashGate(
        breakWalls(
          {
            ...next,
            bestBlast: Math.max(state.bestBlast, caught),
            heat,
            rocks,
          },
          state,
          novaReach,
        ),
        state,
        novaReach,
      ),
      state,
      novaReach,
    ),
    state,
    novaReach,
  );
}

export function novaTick(state: PlayState): PlayState {
  if (state.nova === 0)
    return state.novaRest > 0
      ? { ...state, novaRest: state.novaRest - 1 }
      : state;
  const nova = state.nova - 1;
  const next = { ...state, nova, novaRest: nova === 0 ? novaRestTicks : 0 };
  return state.nova === novaSlam ? blast(next) : next;
}
