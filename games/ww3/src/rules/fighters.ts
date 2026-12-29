import type { Fighter, FighterRow, Style, Tier } from "./fighter-types.ts";
import { classicLegendRows, classicRows } from "./fighters-classic.ts";
import { funRows, hussRows, legendRows, npcRows } from "./fighters-more.ts";
import { mainRows } from "./fighters-main.ts";
import { popRows } from "./fighters-pop.ts";
import { kinds, type Category, type KindName } from "./kinds.ts";

// The whole roster as the rules number it: the main roster and the rest of the compendium's, then the fun and hidden and the guest
// wave, then the Legends, then the two enforcers, then the HUSS triplets. A wrestler's place in this list is the number a run record names them by.

type Defaults = Readonly<Record<Category, KindName>>;
const fallbacks: Readonly<Record<Style, Defaults>> = {
  B: {
    aerial: "elbowdrop",
    hold: "lock",
    run: "lariat",
    strike: "chop",
    throw: "suplex",
  },
  H: {
    aerial: "moonsault",
    hold: "lock",
    run: "crossbody",
    strike: "superkick",
    throw: "rana",
  },
  P: {
    aerial: "splash",
    hold: "bearhug",
    run: "lariat",
    strike: "forearm",
    throw: "slam",
  },
  S: {
    aerial: "elbowdrop",
    hold: "lock",
    run: "spear",
    strike: "forearm",
    throw: "slam",
  },
  T: {
    aerial: "elbowdrop",
    hold: "crab",
    run: "shoulder",
    strike: "forearm",
    throw: "suplex",
  },
};

// The move a wrestler uses for one category of attack: the first of their two signatures in it, or their style's fallback.
function slot(row: FighterRow, category: Category): KindName {
  const [, , , style, , [, first, second]] = row;
  if (kinds[first].category === category) return first;
  if (kinds[second].category === category) return second;
  return fallbacks[style][category];
}

function fighterOf(row: FighterRow, index: number, tier: Tier): Fighter {
  const [id, home, weight, style, stats, moves] = row;
  return {
    dive: slot(row, "aerial"),
    finisher: moves[0],
    hold: slot(row, "hold"),
    home,
    id,
    index,
    moves,
    run: slot(row, "run"),
    stats,
    strike: slot(row, "strike"),
    style,
    tier,
    toss: slot(row, "throw"),
    weight,
  };
}

const tiered: readonly (readonly [FighterRow, Tier])[] = [
  ...[...mainRows, ...classicRows].map((row) => [row, "main"] as const),
  ...[...funRows, ...popRows].map((row) => [row, "fun"] as const),
  ...[...legendRows, ...classicLegendRows].map(
    (row) => [row, "legend"] as const,
  ),
  ...npcRows.map((row) => [row, "npc"] as const),
  ...hussRows.map((row) => [row, "fun"] as const),
];

export const fighters: readonly Fighter[] = tiered.map(([row, tier], index) =>
  fighterOf(row, index, tier),
);

export const fighterCount = fighters.length;

const byId = new Map(fighters.map((fighter) => [fighter.id, fighter]));

export function fighterById(id: string): Fighter | undefined {
  return byId.get(id);
}

// The wrestler at a number the rules have already checked is in range; anything else is the first wrestler.
export function fighterAt(index: number): Fighter {
  const found = fighters[index];
  if (found !== undefined) return found;
  const first = fighters[0];
  if (first === undefined) throw new RangeError("The roster is empty.");
  return first;
}

export const isFighterIndex = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 0 &&
  value < fighterCount;

// Every playable wrestler (the enforcers only ever stand in the Commissioner's way).
export const playable = (index: number): boolean =>
  isFighterIndex(index) && fighterAt(index).tier !== "npc";

export const idOf = (id: string): number => fighterById(id)?.index ?? 0;
