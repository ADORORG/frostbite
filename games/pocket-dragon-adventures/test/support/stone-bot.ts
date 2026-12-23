import {
  distanceSquared,
  headingTo,
  type Point,
  within,
} from "../../src/rules/geometry.ts";
import { sockets } from "../../src/rules/places.ts";
import { has } from "../../src/rules/state.ts";
import type { PlayState, Stones } from "../../src/rules/types.ts";
import { solids, standable } from "../../src/rules/world.ts";
import type { BotHands } from "./bot.ts";
import { walkTo } from "./detour.ts";

// The bot at the coloured stones: one after another, it finds its way round behind a stone, as anybody who can see the floor would, and walks
// it into its socket, stepping round again whenever it has drifted off the line.
const behind = 1_100;
const cell = 300;
const [wide, deep] = [66, 58];
const corner = { x: -3_600, z: -215_400 };
const spotOf = (index: number): Point => ({
  x: corner.x + (index % wide) * cell,
  z: corner.z + Math.floor(index / wide) * cell,
});

// Where there is floor to stand on, worked out once for each lot of solid things there are.
const grounds = new Map<string, readonly boolean[]>();
function ground(state: PlayState): readonly boolean[] {
  const blocks = solids(state);
  const key = blocks
    .map(({ x0, x1, z0, z1 }) => [x0, x1, z0, z1].join(" "))
    .join();
  const known =
    grounds.get(key) ??
    Array.from({ length: wide * deep }, (_, index) =>
      standable(spotOf(index), blocks),
    );
  grounds.set(key, known);
  return known;
}

// The next place to walk to on the shortest way from one place to another, keeping off every stone.
function onTheWay(state: PlayState, to: Point, stones: Stones): Point {
  const open = ground(state).map(
    (free, index) =>
      free && stones.at.every((stone) => !within(spotOf(index), stone, 940)),
  );
  const nearest = (place: Point): number => {
    let best = -1;
    let least = Number.POSITIVE_INFINITY;
    open.forEach((free, index) => {
      const far = distanceSquared(spotOf(index), place);
      if (free && far < least) [best, least] = [index, far];
    });
    return best;
  };
  // Worked back from the end, so each place knows the next.
  const [from, end] = [nearest(state), nearest(to)];
  const next = new Map<number, number>([[end, end]]);
  const line = [end];
  for (const index of line) {
    if (index === from) break;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const) {
      const x = (index % wide) + dx;
      const z = Math.floor(index / wide) + dz;
      const other = z * wide + x;
      if (x < 0 || x >= wide || z < 0 || z >= deep) continue;
      if (open[other] !== true || next.has(other)) continue;
      next.set(other, index);
      line.push(other);
    }
  }
  let at = from;
  for (let k = 0; k < 2; k += 1) at = next.get(at) ?? at;
  return at === end ? to : spotOf(at);
}

export function pushStones(
  hands: BotHands,
  state: PlayState,
  stones: Stones,
): void {
  hands.fire(false);
  hands.run(false);
  const k = stones.at.findIndex((_, index) => !has(stones.set, index));
  const stone = stones.at[k];
  const home = sockets[stones.pattern.indexOf(k)];
  if (stone === undefined || home === undefined) return;
  // (From across the floor it goes round the rocket's rail like anyone.)
  if (state.x < corner.x || state.z < corner.z) {
    walkTo(hands, stone);
    return;
  }
  // Straight at its socket; or, when there is no room to stand behind it for that, the nearest way to it that there is room for.
  const blocks = solids(state);
  const straight = Math.atan2(home.x - stone.x, home.z - stone.z);
  const ways = [0, 0.8, -0.8, 1.5, -1.5, 2.3, -2.3].map((turn) => {
    const [ux, uz] = [Math.sin(straight + turn), Math.cos(straight + turn)];
    const post = {
      x: Math.round(stone.x - ux * behind),
      z: Math.round(stone.z - uz * behind),
    };
    const free =
      standable(post, blocks) &&
      stones.at.every((other) => !within(other, post, 930));
    return { free, post, ux, uz };
  });
  const { post, ux, uz } = ways.find(({ free }) => free) ?? {
    post: stone,
    ux: 0,
    uz: 1,
  };
  const [dx, dz] = [stone.x - state.x, stone.z - state.z];
  const off = Math.abs(dx * uz - dz * ux);
  if (dx * ux + dz * uz > 500 && off < 260 && within(state, stone, 1_400))
    hands.way(
      headingTo(state, { x: stone.x + ux * 2_000, z: stone.z + uz * 2_000 }),
    );
  else hands.way(headingTo(state, onTheWay(state, post, stones)));
}
