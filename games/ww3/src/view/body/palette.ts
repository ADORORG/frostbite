import { Color } from "three";

import type { Look, Species, Top, Bottom } from "../../roster/looks.ts";
import type { Region } from "./shape.ts";

// What a wrestler wears, region by region: the top in their main colour over the chest, belly and arms it covers; the trunks, shorts or
// tights in their second colour (a singlet carries the main colour all the way down); kneepads and boots to match; wrist tape on bare
// arms; the waistband in the accent. (An animal's head is coloured by these regions too.)

export interface Dress {
  readonly colour: Readonly<Record<Region, string>>;
  readonly main: string;
  readonly second: string;
  readonly accent: string;
  readonly skin: string;
  readonly hair: string;
  readonly dark: string;
}

export const shade = (hex: string, by: number): string => {
  const colour = new Color(hex);
  const toward = by >= 1 ? new Color("#ffffff") : new Color("#000000");
  return `#${colour.lerp(toward, by >= 1 ? Math.min(1, by - 1) : 1 - by).getHexString()}`;
};

// Which of chest, belly, sleeve and forearm each top covers.
const covers: Readonly<Record<Top, readonly [number, number, number, number]>> =
  {
    apron: [1, 1, 0, 0],
    armor: [1, 1, 1, 1],
    bare: [0, 0, 0, 0],
    crop: [1, 0, 0, 0],
    gi: [1, 1, 1, 1],
    hoodie: [1, 1, 1, 1],
    jacket: [1, 1, 1, 1],
    robe: [1, 1, 1, 1],
    singlet: [1, 1, 0, 0],
    suit: [1, 1, 1, 1],
    tee: [1, 1, 1, 0],
    tracksuit: [1, 1, 1, 1],
    trench: [1, 1, 1, 1],
    vest: [1, 1, 0, 0],
  };
// Which of thigh and shin each bottom covers.
const legs: Readonly<Record<Bottom, readonly [number, number]>> = {
  hakama: [1, 1],
  pants: [1, 1],
  shorts: [1, 0],
  tights: [1, 1],
  trunks: [0, 0],
};

// The lighter fur or skin of a snout, a belly-coloured throat, and the colour of a nose, beak or horns.
const muzzles: Readonly<Partial<Record<Species, string>>> = {
  bird: "#f4e6c8",
  fox: "#fbf3e6",
  penguin: "#f7f3ea",
};
const horns: Readonly<Partial<Record<Species, string>>> = {
  alien: "#7dffb0",
  bird: "#f2a33a",
  cat: "#e88f9e",
  dragon: "#efe2c4",
  penguin: "#f2a33a",
};

export function dressOf(look: Look): Dress {
  const [main, second, accent] = look.colours;
  const skin = look.skin;
  const [chest, belly, sleeve, forearm] = covers[look.top];
  const [thigh, shin] = legs[look.bottom];
  const bottom = look.top === "singlet" ? main : second;
  const pick = (covered: number, colour: string): string =>
    covered > 0 ? colour : skin;
  const padded = look.bottom === "trunks" || look.bottom === "shorts";
  const colour: Record<Region, string> = {
    belly: pick(belly, main),
    belt: accent,
    boots: look.bottom === "hakama" ? "#2b2421" : shade(bottom, 0.82),
    chest: pick(chest, main),
    cuff: forearm > 0 ? accent : "#f3eee4",
    forearm: pick(forearm, main),
    hand: look.extra === "gloves" ? accent : skin,
    horn: horns[look.species] ?? "#2a1a14",
    knee: padded ? shade(bottom, 0.55) : shade(bottom, 0.9),
    muzzle: muzzles[look.species] ?? shade(skin, 1.3),
    shin: pick(shin, bottom),
    skin,
    sleeve: pick(sleeve, main),
    thigh: pick(thigh, bottom),
    trunks: bottom,
  };
  return {
    accent,
    colour,
    dark: shade(main, 0.28),
    hair: look.hairColour,
    main,
    second,
    skin,
  };
}

// How a wrestler is built, from their weight class, their style, their figure and their species: how broad, how feminine, how muscled
// and how round in the belly the shared body grows, and how tall they stand.
export interface Build {
  readonly influences: readonly [number, number, number, number];
  readonly height: number;
}

const byWeight = [
  [-0.12, 0.35, 0],
  [0.22, 0.7, 0.04],
  [0.52, 0.98, 0.24],
  [0.85, 1.1, 0.78],
] as const;
const heights = [0.97, 1.03, 1.08, 1.16] as const;
const round = new Set<Species>(["blob", "hippo", "penguin", "whale", "frog"]);

export function buildOf(look: Look, weight: number, style: string): Build {
  const [broad, muscle, belly] = byWeight[weight] ?? byWeight[1];
  const feminine = look.body === "f" ? 1 : look.body === "x" ? 0.4 : 0;
  const strong = style === "P" ? 0.15 : style === "H" ? -0.1 : 0;
  return {
    height: heights[weight] ?? 1,
    influences: [
      broad - 0.32 * feminine + (style === "H" ? -0.08 : 0),
      feminine,
      Math.max(0, (muscle + strong) * (1 - 0.3 * feminine)),
      Math.min(1.1, belly + (round.has(look.species) ? 0.45 : 0)),
    ],
  };
}
