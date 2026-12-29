import {
  homes,
  type FighterRow,
  type Home,
  type Style,
  type Weight,
} from "./fighter-types.ts";
import { isKindName, type KindName } from "./kinds.ts";

// A roster line ("id home weight style power speed technique toughness charisma finisher second third") read into a row. A line that
// does not read is a mistake in the roster itself, so it stops the game loading rather than playing on wrong.

const styles: readonly Style[] = ["B", "H", "P", "S", "T"];
const isHome = (word: string): word is Home =>
  homes.some((home) => home === word);
const isStyle = (word: string): word is Style =>
  styles.some((style) => style === word);
const weights: readonly Weight[] = [0, 1, 2, 3];

function stat(word: string | undefined): number {
  const value = Number(word);
  if (!Number.isInteger(value) || value < 1 || value > 10)
    throw new RangeError(`A stat must be 1 to 10, not ${String(word)}.`);
  return value;
}

function kind(word: string | undefined): KindName {
  if (word === undefined || !isKindName(word))
    throw new RangeError(`No move kind is called ${String(word)}.`);
  return word;
}

export function parseRow(line: string): FighterRow {
  const [id, home, weight, style, ...rest] = line.split(" ");
  const found = weights.find((each) => String(each) === weight);
  if (id === undefined || home === undefined || !isHome(home))
    throw new RangeError(`A roster line has no home: ${line}`);
  if (found === undefined || style === undefined || !isStyle(style))
    throw new RangeError(`A roster line has no weight or style: ${line}`);
  if (rest.length !== 8)
    throw new RangeError(
      `A roster line needs five stats and three moves: ${line}`,
    );
  const [pow, spd, tec, tou, cha, first, second, third] = rest;
  return [
    id,
    home,
    found,
    style,
    [stat(pow), stat(spd), stat(tec), stat(tou), stat(cha)],
    [kind(first), kind(second), kind(third)],
  ];
}

export const parseRows = (lines: readonly string[]): readonly FighterRow[] =>
  lines.map(parseRow);
