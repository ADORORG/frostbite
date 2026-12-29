import { stepInt } from "@frostbite/game-sdk/seeded";

import { bodyRadius } from "./constants.ts";
import { distanceSquared, headings, type Point, within } from "./geometry.ts";
import { about } from "./guards.ts";
import { babiesMoment, inMoment, stonesMoment } from "./moments.ts";
import {
  allPumps,
  lookOn,
  shaftSize,
  shafts,
  sockets,
  stoneFloor,
  stoneStarts,
} from "./places.ts";
import { has } from "./state.ts";
import type { Guard, Lair, PlayState, Stones } from "./types.ts";
import { solids, standable } from "./world.ts";

// The loading floor's puzzle. With the last guard freed and the last pump stopped, three great coloured stones come up through the floor,
// and a pattern lights over three sockets. The dragon pushes the stones by walking into them (they are heavy, and it goes slower for it),
// and each stays where the pattern wants it. They cannot be got stuck: they never go where the dragon could not get behind them again. With
// all three home they crack open, for they are no stones at all, and three more hatchlings come out of them and go along with the dragon.
export const stoneRadius = 620;
export const stoneCount = 3;
export const allStones = 0b111;
const width = stoneRadius * 2;
const touching = stoneRadius + bodyRadius;
// How far one can be pushed in a tick, and how near its socket it settles into it.
const pushMost = 150;
export const settles = 540;
// Kept clear of the rocket's shaft, with room for the dragon behind it.
const clearing = shaftSize + stoneRadius + bodyRadius * 2 + 300;

// What each socket wants, by the run's seeded generator: any order but the one the stones come up in.
const orders: readonly (readonly number[])[] = [
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];
export const pickPattern = (rng: number): readonly number[] =>
  orders[stepInt(rng, orders.length).value] ?? [1, 2, 0];

// Whether everything on the loading floor has been beaten (the bananas do not count), so the stones may come up.
const minding = (guard: Guard): boolean =>
  about(guard) && guard.kind !== "banana";
export const floorCleared = (lair: Lair): boolean =>
  lair.stage === 2 && lair.pumps === allPumps && !lair.guards.some(minding);
export const allHome = (lair: Lair): boolean =>
  lair.stones !== null && lair.stones.born >= 0;

// The whole root of a square, put right by whole numbers, so every engine finds the same one.
function rootOf(square: number): number {
  let root = Math.trunc(Math.sqrt(square));
  while (root * root > square) root -= 1;
  while ((root + 1) * (root + 1) <= square) root += 1;
  return root;
}

// The nearest place to one that is on the floor the stones keep to, and clear of the shaft.
function onFloor({ x, z }: Point): Point {
  const { x0, x1, z0, z1 } = stoneFloor;
  const shaft = shafts[1] ?? { x: 0, z: 0 };
  const to = {
    x: Math.max(x0, Math.min(x1, x)),
    z: Math.max(z0, Math.min(z1, z)),
  };
  const [east, south] = [shaft.x + clearing - to.x, shaft.z + clearing - to.z];
  if (east <= 0 || south <= 0) return to;
  return east < south ? { ...to, x: to.x + east } : { ...to, z: to.z + south };
}

// A place moved straight out from `centre` until it is a stone's width off.
function apart(from: Point, centre: Point): Point {
  const far = rootOf(distanceSquared(from, centre));
  if (far === 0) return { x: centre.x + width + 1, z: centre.z };
  return {
    x: centre.x + Math.trunc(((from.x - centre.x) * (width + 1)) / far),
    z: centre.z + Math.trunc(((from.z - centre.z) * (width + 1)) / far),
  };
}
const clear = (where: Point, index: number, at: readonly Point[]): boolean =>
  at.every((other, k) => k === index || !within(other, where, width - 2));

// One stone sent (dx, dz) on its way, if it can go: up against another it shoves that along too, and if that will not move it slides round it.
function sent(
  stones: Stones,
  index: number,
  dx: number,
  dz: number,
): readonly Point[] | null {
  const from = stones.at[index];
  if (from === undefined) return null;
  let to = onFloor({ x: from.x + dx, z: from.z + dz });
  let at = stones.at;
  for (let k = 0; k < stoneCount; k += 1) {
    const other = at[k];
    if (k === index || other === undefined || !within(other, to, width - 1))
      continue;
    const shoved = onFloor(apart(other, to));
    const next = at.map((one, j) =>
      j === k ? shoved : j === index ? to : one,
    );
    if (!has(stones.set, k) && clear(shoved, k, next)) at = next;
    else to = onFloor(apart(to, other));
  }
  return clear(to, index, at)
    ? at.map((one, k) => (k === index ? to : one))
    : null;
}

