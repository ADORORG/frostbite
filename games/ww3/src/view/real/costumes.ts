import type { Look } from "../../roster/looks.ts";
import { type Below, regaliaFor } from "./regalia.ts";
import {
  boots,
  type Colours,
  type Outfit,
  sneakers,
  sole,
  white,
} from "./wear.ts";

// The costumes some come in, in place of ring clothes: a jacket, a hoodie, a tracksuit or a tee here, and those with a cut of their own in
// `regalia.ts`.
export function costumeFor(look: Look, colours: Colours): Outfit {
  const { accent, dye, lower, main, second } = colours;
  const hakama = look.bottom === "hakama";
  const below: Below = {
    pleats: hakama
      ? [
          {
            flare: 0.85,
            folds: 12,
            garb: { dye: lower, stuff: "cotton" },
            long: 0.97,
            open: 0,
          },
        ]
      : [],
    trousers: (garb, tight = 0) =>
      hakama ? [] : [{ garb, sheet: "bottom", tight }],
  };
  const { pleats, trousers } = below;
  const special = regaliaFor(look, colours, below);
  if (special !== null) return special;
  const trainers = sneakers({ accent, main: white, second: accent });
  switch (look.top) {
    case "jacket":
      return {
        belt: { colour: "#1d1a1c", wide: 0.034 },
        layers: [
          { garb: { dye, stuff: "leather" }, sheet: "jacket" },
          {
            garb: { dye: { ...dye, main: colours.black }, stuff: "fleece" },
            sheet: "jacketRibs",
          },
          {
            garb: { dye: { ...dye, main: accent }, stuff: "fleece" },
            printed: true,
            sheet: "top",
            tight: 0.6,
          },
          ...trousers({ dye: lower, pattern: "cargo", stuff: "denim" }),
          boots({ accent, main: "#241d1a", second: sole }),
        ],
        skirts: pleats,
      };
    case "hoodie":
      return {
        belt: null,
        layers: [
          { garb: { dye, stuff: "fleece" }, printed: true, sheet: "top" },
          {
            garb: { dye: { accent: white, main, second }, stuff: "fleece" },
            sheet: "hood",
          },
          { garb: { dye, stuff: "fleece" }, sheet: "pocket" },
          { garb: { dye, stuff: "fleece" }, sheet: "cuffs" },
          { garb: { dye, stuff: "fleece" }, sheet: "hem" },
          ...trousers({ dye: lower, pattern: "cargo", stuff: "denim" }),
          trainers,
        ],
        skirts: pleats,
      };
    case "tracksuit":
      return {
        belt: null,
        layers: [
          {
            garb: { dye, pattern: "stripe", stuff: "nylon" },
            printed: true,
            sheet: "top",
            tight: 0.15,
          },
          { garb: { dye, stuff: "fleece" }, sheet: "neck" },
          { garb: { dye, stuff: "fleece" }, sheet: "cuffs" },
          { garb: { dye, stuff: "fleece" }, sheet: "hem" },
          ...trousers(
            {
              dye: look.bottom === "pants" ? { ...dye, main: second } : dye,
              pattern: "stripe",
              stuff: "nylon",
            },
            0.15,
          ),
          { garb: { dye: lower, stuff: "fleece" }, sheet: "ankles" },
          trainers,
        ],
        skirts: pleats,
      };
    default:
      return {
        belt: null,
        layers: [
          {
            garb: { dye, stuff: "fleece" },
            printed: true,
            sheet: "top",
            sleeves: look.top === "tee" ? [0.36, 0.36] : [0.03, 0.03],
            tight: 0.6,
          },
          { garb: { dye, stuff: "fleece" }, sheet: "neck" },
          ...trousers({ dye: lower, pattern: "cargo", stuff: "denim" }),
          trainers,
        ],
        skirts: pleats,
      };
  }
}
