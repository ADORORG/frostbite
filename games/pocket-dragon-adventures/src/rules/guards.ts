import {
  acidNeed,
  acidStep,
  bananaNip,
  burstHeat,
  dashStep,
  fireCone,
  fireReach,
  ghostEvery,
  ghostNeed,
  ghostNip,
  ghostStep,
  ghostThere,
  nipReach,
  nipRest,
  poolEvery,
  poolHurt,
  poolReach,
  poolTicks,
  spitEvery,
  spitFlight,
  spitHurt,
} from "./constants.ts";
import {
  distanceSquared,
  headingTo,
  inCone,
  type Point,
  stepFrom,
  within,
} from "./geometry.ts";
import { hit, rollSafe } from "./harm.ts";
import { starred } from "./loft.ts";
import { crewPosts, guardPosts } from "./places.ts";
import type { Guard, GuardKind, Lair, PlayState } from "./types.ts";
import { solids, standable } from "./world.ts";

// Defu's guards, and the bananas she lets loose. Ghost dragons drift in to nip, there one while and faded the next; acid dragons circle at
// a distance and spit; bananas run in. Fire warms them until they have had enough: then the spell she has on them breaks, and off they fly,
// cheered up (nobody is ever hurt but the dragon). The last ghost to go leaves the first key where it was, and the last acid dragon the
// second.
const kinds: readonly GuardKind[] = [
  ...(["ghost", "ghost", "ghost"] as const),
  ...(["acid", "acid", "acid"] as const),
  ...(["banana", "banana", "banana", "banana", "banana"] as const),
];
export const guardNeed: Readonly<Record<GuardKind, number>> = {
  acid: acidNeed,
  banana: 1,
  ghost: ghostNeed,
};
const posted = (
  list: readonly GuardKind[],
  posts: readonly Point[],
  world: number,
): readonly Guard[] =>
  list.map((kind, index) => ({
    gone: -1,
    heat: 0,
    kind,
    rest: world + 60 + index * 17,
    ...(posts[index] ?? { x: 0, z: 0 }),
  }));
export const mustered = (world: number): readonly Guard[] =>
  posted(kinds, guardPosts, world);
// Those who mind the pumps on the loading floor.
export const crew = (world: number): readonly Guard[] =>
  posted(
    ["ghost", "ghost", "acid", "acid", "banana", "banana", "banana"],
    crewPosts,
    world,
  );
// What those sent flying are worth.
export const worthOf = (guards: readonly Guard[]): number =>
  guards
    .filter((guard) => guard.gone >= 0)
    .reduce((sum, guard) => sum + (guard.kind === "banana" ? 10 : 100), 0);

export const about = (guard: Guard): boolean => guard.gone < 0;
// Whether a ghost can be seen (and so toasted) now: each has a rhythm of its own, and dragon vision always finds it.
export const solidNow = (
  state: PlayState,
  guard: Guard,
  index: number,
): boolean =>
  guard.kind !== "ghost" ||
  state.vision > 0 ||
  (state.world + index * 61) % ghostEvery < ghostThere;
export const thereNow = (
  state: PlayState,
  guard: Guard,
  index: number,
): boolean => about(guard) && solidNow(state, guard, index);

// Lets one more banana loose at a place.
export function loose(state: PlayState, from: Point): PlayState {
  const { lair } = state;
  if (lair === null) return state;
  const banana: Guard = {
    gone: -1,
    heat: 0,
    kind: "banana",
    rest: state.world + 40,
    x: from.x,
    z: from.z,
  };
  return { ...state, lair: { ...lair, guards: [...lair.guards, banana] } };
}

// Once the last of a kind has gone, its key lies where it was.
function dropKeys(lair: Lair, last: Guard): Lair {
  const key = last.kind === "ghost" ? 0 : last.kind === "acid" ? 1 : -1;
  if (
    key < 0 ||
    lair.keyAt[key] !== null ||
    lair.guards.some((guard) => guard.kind === last.kind && about(guard))
  )
    return lair;
  return {
    ...lair,
    keyAt: lair.keyAt.map((where, index) =>
      index === key ? { x: last.x, z: last.z } : where,
    ),
  };
}

