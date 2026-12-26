import type { RunInput } from "@frostbite/game-sdk/run-record";

// How a run is written down. The platform takes a record of at most 64 KB, and both quests played through are thousands of moves, so a
// record holds them packed: a `moves` input is one line of text, and each move in it is the ticks since the move before (in base
// thirty-six, in capitals, nothing when it came on the same tick), a small letter for its kind, and one more digit for those that carry a
// number (a way to walk, one up from -1; on or off). Some three letters a move, and unpacked it is exactly the inputs that were made.
const kinds = {
  a: "act",
  b: "blast",
  c: "call",
  d: "drink",
  e: "end",
  f: "fire",
  h: "hop",
  m: "move",
  o: "roll",
  r: "run",
  s: "super",
  v: "vision",
  y: "fly",
} as const;
type Letter = keyof typeof kinds;
export type MoveKind = (typeof kinds)[Letter];
const letters = new Map<string, Letter>(
  (Object.keys(kinds) as Letter[]).map((letter) => [kinds[letter], letter]),
);
// The field each kind carries besides its tick, and what is added to it to make a digit of it.
const carries: Readonly<
  Partial<Record<Letter, readonly [field: "on" | "way", up: number]>>
> = {
  b: ["on", 0],
  f: ["on", 0],
  m: ["way", 1],
  r: ["on", 0],
  y: ["on", 0],
};
export const movesType = "moves";
const base = 36;
const oneMove = /([0-9A-Z]{0,4})([a-z])/uy;

const isLetter = (text: string): text is Letter => Object.hasOwn(kinds, text);
const written = (value: number): string => value.toString(base).toUpperCase();

export interface Move {
  readonly type: string;
  readonly data: Readonly<Record<string, number>>;
}

// One move, written down after another made on tick `since`; null for one that cannot be.
export function writeMove(move: Move, since: number): string | null {
  const letter = letters.get(move.type);
  const { tick } = move.data;
  if (letter === undefined || tick === undefined || tick < since) return null;
  const gap = tick === since ? "" : written(tick - since);
  const carried = carries[letter];
  if (carried === undefined) return `${gap}${letter}`;
  const value = move.data[carried[0]];
  return value === undefined
    ? null
    : `${gap}${letter}${written(value + carried[1])}`;
}

// The moves in a line of text, the first counted from tick `since`; or null where it is not one.
export function readMoves(text: string, since: number): readonly Move[] | null {
  const moves: Move[] = [];
  let tick = since;
  let at = 0;
  while (at < text.length) {
    oneMove.lastIndex = at;
    const found = oneMove.exec(text);
    const letter = found?.[2] ?? "";
    if (found === null || !isLetter(letter)) return null;
    at = oneMove.lastIndex;
    tick += found[1] === "" ? 0 : Number.parseInt(found[1] ?? "", base);
    const carried = carries[letter];
    if (carried === undefined) {
      moves.push({ data: { tick }, type: kinds[letter] });
      continue;
    }
    const value = Number.parseInt(text.charAt(at), base);
    if (Number.isNaN(value)) return null;
    at += 1;
    moves.push({
      data: { [carried[0]]: value - carried[1], tick },
      type: kinds[letter],
    });
  }
  return moves;
}

// Every move of a record, unpacked, in order.
export function movesOf(inputs: readonly RunInput[]): readonly Move[] {
  const all: Move[] = [];
  for (const { data, type } of inputs) {
    if (type !== movesType || typeof data !== "string") continue;
    all.push(...(readMoves(data, all.at(-1)?.data.tick ?? 0) ?? []));
  }
  return all;
}
