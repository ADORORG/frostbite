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
import { climb } from "./loft.ts";
import { allKeys, mayRise, nextStage } from "./lair.ts";
import {
  answerStones,
  holeSize,
  lairGate,
  lifts,
  loftHole,
  riddleStone,
  tablet,
  vaultSpot,
} from "./places.ts";
import { answer, riddleNow } from "./riddles.ts";
import {
  cutMoment,
  drinkMoment,
  inMoment,
  mayCut,
  readMoment,
  riddleMoment,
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
  | { readonly kind: "vines" }
  | { readonly kind: "riddle" }
  | { readonly kind: "answer"; readonly index: number }
  | { readonly kind: "door" }
  | { readonly kind: "incubator" };

// How near the hole in the garden's floor the dragon must be to go down.
const holeReach = holeSize + 1_300;
const stoneReach = 1_700;
const doorReach = 2_000;

interface Candidate {
  readonly thing: Reachable;
  readonly where: Point;
  readonly reach: number;
}

// What there is to reach for in the Lair: outside, the riddle stone, and the door once the dragon has the three keys; on the
// engine floor, the tablet and its three answers; and on each floor the lift, once there is power to it.
function lairCandidates(state: PlayState): readonly Candidate[] {
  const { lair } = state;
  if (lair === null || lair.stage === 3) return [];
  if (lair.stage === 0)
    return [
      { reach: stoneReach, thing: { kind: "riddle" }, where: riddleStone },
      ...(lair.keys === allKeys
        ? [
            {
              reach: doorReach,
              thing: { kind: "door" } as const,
              where: lairGate,
            },
          ]
        : []),
    ];
  const up = lifts[lair.stage - 1];
  if (up !== undefined && mayRise(lair))
    return [{ reach: doorReach, thing: { kind: "door" }, where: up }];
  if (lair.stage === 2) return [];
  return [
    { reach: stoneReach, thing: { kind: "riddle" }, where: tablet },
    ...answerStones.map((where, index) => ({
      reach: stoneReach,
      thing: { index, kind: "answer" } as const,
      where,
    })),
  ];
}

export function candidates(state: PlayState): readonly Candidate[] {
  if (state.phase === "lair") return lairCandidates(state);
  if (state.phase === "out")
    return state.bornTick >= 0
      ? []
      : [
          {
            reach: incubatorReach,
            thing: { kind: "incubator" },
            where: incubator,
          },
        ];
  if (state.phase !== "explore") return [];
  if (state.aloft)
    return [{ reach: holeReach, thing: { kind: "vines" }, where: loftHole }];
  const list: Candidate[] = [];
  eggs.slice(0, 2).forEach((where, index) => {
    if (!has(state.eggs, index))
      list.push({ reach: actReach, thing: { index, kind: "egg" }, where });
  });
  runeStones.forEach((where, index) => {
    if (!has(state.read, index))
      list.push({ reach: actReach, thing: { index, kind: "rune" }, where });
  });
  if (state.vault)
    list.push({ reach: actReach, thing: { kind: "vines" }, where: vaultSpot });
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
    case "vines":
      return { ok: true, state: climb(state) };
    case "riddle":
      return {
        ok: true,
        state: {
          ...state,
          moment:
            riddleMoment +
            (state.lair === null || state.lair.stage === 0
              ? 0
              : 1 + riddleNow(state.lair)),
          momentAt: state.tick,
        },
      };
    case "answer":
      return { ok: true, state: answer(state, thing.index) };
    case "door":
      return { ok: true, state: nextStage(state) };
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
  const drunk = {
    ...state,
    drunk: state.drunk + 1,
    health: Math.min(full, state.health + potionHeals),
    potions: state.potions - 1,
  };
  // On its feet, and with nothing else going on, everything waits for it while it does; at the wheel or in the air it is down in one.
  const settled =
    !inMoment(state) &&
    state.phase !== "chase" &&
    state.airborne === 0 &&
    state.falling === 0 &&
    state.rolling === 0;
  return {
    ok: true,
    state: settled
      ? {
          ...drunk,
          breathing: false,
          charge: 0,
          charging: false,
          moment: drinkMoment,
          momentAt: state.tick,
        }
      : drunk,
  };
}
