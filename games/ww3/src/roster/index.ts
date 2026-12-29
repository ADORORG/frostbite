import { fighters } from "../rules/fighters.ts";
import type { Fighter } from "../rules/fighter-types.ts";
import { hussWords } from "./huss.ts";
import { looks, type Look, type Theme } from "./looks.ts";
import { classicWords } from "./words-classic.ts";
import { mainWords } from "./words-main.ts";
import { moreWords } from "./words-more.ts";
import { popWords } from "./words-pop.ts";

// The whole roster as the page shows it: the rules' numbers for each wrestler joined, by id, to their words, look and theme. Every
// wrestler must have exactly one line of words and one look, and no line may name someone the rules do not, or the game stops loading.
export interface Wrestler {
  readonly fighter: Fighter;
  readonly name: string;
  readonly nick: string;
  readonly moves: readonly [string, string, string];
  readonly bio: string;
  readonly promo: string;
  readonly look: Look;
  readonly theme: Theme;
}

interface Words {
  readonly name: string;
  readonly nick: string;
  readonly moves: readonly [string, string, string];
  readonly bio: string;
  readonly promo: string;
}

function wordsOf(line: string): readonly [string, Words] {
  const [id = "", name, nick, first, second, third, bio, promo, ...rest] =
    line.split("|");
  if (
    name === undefined ||
    nick === undefined ||
    first === undefined ||
    second === undefined ||
    third === undefined ||
    bio === undefined ||
    promo === undefined ||
    rest.length > 0
  )
    throw new RangeError(`A line of words needs eight parts: ${line}`);
  return [id, { bio, moves: [first, second, third], name, nick, promo }];
}

const lines = [
  ...mainWords,
  ...moreWords,
  ...classicWords,
  ...popWords,
  ...hussWords,
];
const wordsById = new Map(lines.map(wordsOf));
const looksById = new Map(looks.map((entry) => [entry.id, entry]));

function wrestler(fighter: Fighter): Wrestler {
  const words = wordsById.get(fighter.id);
  const looked = looksById.get(fighter.id);
  if (words === undefined || looked === undefined)
    throw new RangeError(
      `The roster's words or look are missing for ${fighter.id}.`,
    );
  return { ...words, fighter, look: looked.look, theme: looked.theme };
}

export const roster: readonly Wrestler[] = fighters.map(wrestler);

if (
  wordsById.size !== lines.length ||
  wordsById.size !== roster.length ||
  looksById.size !== looks.length ||
  looksById.size !== roster.length
)
  throw new RangeError(
    "The roster's words or looks name someone twice or someone the rules do not.",
  );

export function wrestlerOf(index: number): Wrestler {
  const found = roster[index] ?? roster[0];
  if (found === undefined) throw new RangeError("The roster is empty.");
  return found;
}

// The homes, by name, as the select screen and the story say them.
export const homeNames: Readonly<Record<string, string>> = {
  badlands: "The Rug Badlands",
  exchange: "Exchange Row",
  falls: "Satoshi Falls",
  foundry: "The Foundry",
  genesis: "The Genesis Vault",
  harbor: "Mint Harbor",
  hype: "Hype City",
  isles: "Interchain Isles",
  social: "The Social",
  strip: "The Strip",
  swamp: "The Meme Swamp",
  undercity: "Cypherpunk Undercity",
  wilds: "The Cryptid Wilds",
};