// One stone pushed from where the dragon is, by so much.
function pushed(
  stones: Stones,
  index: number,
  dragon: Point,
  by: number,
): readonly Point[] {
  const from = stones.at[index];
  if (from === undefined) return stones.at;
  const far = Math.max(1, rootOf(distanceSquared(from, dragon)));
  const dx = Math.trunc(((from.x - dragon.x) * by) / far);
  const dz = Math.trunc(((from.z - dragon.z) * by) / far);
  const ahead = sent(stones, index, dx, dz);
  const gone = ahead?.[index];
  // Head on against something that will not give, it rolls off to one side of it.
  if (gone !== undefined && !within(gone, from, Math.trunc(by / 4)))
    return ahead ?? stones.at;
  for (const side of [1, -1]) {
    const round = sent(
      stones,
      index,
      Math.trunc((-dz * side) / 2),
      Math.trunc((dx * side) / 2),
    );
    const where = round?.[index];
    if (
      round !== null &&
      where !== undefined &&
      !within(where, from, Math.trunc(by / 4))
    )
      return round;
  }
  return ahead ?? stones.at;
}

// Any stone near enough to the socket that wants it settles into it.
function settled(stones: Stones): Stones {
  let now = stones;
  for (let k = 0; k < stoneCount; k += 1) {
    const home = sockets[now.pattern.indexOf(k)];
    const stone = now.at[k];
    if (home === undefined || stone === undefined || has(now.set, k)) continue;
    if (!within(stone, home, settles) || !clear(home, k, now.at)) continue;
    now = {
      ...now,
      at: now.at.map((one, j) => (j === k ? home : one)),
      set: now.set | (1 << k),
    };
  }
  return now;
}

// One tick of the dragon against the stones.
function push(state: PlayState, stones: Stones): PlayState {
  let here: Point = { x: state.x, z: state.z };
  let now = stones;
  const blocking = solids(state);
  for (let k = 0; k < stoneCount; k += 1) {
    const stone = now.at[k];
    if (stone === undefined) continue;
    const far = rootOf(distanceSquared(here, stone));
    if (far >= touching) continue;
    if (!has(now.set, k)) {
      const [hx, hz] = headings[state.facing] ?? [0, -1_000];
      // (Standing in the very middle of it, it goes the way the dragon looks.)
      const behind =
        far > 0
          ? here
          : {
              x: stone.x - Math.trunc(hx / 10),
              z: stone.z - Math.trunc(hz / 10),
            };
      const by = Math.min(pushMost, Math.trunc(((touching - far) * 3) / 4));
      now = settled({ ...now, at: pushed(now, k, behind, by) });
    }
    const to = now.at[k] ?? stone;
    // Whatever of it the stone did not give way to, the dragon does.
    const left = rootOf(distanceSquared(here, to));
    if (left >= touching || left === 0) continue;
    const back = {
      x: to.x + Math.trunc(((here.x - to.x) * touching) / left),
      z: to.z + Math.trunc(((here.z - to.z) * touching) / left),
    };
    if (standable(back, blocking)) here = back;
  }
  return now === stones && here.x === state.x && here.z === state.z
    ? state
    : {
        ...state,
        ...here,
        lair: state.lair === null ? null : { ...state.lair, stones: now },
      };
}

const film = (state: PlayState, moment: number, lair: Lair): PlayState => ({
  ...state,
  breathing: false,
  charge: 0,
  charging: false,
  lair,
  moment,
  momentAt: state.tick,
});

export function stonesTick(state: PlayState): PlayState {
  const { lair } = state;
  if (lair === null || lair.stage !== 2 || inMoment(state)) return state;
  const { stones } = lair;
  if (stones === null)
    return floorCleared(lair)
      ? film(state, stonesMoment, {
          ...lair,
          // Any bananas still about run for it.
          guards: lair.guards.filter((guard) => !about(guard)),
          stones: {
            at: stoneStarts,
            born: -1,
            pattern: pickPattern(state.rng),
            set: 0,
          },
        })
      : state;
  // Hatched, there is nothing left of them but shells. And a dragon in the air goes over them.
  if (stones.born >= 0 || state.airborne > 0) return state;
  const next = push(state, stones);
  const after = next.lair;
  if (after === null || after.stones?.set !== allStones) return next;
  // It stands back from them, to see.
  return film({ ...next, facing: 8, x: lookOn.x, z: lookOn.z }, babiesMoment, {
    ...after,
    stones: { ...after.stones, born: next.tick },
  });
}
