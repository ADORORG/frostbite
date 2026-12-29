import type { Look } from "../../roster/looks.ts";
import { ball, box, pill, ring, tube } from "../shapes.ts";
import { necklace } from "./bling.ts";
import type { Kit } from "./kit.ts";
import type { Dress } from "./palette.ts";
import { shade } from "./palette.ts";

// What a wrestler wears and carries besides their top and trunks: the waistband and the wrist tape, a jacket's collar or a suit's tie,
// a hood, armour's pauldrons, a cape, a tail, wings, a scarf; and the things they bring to the ring (a foam mallet, a briefcase, a
// guitar, a skateboard...), which ride their right hand and are only shown on the way to the ring and when they celebrate.

// How far the body's surface stands out at the chest and the waist for this build, as a scale on a medium wrestler's; and how far forward
// whatever is worn is of the joint of the chest, so high above it (metres).
export interface Girth {
  readonly chest: number;
  front(y: number): number;
  readonly waist: number;
}

// Things that are worn: a cape, a tail, wings, a scarf, a championship-style belt, a padlock or key on a chain, gloves' cuffs.
export function wornOf(kit: Kit, look: Look, dress: Dress, girth: Girth): void {
  const { torso, width, hands } = kit.frame.proportions;
  const c = girth.chest;
  const gold = "#f2c74a";
  switch (look.extra) {
    case "tail":
      kit.on("pelvis")(
        pill(),
        { colour: dress.skin },
        {
          at: [0, -0.02, -0.17 * width * girth.waist],
          size: [0.04, 0.16, 0.04],
          turn: [-1.1, 0, 0],
        },
      );
      return kit.on("pelvis")(
        ball(1),
        { colour: shade(dress.skin, 1.25) },
        { at: [0, 0.12, -0.36 * width], size: [0.055, 0.07, 0.055] },
      );
    case "wings":
      for (const side of [1, -1])
        kit.on("chest")(
          ball(1),
          { colour: dress.main },
          {
            at: [side * 0.2, 0.05 * torso, -0.16 * width * c],
            size: [0.24, 0.4, 0.04],
            turn: [0.25, side * 0.55, side * 0.5],
          },
        );
      return;
    case "scarf":
      kit.on("neck")(
        ring(),
        { colour: dress.second },
        {
          at: [0, 0.0, 0.0],
          size: [0.075 * width, 0.075 * width, 0.3],
          turn: [Math.PI / 2, 0, 0],
        },
      );
      return kit.on("chest")(
        box(),
        { colour: dress.second },
        {
          at: [0.06, 0.02 * torso, girth.front(0.02 * torso) + 0.01],
          size: [0.05, 0.22, 0.015],
          turn: [0, 0, 0.15],
        },
      );
    case "belt":
      kit.on("pelvis")(
        ring(),
        { colour: "#1d1a1c" },
        {
          at: [0, 0.05 * torso, 0.01],
          size: [
            0.172 * width * girth.waist,
            0.126 * width * girth.waist,
            0.32,
          ],
          turn: [Math.PI / 2, 0, 0],
        },
      );
      return kit.on("pelvis")(
        ball(1),
        { colour: gold, metal: 1 },
        {
          at: [0, 0.05 * torso, 0.135 * width * girth.waist],
          size: [0.085, 0.07, 0.02],
        },
      );
    case "padlock":
    case "key": {
      const front = girth.front(0.02) + 0.012;
      necklace(kit, girth, 0.12, 0.007, { colour: "#c0c6d0", metal: 0.8 });
      if (look.extra === "padlock") {
        kit.on("chest")(
          box(),
          { colour: gold, metal: 1 },
          { at: [0, 0.0, front], size: [0.07, 0.065, 0.03] },
        );
        return kit.on("chest")(
          ring(),
          { colour: "#c0c6d0", metal: 0.8 },
          { at: [0, 0.045, front], size: [0.024, 0.03, 0.06] },
        );
      }
      kit.on("chest")(
        ring(),
        { colour: gold, metal: 1 },
        { at: [0, 0.02, front], size: [0.03, 0.03, 0.08] },
      );
      return kit.on("chest")(
        box(),
        { colour: gold, metal: 1 },
        { at: [0, -0.04, front], size: [0.014, 0.07, 0.01] },
      );
    }
    case "gloves":
      for (const side of ["L", "R"] as const)
        kit.on(`wrist${side}`)(
          tube(),
          { colour: shade(dress.accent, 0.8) },
          {
            at: [0, -0.01 * hands, 0],
            size: [0.04 * hands, 0.035, 0.045 * hands],
          },
        );
      return;
    default:
      return;
  }
}
