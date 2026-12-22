import { refuse } from "@frostbite/game-sdk/run-inputs";
import type { Stepped } from "@frostbite/game-sdk/run-record";

import {
  actReach,
  full,
  incubatorReach,
  nestReach,
  pickReach,
  potionHeals,
  rockEvery,
} from "./constants.ts";
import { distanceSquared, type Point, within } from "./geometry.ts";
import { collapseStart } from "./escape.ts";
import { eggs, incubator, potions, runeStones, shards } from "./level.ts";
import {
  cutMoment,
  inMoment,
  mayCut,
  readMoment,
  shakeMoment,
} from "./moments.ts";
import { countOf, has } from "./state.ts";
import { spring } from "./snare.ts";
import type { PlayState } from "./types.ts";
import { shrineOpen } from "./world.ts";

// What the dragon reaches for with its one action: the nearest thing in reach of these. Shards and potions it picks up just by walking over
// them (`gather`); a potion is drunk with its own input.
export type Reachable =
  | { readonly kind: "egg"; readonly index: number }
  | { readonly kind: "rune"; readonly index: number }
  | { readonly kind: "nest" }
  | { readonly kind: "incubator" };

interface Candidate {
  readonly thing: Reachable;
  readonly where: Point;
  readonly reach: number;
}

export function candidates(state: PlayState): readonly Candidate[] {
  if (state.phase === "out")
    return [
      { reach: incubatorReach, thing: { kind: "incubator" }, where: incubator },
    ];
  if (state.phase !== "explore") return [];
  const list: Candidate[] = [];
  eggs.slice(0, 2).forEach((where, index) => {
    if (!has(state.eggs, index))
      list.push({ reach: actReach, thing: { index, kind: "egg" }, where });
  });
  runeStones.forEach((where, index) => {
    if (!has(state.read, index))
      list.push({ reach: actReach, thing: { index, kind: "rune" }, where });
  });
  const nest = eggs[2];
  if (nest !== undefined && shrineOpen(state))
    list.push({ reach: nestReach, thing: { kind: "nest" }, where: nest });
  return list;
}

// The thing the dragon would reach for now, if any: the nearest in reach.
export function reachable(state: PlayState): Reachable | null {
  let best: Candidate | null = null;
  for (const candidate of candidates(state)) {
    if (!within(state, candidate.where, candidate.reach)) continue;
    if (
      best === null ||
      distanceSquared(state, candidate.where) <
        distanceSquared(state, best.where)
    )
      best = candidate;
  }
  return best?.thing ?? null;
}

export function act(state: PlayState): Stepped<PlayState> {
  if (inMoment(state))
    return mayCut(state)
      ? { ok: true, state: cutMoment(state) }
      : refuse("the Depths are holding still");
  const thing = reachable(state);
  if (thing === null) return refuse("nothing to reach for here");
  switch (thing.kind) {
    case "egg":
      return {
        ok: true,
        state: {
          ...(thing.index === 1 ? spring(state) : state),
          eggs: state.eggs | (1 << thing.index),
          moment: shakeMoment + Math.min(1, countOf(state.eggs)),
          momentAt: state.tick,
        },
      };
    case "rune":
      return {
        ok: true,
        state: {
          ...state,
          moment: readMoment + thing.index,
          momentAt: state.tick,
          read: state.read | (1 << thing.index),
        },
      };
    case "nest":
      // The Heart Egg is lifted from its nest, and the shrine starts to come down.
      return {
        ok: true,
        state: {
          ...state,
          eggs: state.eggs | 0b100,
          escapeAt: state.tick,
          front: collapseStart,
          nextRock: state.world + rockEvery * 2,
          phase: "escape",
        },
      };
    case "incubator":
      return {
        ok: true,
        state: {
          ...state,
          hatchAt: state.tick,
          phase: "hatching",
          way: -1,
          running: false,
          breathing: false,
        },
      };
  }
}

// Shards and potions are picked up just by coming near them.
export function gather(state: PlayState): PlayState {
  let next = state;
  shards.forEach((where, index) => {
    if (!has(next.shards, index) && within(next, where, pickReach))
      next = { ...next, shards: next.shards | (1 << index) };
  });
  potions.forEach((where, index) => {
    if (!has(next.found, index) && within(next, where, pickReach))
      next = {
        ...next,
        found: next.found | (1 << index),
        potions: next.potions + 1,
      };
  });
  return next;
}

export function drink(state: PlayState): Stepped<PlayState> {
  if (state.potions === 0) return refuse("no potion left");
  if (state.health >= full) return refuse("health is full");
  return {
    ok: true,
    state: {
      ...state,
      drunk: state.drunk + 1,
      health: Math.min(full, state.health + potionHeals),
      potions: state.potions - 1,
    },
  };
}
