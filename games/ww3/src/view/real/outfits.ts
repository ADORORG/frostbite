import type { Look } from "../../roster/looks.ts";
import type { Dress } from "../body/palette.ts";
import type { Style } from "../body/styles.ts";
import { costumeFor } from "./costumes.ts";
import type { Dye } from "./garb.ts";
import {
  boots,
  clothed,
  type Outfit,
  sneakers,
  sole,
  white,
  worn,
} from "./wear.ts";

// The six styles of ring clothes (`body/styles.ts` says who has which); whoever has none of them comes in a costume (`costumes.ts`).
export function outfitFor(
  look: Look,
  dress: Dress,
  style: Style | null,
): Outfit {
  const accent = worn(dress.accent, 0.85);
  const main = clothed(worn(dress.main), dress.skin);
  const second = clothed(worn(dress.second), dress.skin);
  const dye: Dye = { accent, main, second };
  const lower: Dye = { accent, main: second, second: main };
  const black = "#1a191d";
  const darkBoots = boots({ accent, main: "#241d1a", second: sole });
  const trainers = sneakers({ accent, main: white, second: accent });
  switch (style) {
    case "future":
      return {
        belt: null,
        layers: [
          {
            garb: { dye, glow: "#7ff0e0", pattern: "future", stuff: "stretch" },
            sheet: "top",
            tight: 0.8,
          },
          { garb: { dye: lower, stuff: "stretch" }, sheet: "neck" },
          {
            garb: {
              dye: lower,
              glow: "#7ff0e0",
              pattern: "future",
              stuff: "stretch",
            },
            sheet: "bottom",
            tight: 0.75,
          },
          sneakers({ accent: "#7ff0e0", main: second, second: "#dfe6ea" }),
        ],
        skirts: [],
      };
    case "biotech":
      return {
        belt: null,
        layers: [
          {
            garb: { dye, pattern: "biotech", stuff: "leather" },
            sheet: "top",
            tight: 0.95,
          },
          {
            garb: { dye: lower, pattern: "biotech", stuff: "leather" },
            sheet: "bottom",
            tight: 0.85,
          },
          boots({ accent, main, second: sole }),
        ],
        skirts: [],
      };
    case "couture":
      return {
        belt: { colour: second, wide: 0.045 },
        layers: [
          { garb: { dye, stuff: "melton" }, sheet: "jacket" },
          {
            garb: { dye: { ...dye, main: second }, stuff: "satin" },
            sheet: "lapels",
          },
          {
            garb: { dye: lower, stuff: "satin" },
            sheet: "top",
            tight: 0.95,
          },
          { garb: { dye: lower, stuff: "satin" }, sheet: "neck" },
          {
            garb: {
              dye: { ...dye, main: black },
              pattern: "tailored",
              stuff: "twill",
            },
            sheet: "bottom",
            tight: 0.35,
          },
          darkBoots,
        ],
        skirts: [
          {
            flare: 0.55,
            folds: 7,
            garb: { dye, stuff: "melton" },
            long: 0.72,
            open: 0.42,
          },
        ],
      };
    case "mech":
      return {
        belt: { colour: "#2a2622", wide: 0.042 },
        layers: [
          {
            garb: { dye, pattern: "machine", stuff: "leather" },
            sheet: "top",
            sleeves: [0.03, 1],
            tight: 0.75,
          },
          {
            garb: { dye: lower, pattern: "cargo", stuff: "twill" },
            sheet: "bottom",
          },
          darkBoots,
        ],
        skirts: [],
      };
    case "samurai":
      return {
        belt: { colour: accent, wide: 0.075 },
        layers: [
          {
            garb: { dye, pattern: "lamellar", stuff: "satin" },
            sheet: "top",
            tight: 0.45,
          },
          {
            garb: { dye: { ...dye, main: second }, stuff: "cotton" },
            sheet: "neck",
          },
          darkBoots,
        ],
        skirts: [
          {
            flare: 0.85,
            folds: 12,
            garb: { dye: lower, stuff: "cotton" },
            long: 0.97,
            open: 0,
          },
          {
            flare: 0.95,
            folds: 0,
            garb: { dye, pattern: "lamellar", stuff: "satin" },
            long: 0.36,
            open: 0,
            plates: 6,
          },
        ],
      };
    case "street":
      return {
        belt: null,
        layers: [
          {
            garb: { dye, stuff: "fleece" },
            printed: true,
            sheet: "top",
          },
          {
            garb: { dye: { accent: white, main, second }, stuff: "fleece" },
            sheet: "hood",
          },
          { garb: { dye, stuff: "fleece" }, sheet: "pocket" },
          { garb: { dye, stuff: "fleece" }, sheet: "cuffs" },
          { garb: { dye, stuff: "fleece" }, sheet: "hem" },
          {
            garb: { dye: lower, pattern: "cargo", stuff: "nylon" },
            sheet: "bottom",
          },
          { garb: { dye: lower, stuff: "fleece" }, sheet: "ankles" },
          trainers,
        ],
        skirts: [],
      };
    case "official": {
      const cotton = "#c9c6be";
      return {
        belt: { colour: "#17161a", wide: 0.036 },
        layers: [
          {
            garb: {
              dye: { accent: black, main: cotton, second: black },
              pattern: "official",
              stuff: "twill",
            },
            sheet: "top",
            sleeves: [0.36, 0.36],
            tight: 0.45,
          },
          {
            garb: {
              dye: { accent: black, main: black, second: black },
              stuff: "twill",
            },
            sheet: "collar",
          },
          {
            garb: {
              dye: { accent: black, main: black, second: black },
              pattern: "tailored",
              stuff: "twill",
            },
            sheet: "bottom",
            tight: 0.2,
          },
          sneakers({ accent: black, main: black, second: cotton }),
        ],
        skirts: [],
      };
    }
    default:
      return costumeFor(look, { accent, black, dye, lower, main, second });
  }
}
