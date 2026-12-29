import type { Box } from "../rules/geometry.ts";
import { about } from "../rules/guards.ts";
import { allKeys, mayRise } from "../rules/lair.ts";
import {
  answerStones,
  balcony,
  cores,
  floorsOf,
  gifts,
  grounds,
  lairDoor,
  lairFinds,
  lairGate,
  lamps,
  lifts,
  loft,
  loftHole,
  pumps,
  riddleStone,
  sockets,
  tablet,
} from "../rules/places.ts";
import {
  acrossAt,
  isGood,
  roadHalf,
  roadLong,
  roadStart,
  roadX,
} from "../rules/road.ts";
import { has } from "../rules/state.ts";
import { stoneColours } from "../view/lair/stone-colours.ts";
import type { Chase, Lair, PlayState } from "../rules/types.ts";
import { lairSolids, loftSolids } from "../rules/world.ts";

// The places apart from the Depths as a map shows them: the ground (its floor, what stands on it) and a dot for everything that matters
// there. The round map in the corner and the flat map draw the same chart. The road is shown from further off than the rooms are.
export interface Chart {
  readonly floors: readonly Box[];
  readonly solids: readonly Box[];
  readonly dots: readonly {
    readonly x: number;
    readonly z: number;
    // How big (1 is a shard, 3 an egg).
    readonly big: number;
    readonly colour: string;
  }[];
  // How many times as much ground it shows.
  readonly wide: number;
}
type Dot = Chart["dots"][number];

const tints = {
  bad: "#ff5a3a",
  calm: "#ffbe4a",
  fuel: "#ff9a2a",
  gift: "#ffd84a",
  good: "#6ff6ff",
  key: "#fff3c4",
  life: "#ff5a8a",
  way: "#7dffb0",
} as const;

const roadWide = 4;
const stretch = 3_000;
function road(state: PlayState, chase: Chase): Chart {
  const near = (s: number): boolean =>
    s > chase.s - 40_000 && s < chase.s + 80_000;
  const first = Math.max(0, Math.trunc((chase.s - 40_000) / stretch));
  const last = Math.trunc(Math.min(roadLong, chase.s + 80_000) / stretch);
  const floors = Array.from({ length: Math.max(0, last - first) }, (_, k) => {
    const s = (first + k) * stretch;
    const middle = roadX(s + stretch / 2);
    return {
      x0: middle - roadHalf,
      x1: middle + roadHalf,
      z0: roadStart - s - stretch,
      z1: roadStart - s,
    };
  });
  const dots: Dot[] = [];
  chase.course.items.forEach((item, index) => {
    if (chase.gone[index] !== 0 || !near(item.s)) return;
    dots.push({
      big: 1.6,
      colour:
        item.kind === "diesel"
          ? tints.fuel
          : isGood(item.kind) || item.kind === "box"
            ? tints.good
            : tints.bad,
      x: roadX(item.s) + acrossAt(item, state.tick),
      z: roadStart - item.s,
    });
  });
  for (const stone of chase.hail)
    dots.push({
      big: 1.2,
      colour: tints.bad,
      x: roadX(stone.z) + stone.x,
      z: roadStart - stone.z,
    });
  return { dots, floors, solids: [], wide: roadWide };
}

function lairDots(state: PlayState, lair: Lair): readonly Dot[] {
  const dots: Dot[] = [];
  const put = (
    at: { readonly x: number; readonly z: number },
    big: number,
    colour: string,
  ): void => void dots.push({ big, colour, x: at.x, z: at.z });
  if (lair.stage === 0) {
    put(riddleStone, 2.2, tints.good);
    lamps.forEach((lamp, index) =>
      put(lamp, 2, has(lair.lamps, index) ? tints.calm : "#5f6a78"),
    );
    lair.keyAt.forEach((key, index) => {
      if (key !== null && !has(lair.keys, index)) put(key, 2.6, tints.key);
    });
    put(lairGate, 2.6, lair.keys === allKeys ? tints.way : "#8a5a9a");
  }
  if (lair.stage === 1) {
    put(tablet, 2.2, tints.good);
    for (const stone of answerStones) put(stone, 2.2, tints.calm);
  }
  if (lair.stage === 2)
    pumps.forEach((pump, index) =>
      put(pump, 3, has(lair.pumps, index) ? "#5f6a78" : tints.bad),
    );
  const { stones } = lair;
  if (lair.stage === 2 && stones !== null && stones.born < 0)
    stones.at.forEach((stone, k) => {
      const hue = stoneColours[k] ?? tints.good;
      const home = sockets[stones.pattern.indexOf(k)];
      if (home !== undefined) put(home, 1.6, hue);
      if (!has(stones.set, k)) put(stone, 3, hue);
    });
  if (lair.stage === 3) {
    cores.forEach((core, index) =>
      put(core, 3, has(lair.cores, index) ? "#5f6a78" : tints.good),
    );
    lairFinds.forEach((find, index) => {
      if (!has(lair.found, index)) put(find, 1.6, tints.life);
    });
    put(balcony, 3, "#e7a6ff");
    put(lairDoor, 1.6, "#8a5a9a");
    if (lair.aim !== null && state.world >= lair.laserAt)
      put(lair.aim, 2.4, tints.bad);
  }
  const lift = lifts[lair.stage - 1];
  if (lift !== undefined) put(lift, 2.8, mayRise(lair) ? tints.way : "#8a5a9a");
  for (const guard of lair.guards) if (about(guard)) put(guard, 2, tints.bad);
  for (const glob of lair.globs) put(glob, 1.4, "#8dff3a");
  return dots;
}

export function chartOf(state: PlayState): Chart | null {
  if (state.phase === "chase" && state.chase !== null)
    return road(state, state.chase);
  if (state.phase === "lair" && state.lair !== null) {
    const { lair } = state;
    const floor = [grounds, ...floorsOf][lair.stage] ?? grounds;
    const on = (solid: Box): boolean =>
      solid.x1 > floor.x0 &&
      solid.x0 < floor.x1 &&
      solid.z1 > floor.z0 &&
      solid.z0 < floor.z1;
    return {
      dots: lairDots(state, lair),
      floors: [floor],
      solids: lairSolids.filter(on),
      wide: 1,
    };
  }
  if (!state.aloft) return null;
  return {
    dots: [
      ...gifts.flatMap(({ where }, index) =>
        has(state.gifts, index)
          ? []
          : [{ big: 2.4, colour: tints.gift, x: where.x, z: where.z }],
      ),
      { big: 2.8, colour: tints.way, x: loftHole.x, z: loftHole.z },
    ],
    floors: [loft],
    solids: loftSolids,
    wide: 1,
  };
}
