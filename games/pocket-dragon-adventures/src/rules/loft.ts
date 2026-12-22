import { climbTurn, pickReach, wellPlasma } from "./constants.ts";
import { bananaCount, bananasBlasted } from "./bananas.ts";
import { within } from "./geometry.ts";
import { climbMoment, vaultMoment } from "./moments.ts";
import { gifts, loftTop, vaultSpot } from "./places.ts";
import { fluteWhole } from "./relics.ts";
import { has } from "./state.ts";
import type { PlayState } from "./types.ts";

// The secret above the Depths. With every shard that can be reached before the escape gathered, all sixteen bananas toasted and the flute
// whole, the flute played anywhere in them does something else: the dragon that answers comes down through the ceiling, and long vines fall
// in after it, in the Crossing. Climbed (reached for, like an egg or a stone), they lead to the sky garden, where things grow that are worth having.
export const depthsShards = 0x3f_ffff;

// Whether the dragon has all it takes: from then on it says so, the flute glows, and playing it opens the way.
export const vaultDue = (state: PlayState): boolean =>
  state.phase === "explore" &&
  !state.vault &&
  (state.shards & depthsShards) === depthsShards &&
  bananasBlasted(state) === bananaCount &&
  fluteWhole(state);

export const openVault = (state: PlayState): PlayState => ({
  ...state,
  moment: vaultMoment,
  momentAt: state.tick,
  vault: true,
});

// Takes hold of the vines, to climb up them or down.
export const climb = (state: PlayState): PlayState => ({
  ...state,
  breathing: false,
  climbing: state.aloft ? 2 : 1,
  climbs: state.climbs + 1,
  moment: climbMoment,
  momentAt: state.tick,
});

// Half way through the climb it is no longer in the one place but in the other; and in the garden it picks up what it walks over.
export function loftTick(state: PlayState): PlayState {
  let next = state;
  if (state.climbing > 0 && state.tick - state.momentAt >= climbTurn) {
    const up = state.climbing === 1;
    const to = up ? loftTop : vaultSpot;
    next = { ...state, aloft: up, climbing: 0, facing: 0, x: to.x, z: to.z };
  }
  if (!next.aloft) return next;
  gifts.forEach(({ kind, where }, index) => {
    if (has(next.gifts, index) || !within(next, where, pickReach)) return;
    next = {
      ...next,
      gifts: next.gifts | (1 << index),
      lives: next.lives + (kind === "life" ? 1 : 0),
      plasma: next.plasma + (kind === "plasma" ? wellPlasma : 0),
      potions: next.potions + (kind === "potion" ? 1 : 0),
    };
  });
  return next;
}

// Star fire: whether the dragon's fire burns twice as hot.
export const starred = (state: PlayState): boolean => has(state.gifts, 1);
