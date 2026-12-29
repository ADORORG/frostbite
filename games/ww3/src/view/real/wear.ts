import { Color, SRGBColorSpace } from "three";

import type { Dye, Garb } from "./garb.ts";
import { lightOf } from "./shape.ts";

// What each wrestler puts on, piece by piece: which sheet of the wardrobe, of what stuff and pattern, how close it is cut, how much of its
// sleeves is left, and the skirts that hang from the waist (`skirts.ts`).

export interface Layer {
  readonly garb: Omit<Garb, "chest" | "emblem">;
  readonly printed?: boolean;
  readonly sheet: string;
  // How much of the left and the right sleeve is left (0 to 1).
  readonly sleeves?: readonly [number, number];
  // How close it is cut (0 as it falls, 1 to the skin).
  readonly tight?: number;
}

export interface Skirt {
  // How far round it goes: all the way, or open at the front by so much (radians each side).
  readonly open: number;
  // Only at the front, this wide (radians each side).
  readonly bib?: number;
  readonly garb: Omit<Garb, "chest" | "emblem">;
  // How far down the leg (0 the hip to 1 the ankle), how much it flares and how many folds.
  readonly flare: number;
  readonly folds: number;
  readonly long: number;
  // Cut into hanging plates.
  readonly plates?: number;
}

export interface Outfit {
  readonly belt: { readonly colour: string; readonly wide: number } | null;
  readonly layers: readonly Layer[];
  readonly skirts: readonly Skirt[];
}

// Cloth is never as bright as paint: a colour as it is once dyed into something and worn.
export function worn(hex: string, bright = 0.66): string {
  const { h, l, s } = new Color(hex).getHSL({ h: 0, l: 0, s: 0 });
  return `#${new Color()
    .setHSL(h, s * bright, Math.min(0.66, l * 0.86 + 0.01))
    .getHexString()}`;
}

// Cloth in any colour that skin comes in would leave them looking bare: it is dyed a deep coffee, or stone on somebody dark.
export function clothed(hex: string, skin: string): string {
  const { h, l, s } = new Color(hex).getHSL(
    { h: 0, l: 0, s: 0 },
    SRGBColorSpace,
  );
  const flesh =
    h > 0.02 && h < 0.095 && s > 0.16 && s < 0.44 && l > 0.17 && l < 0.86;
  if (!flesh) return hex;
  return lightOf(skin) < 0.12 ? "#7d766b" : "#2c2320";
}

export const boots = (dye: Dye): Layer => ({
  garb: { dye, stuff: "leather" },
  sheet: "boot",
});
export const sneakers = (dye: Dye): Layer => ({
  garb: { dye, stuff: "stretch" },
  sheet: "sneaker",
});
export const sole = "#17151a";
export const white = "#b4afa6";

export interface Colours {
  readonly accent: string;
  readonly black: string;
  readonly dye: Dye;
  readonly lower: Dye;
  readonly main: string;
  readonly second: string;
}
