import { hussLooks } from "./huss.ts";
import { lookLines } from "./look-lines.ts";
import { moreLookLines } from "./look-lines-more.ts";

// A wrestler's look and entrance theme, read from their line. The words are checked against these lists, so a typing slip in the
// roster stops the game loading instead of drawing someone wrong.

export const species = [
  "human",
  "robot",
  "fox",
  "kraken",
  "pixel",
  "ape",
  "block",
  "cat",
  "blob",
  "dog",
  "hippo",
  "squirrel",
  "frog",
  "penguin",
  "whale",
  "alien",
  "bird",
  "dragon",
] as const;
export const bodies = ["m", "f", "x"] as const;
export const hairs = [
  "none",
  "fade",
  "short",
  "slick",
  "curly",
  "spiky",
  "mohawk",
  "long",
  "bob",
  "ponytail",
  "bun",
  "braids",
  "locs",
  "twists",
  "afro",
  "puffs",
  "leafy",
  "split",
] as const;
export const gears = [
  "none",
  "horn",
  "shades",
  "samurai",
  "hood",
  "glasses",
  "helmet",
  "ninja",
  "mask",
  "visor",
  "chef",
  "laurel",
  "tricorn",
  "noggles",
  "cap",
  "luchador",
  "headband",
  "knit",
  "beanie",
  "bandana",
  "crown",
  "goggles",
  "cowboy",
  "wizard",
  "tiara",
  "headset",
  "wraps",
  "gnome",
  "viking",
  "alarm",
] as const;
export const tops = [
  "bare",
  "singlet",
  "crop",
  "jacket",
  "suit",
  "tee",
  "armor",
  "robe",
  "gi",
  "vest",
  "apron",
  "trench",
  "hoodie",
  "tracksuit",
] as const;
export const bottoms = [
  "trunks",
  "shorts",
  "tights",
  "pants",
  "hakama",
] as const;
export const extras = [
  "none",
  "chain",
  "gloves",
  "hammer",
  "briefcase",
  "shield",
  "cape",
  "tail",
  "mic",
  "padlock",
  "belt",
  "scarf",
  "key",
  "gavel",
  "board",
  "sword",
  "wings",
  "sandwich",
  "magnifier",
  "pickaxe",
  "wand",
  "guitar",
  "ringlight",
] as const;
export const faces = ["clean", "beard", "stache"] as const;
export const genres = [
  "trap",
  "metal",
  "synthwave",
  "chiptune",
  "orchestral",
  "eurodance",
  "dnb",
  "surf",
  "taiko",
  "ambient",
  "march",
  "funk",
  "jazz",
  "industrial",
  "hyperpop",
  "drill",
  "country",
  "dubstep",
  "polka",
  "shanty",
  "doom",
  "swing",
  "disco",
  "mariachi",
  "lofi",
  "punk",
  "ska",
  "pop",
  "grunge",
  "rock",
] as const;

export type Species = (typeof species)[number];
export type Hair = (typeof hairs)[number];
export type Gear = (typeof gears)[number];
export type Top = (typeof tops)[number];
export type Bottom = (typeof bottoms)[number];
export type Extra = (typeof extras)[number];
export type Face = (typeof faces)[number];
export type Genre = (typeof genres)[number];

export interface Look {
  readonly species: Species;
  readonly body: (typeof bodies)[number];
  readonly skin: string;
  readonly hair: Hair;
  readonly hairColour: string;
  readonly gear: Gear;
  readonly top: Top;
  readonly bottom: Bottom;
  readonly extra: Extra;
  readonly face: Face;
  readonly colours: readonly [string, string, string];
  readonly mark: string;
}

export interface Theme {
  readonly genre: Genre;
  readonly tempo: number;
  readonly root: number;
}

function oneOf<T extends string>(
  list: readonly T[],
  word: string | undefined,
  what: string,
): T {
  const found = list.find((each) => each === word);
  if (found === undefined)
    throw new RangeError(`No ${what} is called ${String(word)}.`);
  return found;
}

function colour(word: string | undefined): string {
  if (word === undefined || !/^#[0-9a-f]{6}$/u.test(word))
    throw new RangeError(`Not a colour: ${String(word)}.`);
  return word;
}

function whole(word: string | undefined, low: number, high: number): number {
  const value = Number(word);
  if (!Number.isInteger(value) || value < low || value > high)
    throw new RangeError(`Out of range: ${String(word)}.`);
  return value;
}

export interface LookEntry {
  readonly id: string;
  readonly look: Look;
  readonly theme: Theme;
}

export function parseLook(line: string): LookEntry {
  const words = line.split(" ");
  if (words.length !== 18)
    throw new RangeError(`A look line needs eighteen words: ${line}`);
  const [
    id = "",
    kind,
    body,
    skin,
    hair,
    hairColour,
    gear,
    top,
    bottom,
    extra,
    face,
    main,
    second,
    accent,
    mark = "",
    genre,
    tempo,
    root,
  ] = words;
  return {
    id,
    look: {
      body: oneOf(bodies, body, "body"),
      bottom: oneOf(bottoms, bottom, "bottom"),
      colours: [colour(main), colour(second), colour(accent)],
      extra: oneOf(extras, extra, "extra"),
      face: oneOf(faces, face, "face"),
      gear: oneOf(gears, gear, "gear"),
      hair: oneOf(hairs, hair, "hair"),
      hairColour: colour(hairColour),
      mark,
      skin: colour(skin),
      species: oneOf(species, kind, "species"),
      top: oneOf(tops, top, "top"),
    },
    theme: {
      genre: oneOf(genres, genre, "genre"),
      root: whole(root, 24, 72),
      tempo: whole(tempo, 60, 200),
    },
  };
}

export const looks: readonly LookEntry[] = [
  ...lookLines,
  ...moreLookLines,
  ...hussLooks,
].map(parseLook);