// Warms every guard `reached` says is reached.
function warm(
  state: PlayState,
  heat: number,
  reached: (guard: Guard) => boolean,
): PlayState {
  const { lair } = state;
  if (lair === null) return state;
  let next = lair;
  lair.guards.forEach((guard, index) => {
    if (!thereNow(state, guard, index) || !reached(guard)) return;
    const now = guard.heat + heat * (starred(state) ? 2 : 1);
    const gone = now >= guardNeed[guard.kind] ? state.tick : -1;
    const changed = { ...guard, gone, heat: now };
    next = {
      ...next,
      guards: next.guards.map((one, k) => (k === index ? changed : one)),
    };
    if (gone >= 0) next = dropKeys(next, changed);
  });
  return next === lair ? state : { ...state, lair: next };
}

export const breatheOnGuards = (state: PlayState): PlayState =>
  warm(state, 1, (guard) =>
    inCone(state, state.facing, guard, fireReach, fireCone),
  );
export const blastGuards = (
  state: PlayState,
  from: Point,
  reach: number,
): PlayState =>
  warm(state, burstHeat, (guard) => within(from, guard, reach + 300));

// The way each kind goes: a ghost weaves straight in, a banana runs in, an acid dragon keeps its distance, circling; all back off for a
// while after a nip.
function goes(
  state: PlayState,
  guard: Guard,
  index: number,
  blocking: Parameters<typeof standable>[1],
): Guard {
  const toward = headingTo(guard, state);
  const far = distanceSquared(guard, state);
  const resting = guard.kind !== "acid" && guard.rest > state.world;
  const side = Math.trunc((state.world + index * 40) / 60) % 2 === 0 ? 1 : -1;
  const [way, size] =
    guard.kind === "acid"
      ? far < 4_800 * 4_800
        ? [toward + 8 + side, acidStep]
        : far > 7_500 * 7_500
          ? [toward + side, acidStep]
          : [toward + 4 * side, Math.trunc(acidStep / 2)]
      : resting
        ? [toward + 8 + side * 2, ghostStep]
        : far < 500 * 500
          ? [toward, 0]
          : [
              toward + (far > 3_000 * 3_000 ? side * 2 : 0),
              guard.kind === "ghost" ? ghostStep : dashStep,
            ];
  if (size === 0) return guard;
  for (const turn of [0, 2, -2, 4, -4]) {
    const to = stepFrom(guard, (way + turn + 32) % 16, size);
    if (standable(to, blocking)) return { ...guard, x: to.x, z: to.z };
  }
  return guard;
}

// The acid: each glob hurts where it lands, then lies there a while, and stings whatever stands in it.
function acid(state: PlayState, lair: Lair): PlayState {
  if (lair.globs.length === 0) return state;
  let next = state;
  for (const glob of lair.globs) {
    const since = state.world - glob.lands;
    if (since < 0 || state.airborne > 0 || !within(next, glob, poolReach))
      continue;
    if (since === 0) next = rollSafe(next) ? next : hit(next, spitHurt);
    else if (since % poolEvery === 0) next = hit(next, poolHurt);
  }
  return {
    ...next,
    lair: {
      ...lair,
      globs: lair.globs.filter((glob) => state.world - glob.lands < poolTicks),
    },
  };
}

// A tick of them all, on the world's clock.
export function guardsTick(state: PlayState): PlayState {
  const { lair } = state;
  if (lair === null) return state;
  const blocking = solids(state);
  let next = acid(state, lair);
  const globs = [...(next.lair?.globs ?? [])];
  const guards = lair.guards.map((guard, index) => {
    if (!about(guard)) return guard;
    const moved = goes(state, guard, index, blocking);
    if (moved.rest > state.world) return moved;
    if (moved.kind === "acid") {
      if (!within(moved, state, 9_000)) return moved;
      globs.push({ lands: state.world + spitFlight, x: state.x, z: state.z });
      return { ...moved, rest: state.world + spitEvery + index * 7 };
    }
    if (!within(moved, state, nipReach) || !solidNow(state, moved, index))
      return moved;
    if (state.airborne === 0 && !rollSafe(state))
      next = hit(next, moved.kind === "ghost" ? ghostNip : bananaNip);
    return { ...moved, rest: state.world + nipRest };
  });
  return next.lair === null
    ? next
    : { ...next, lair: { ...next.lair, globs, guards } };
}
