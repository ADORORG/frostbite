import { fighterAt, fighterCount, playable } from "./fighters.ts";

// The Fate Gate: twenty-one glowing symbols on the gate at the end of the cave. Each calls to its own kind of wrestler: those who have
// most of what it stands for, and then of a second thing; and the first, the Genesis Block, to everybody. A symbol picked there, with the
// run's own luck, matches the player to one of the wrestlers it calls (and so to the hometown their Road starts from).

export const fateSymbols = 21;
// A Road's first choice is a wrestler's index, or this plus a symbol.
export const fateBase = 1_000;
// How many a symbol calls.
export const called = 40;

// What each symbol stands for, first and second (0 power, 1 speed, 2 technique, 3 toughness, 4 charisma), in the order they are on the
// gate; null for everybody.
export const callings: readonly (readonly [number, number] | null)[] = [
  null,
  [3, 2],
  [2, 4],
  [2, 1],
  [1, 4],
  [1, 0],
  [3, 4],
  [4, 1],
  [0, 3],
  [0, 1],
  [3, 0],
  [0, 2],
  [1, 2],
  [4, 3],
  [0, 4],
  [1, 3],
  [2, 3],
  [3, 1],
  [2, 0],
  [4, 2],
  [4, 0],
];

const everybody: readonly number[] = Array.from(
  { length: fighterCount },
  (_, index) => index,
).filter(playable);

const callOf = (
  calling: readonly [number, number] | null,
): readonly number[] => {
  if (calling === null) return everybody;
  const [first, second] = calling;
  const much = (index: number): number => {
    // (Multiplied, so a lot of the one does not make up for none of the other.)
    const { stats } = fighterAt(index);
    return (stats[first] ?? 0) ** 3 * (stats[second] ?? 0) ** 2;
  };
  return [...everybody]
    .sort((a, b) => much(b) - much(a) || a - b)
    .slice(0, called);
};
const pools: readonly (readonly number[])[] = callings.map(callOf);

// Everybody a symbol calls.
export const calledBy = (symbol: number): readonly number[] =>
  pools[symbol] ?? everybody;

export function fated(luck: number, symbol: number): number {
  const pool = calledBy(symbol);
  return pool[luck % pool.length] ?? 0;
}
