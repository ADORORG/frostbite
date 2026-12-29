import { Color } from "three";

import type { Look } from "../../roster/looks.ts";
import {
  boots,
  type Colours,
  type Layer,
  type Outfit,
  type Skirt,
  sole,
  white,
} from "./wear.ts";

// The costumes with a cut of their own: suits, trench coats, robes and gis, aprons and armour.

// What a wrestler wears on their legs under one: trousers, unless they come in a hakama.
export interface Below {
  readonly pleats: readonly Skirt[];
  readonly trousers: (garb: Layer["garb"], tight?: number) => readonly Layer[];
}

export function regaliaFor(
  look: Look,
  colours: Colours,
  { pleats, trousers }: Below,
): Outfit | null {
  const { accent, dye, lower, main, second } = colours;
  const darkBoots = boots({ accent, main: "#241d1a", second: sole });
  switch (look.top) {
    case "suit":
      return {
        belt: { colour: "#1d1a1c", wide: 0.034 },
        layers: [
          { garb: { dye, stuff: "melton" }, sheet: "jacket", tight: 0.25 },
          {
            garb: {
              dye: {
                ...dye,
                main: `#${new Color(main).multiplyScalar(0.62).getHexString()}`,
              },
              stuff: "satin",
            },
            sheet: "lapels",
          },
          {
            garb: {
              dye: { accent, main: white, second },
              pattern: "shirt",
              stuff: "twill",
            },
            sheet: "top",
            tight: 0.75,
          },
          {
            garb: {
              dye: { accent: white, main: white, second: white },
              stuff: "twill",
            },
            sheet: "collar",
          },
          ...trousers(
            {
              dye: { ...dye, main: look.bottom === "pants" ? main : second },
              pattern: "tailored",
              stuff: "melton",
            },
            0.3,
          ),
          darkBoots,
        ],
        skirts: pleats,
      };
    case "trench":
      return {
        belt: {
          colour: `#${new Color(main).multiplyScalar(0.55).getHexString()}`,
          wide: 0.05,
        },
        layers: [
          { garb: { dye, stuff: "twill" }, sheet: "jacket" },
          { garb: { dye, stuff: "twill" }, sheet: "lapels" },
          {
            garb: { dye: { ...dye, main: second }, stuff: "fleece" },
            sheet: "top",
            tight: 0.75,
          },
          {
            garb: { dye: { ...dye, main: second }, stuff: "fleece" },
            sheet: "neck",
          },
          ...trousers(
            {
              dye: { ...dye, main: colours.black },
              pattern: "tailored",
              stuff: "twill",
            },
            0.3,
          ),
          darkBoots,
        ],
        skirts: [
          ...pleats,
          {
            flare: 0.5,
            folds: 6,
            garb: { dye, stuff: "twill" },
            long: 0.74,
            open: 0.3,
          },
        ],
      };
    case "robe":
    case "gi": {
      const robe = look.top === "robe";
      const stuff = robe ? "satin" : "cotton";
      return {
        belt: { colour: robe ? accent : second, wide: robe ? 0.07 : 0.045 },
        layers: [
          {
            garb: {
              dye: { ...dye, second: robe ? second : main },
              pattern: "crossed",
              stuff,
            },
            sheet: "top",
            tight: 0.1,
          },
          {
            garb: { dye: { ...dye, main: robe ? second : main }, stuff },
            sheet: "wrap",
          },
          {
            garb: {
              dye: { ...dye, main: robe ? second : main },
              stuff: "cotton",
            },
            sheet: "neck",
          },
          ...trousers({ dye: robe ? lower : dye, stuff }),
          robe
            ? darkBoots
            : boots({ accent, main: colours.black, second: sole }),
        ],
        skirts: [
          ...pleats,
          {
            flare: robe ? 0.7 : 0.12,
            folds: robe ? 9 : 4,
            garb: { dye, stuff },
            long: robe ? 0.9 : 0.2,
            open: 0.12,
          },
        ],
      };
    }
    case "apron":
      return {
        belt: { colour: second, wide: 0.02 },
        layers: [
          {
            garb: {
              dye: { accent, main: second, second: main },
              pattern: "bib",
              stuff: "twill",
            },
            sheet: "top",
            sleeves: [0.32, 0.32],
            tight: 0.2,
          },
          { garb: { dye: lower, stuff: "twill" }, sheet: "neck" },
          ...trousers({
            dye: { ...dye, main: colours.black },
            pattern: "tailored",
            stuff: "denim",
          }),
          darkBoots,
        ],
        skirts: [
          ...pleats,
          {
            bib: 1.05,
            flare: 0.25,
            folds: 3,
            garb: { dye, stuff: "twill" },
            long: 0.5,
            open: 0,
          },
        ],
      };
    case "armor":
      return {
        belt: { colour: "#3a2a1c", wide: 0.05 },
        layers: [
          {
            garb: { dye, pattern: "steel", stuff: "leather" },
            sheet: "top",
            tight: 0.55,
          },
          ...trousers(
            {
              dye: { ...dye, main: second },
              pattern: "biotech",
              stuff: "leather",
            },
            0.6,
          ),
          darkBoots,
        ],
        skirts: [
          ...pleats,
          {
            flare: 0.8,
            folds: 0,
            garb: { dye, pattern: "steel", stuff: "leather" },
            long: 0.3,
            open: 0,
            plates: 8,
          },
        ],
      };
    default:
      return null;
  }
}
