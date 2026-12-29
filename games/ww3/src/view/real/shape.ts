import { Color } from "three";

import type { Look } from "../../roster/looks.ts";
import type { Sex } from "./athlete.ts";
import type { Shares } from "./sheets.ts";

// Who a wrestler is in the flesh: how built, from their weight and how they wrestle; and a head of their own, mixed from the bones of three
// peoples (real people are mixtures), an age, and a handful of features, always the same for the same wrestler.

// The same number for the same words every time (0 to 1).
export function lot(words: string, which: number): number {
  let state = 2_166_136_261 ^ which;
  for (const letter of words)
    state = Math.imul(state ^ (letter.codePointAt(0) ?? 0), 16_777_619);
  state = Math.imul(state ^ (state >>> 15), 2_246_822_519);
  return ((state ^ (state >>> 13)) >>> 0) / 4_294_967_296;
}

// Lean, fit, strong and huge: how much of each build.
const builds: readonly (readonly [number, number, number])[] = [
  [0, 0, 0.6],
  [0.15, 0, 0.15],
  [0.55, 0.06, 0],
  [0.75, 0.55, 0],
];

const features = [
  "square",
  "oval",
  "round",
  "gaunt",
  "chin",
  "brow",
  "bignose",
  "widenose",
  "snub",
  "lips",
  "wide",
  "tilt",
  "bigeyes",
  "ears",
  "long",
] as const;
// What suits a woman's face less, and a man's.
const softer = new Set<string>(["square", "chin", "brow", "bignose", "ears"]);
const harder = new Set<string>(["round", "lips", "bigeyes"]);

export const lightOf = (hex: string): number => {
  const { b, g, r } = new Color(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

function peoples(look: Look, who: string): Shares {
  const light = lightOf(look.skin);
  const fair = lightOf(look.hairColour) > 0.12;
  const much = 0.55 + 0.4 * lot(who, 1);
  if (light < 0.2) return { african: much };
  if (light < 0.32) return { african: much * 0.55, asian: 0.4 * lot(who, 2) };
  const other = fair || lot(who, 3) < 0.6 ? "caucasian" : "asian";
  return { [other]: much };
}

// Grey hair is earned; white may only be dyed.
function ageOf(look: Look, who: string): number {
  const { l, s } = new Color(look.hairColour).getHSL({ h: 0, l: 0, s: 0 });
  if (s > 0.12 || l < 0.2 || look.hair === "none") return 0.12 * lot(who, 4);
  return l > 0.85 ? 0.4 : 0.85;
}

export interface Person {
  readonly sex: Sex;
  readonly shares: Shares;
}

export function personOf(
  look: Look,
  weight: number,
  style: string,
  name: string,
): Person {
  const sex: Sex =
    look.body === "f" || (look.body === "x" && lot(name, 9) < 0.5) ? "f" : "m";
  const [strong, heavy, lean] = builds[weight] ?? [0, 0, 0];
  const more = style === "P" ? 0.15 : style === "H" ? -0.12 : 0;
  // Of the largest, some are all shoulder and some all belly.
  const belly = weight === 3 ? 0.45 * (lot(name, 5) - 0.4) : 0;
  const face: Record<string, number> = {};
  const picked = [...features]
    .sort((a, b) => lot(name + a, 6) - lot(name + b, 6))
    .slice(0, 5);
  for (const feature of picked) {
    const suits = (sex === "f" ? softer : harder).has(feature) ? 0.35 : 1;
    face[feature] = (0.35 + 0.65 * lot(name + feature, 7)) * suits;
  }
  return {
    sex,
    shares: {
      ...peoples(look, name),
      ...face,
      heavy: Math.max(0, heavy + belly),
      lean: Math.max(0, lean - more),
      old: ageOf(look, name),
      strong:
        Math.max(0, strong + more - belly * 0.6) * (sex === "f" ? 0.6 : 1),
    },
  };
}
