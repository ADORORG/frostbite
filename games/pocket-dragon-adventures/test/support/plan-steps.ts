import { at, type Point } from "../../src/rules/geometry.ts";
import { braziers, trapAt, traps } from "../../src/rules/level.ts";

// The steps the bots' plans are made of, and short ways to write each.
export type Step =
  | { readonly kind: "go"; readonly to: Point }
  | {
      readonly kind: "burn";
      readonly from: Point;
      readonly target: Point;
      readonly thing: BurnTarget;
    }
  | { readonly kind: "act"; readonly from: Point; readonly toward: Point }
  | { readonly kind: "roll-through"; readonly to: Point }
  | { readonly kind: "nova"; readonly from: Point }
  | { readonly kind: "escape" }
  | { readonly kind: "hatch" }
  | { readonly kind: "climb" }
  | { readonly kind: "lair" };

// Which bit of which set a burn is done with.
export interface BurnTarget {
  readonly set: "lit" | "burnt" | "dark";
  readonly index: number;
}

export const go = (x: number, z: number): Step => ({
  kind: "go",
  to: at(x, z),
});
export const brazier = (index: number, x: number, z: number): Step => ({
  from: at(x, z),
  kind: "burn",
  target: braziers[index] ?? at(0, 0),
  thing: { index, set: "lit" },
});
export const vine = (
  index: number,
  x: number,
  z: number,
  target: Point,
): Step => ({
  from: at(x, z),
  kind: "burn",
  target,
  thing: { index, set: "burnt" },
});
export const trap = (index: number): Step => {
  const x = traps[index] ?? 0;
  return {
    from: at(x + 1_300, -19_200),
    kind: "burn",
    target: trapAt(x),
    thing: { index, set: "dark" },
  };
};
export const reach = (
  x: number,
  z: number,
  toward: Point | undefined,
): Step => ({
  from: at(x, z),
  kind: "act",
  toward: toward ?? at(0, 0),
});
