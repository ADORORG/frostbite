import type { Look } from "../../roster/looks.ts";
import { ball, cone, pill, ring, tube } from "../shapes.ts";
import { alarmOf } from "./hat-alarm.ts";
import type { eyeIn } from "./gear.ts";
import type { Put } from "./kit.ts";
import { shade, type Dress } from "./palette.ts";

// The hats and the rest of the headwear (`gear.ts` has the masks, helmets and glasses): a chef's toque, a laurel, crowns and tiaras, a
// tricorn, a cowboy hat, a wizard's and a gnome's, caps, bandanas, headbands, a headset and knits, in the skull's space.

// A hat's brim and crown, or a cone of a hat, or a ring of a crown.
const brim = (put: Put, colour: string, y: number, width: number): void =>
  put(
    tube(),
    { colour },
    { at: [0, y, 0.04], size: [width, 0.06, width * 1.02] },
  );

export function hatsOf(
  put: Put,
  eye: ReturnType<typeof eyeIn>,
  look: Look,
  dress: Dress,
): void {
  const { accent, dark, main, second } = dress;
  const gold = "#f2c74a";
  switch (look.gear) {
    case "chef":
      put(
        tube(),
        { colour: "#f7f3ea" },
        { at: [0, 1.15, 0], size: [0.8, 0.72, 0.8] },
      );
      return put(
        ball(1),
        { colour: "#f7f3ea" },
        { at: [0, 1.62, 0], size: [0.98, 0.56, 0.98] },
      );
    case "laurel":
      return put(
        ring(),
        { colour: "#e8c26a", metal: 0.8 },
        {
          at: [0, 0.55, -0.05],
          size: [1.04, 1.04, 0.62],
          turn: [Math.PI / 2 - 0.25, 0, 0],
        },
      );
    case "crown":
    case "tiara": {
      const tall = look.gear === "crown";
      put(
        tube(),
        { colour: gold, metal: 1 },
        {
          at: [0, tall ? 1.0 : 0.82, -0.04],
          size: [tall ? 0.78 : 0.95, tall ? 0.36 : 0.12, tall ? 0.78 : 0.95],
        },
      );
      for (let point = 0; point < (tall ? 7 : 5); point += 1) {
        const a = tall ? (point / 7) * Math.PI * 2 : -0.9 + point * 0.45;
        const reach = tall ? 0.78 : 0.95;
        put(
          cone(),
          { colour: gold, metal: 1 },
          {
            at: [
              Math.sin(a) * reach,
              tall ? 1.32 : 0.96,
              Math.cos(a) * reach - 0.04,
            ],
            size: [0.1, tall ? 0.32 : 0.2, 0.1],
          },
        );
        put(
          ball(1),
          {
            colour: point % 2 === 0 ? "#e8304a" : "#4ad2ff",
            metal: 1,
            shine: 0.4,
          },
          {
            at: [
              Math.sin(a) * (reach + 0.02),
              tall ? 1.05 : 0.86,
              Math.cos(a) * (reach + 0.02) - 0.04,
            ],
            size: [0.07, 0.07, 0.07],
          },
        );
      }
      return;
    }
    case "tricorn":
      put(
        cone(),
        { colour: dark },
        { at: [0, 1.0, 0], size: [1.45, 0.5, 1.2] },
      );
      return put(
        ball(1),
        { colour: dark },
        { at: [0, 0.82, 0], size: [1.42, 0.18, 1.28] },
      );
    case "cowboy":
      brim(put, shade(main, 0.6), 0.62, 1.75);
      put(
        tube(),
        { colour: shade(main, 0.6) },
        { at: [0, 1.0, -0.02], size: [0.86, 0.72, 0.9] },
      );
      return put(
        tube(),
        { colour: accent },
        { at: [0, 0.74, -0.02], size: [0.88, 0.1, 0.92] },
      );
    case "wizard":
    case "gnome": {
      const colour = look.gear === "gnome" ? "#c8312c" : main;
      if (look.gear === "wizard") brim(put, colour, 0.62, 1.7);
      put(
        cone(),
        { colour },
        {
          at: [0, 1.45, -0.1],
          size: [
            look.gear === "gnome" ? 0.98 : 0.85,
            1.9,
            look.gear === "gnome" ? 0.98 : 0.85,
          ],
          turn: [-0.18, 0, 0],
        },
      );
      if (look.gear === "wizard")
        for (let star = 0; star < 5; star += 1)
          put(
            ball(1),
            { colour: gold, shine: 0.9 },
            {
              at: [
                Math.sin(star * 1.9) * 0.5,
                1.05 + star * 0.22,
                Math.cos(star * 1.9) * 0.42 - 0.05,
              ],
              size: [0.07, 0.07, 0.07],
            },
          );
      return;
    }
    case "cap":
      put(
        ball(2),
        { colour: main },
        { at: [0, 0.38, -0.02], size: [1.1, 0.78, 1.1] },
      );
      put(
        tube(),
        { colour: dark },
        { at: [0, 0.38, 0.72], size: [0.86, 0.06, 0.62], turn: [-0.12, 0, 0] },
      );
      return put(
        ball(1),
        { colour: gold, metal: 1 },
        { at: [0, 0.82, 0.86], size: [0.14, 0.14, 0.05] },
      );
    case "bandana":
      put(
        ball(2),
        { colour: main },
        { at: [0, 0.3, -0.03], size: [1.1, 0.8, 1.1] },
      );
      return put(
        ball(1),
        { colour: main },
        { at: [0, 0.1, -1.08], size: [0.24, 0.24, 0.2] },
      );
    case "headband":
      return put(
        tube(),
        { colour: main },
        { at: [0, 0.4, 0], size: [1.07, 0.2, 1.07] },
      );
    case "headset":
      put(
        pill(),
        { colour: dark, ink: 0.5 },
        {
          at: [0, 0.95, -0.05],
          size: [0.06, 0.95, 0.06],
          turn: [0, 0, Math.PI / 2],
        },
      );
      for (const side of [1, -1])
        put(
          tube(),
          { colour: dark },
          {
            at: [side * 1.02, 0, -0.05],
            size: [0.32, 0.14, 0.32],
            turn: [0, 0, Math.PI / 2],
          },
        );
      put(
        pill(),
        { colour: dark, ink: 0.4 },
        {
          at: [0.75, -0.6, 0.55],
          size: [0.03, 0.32, 0.03],
          turn: [0.9, 0, 0.6],
        },
      );
      return put(
        ball(1),
        { colour: accent, shine: 0.6 },
        { at: [0.42, -0.85, 0.95], size: [0.09, 0.09, 0.09] },
      );
    case "knit":
    case "beanie": {
      const wool = look.gear === "knit" ? second : accent;
      put(
        ball(2),
        { colour: wool },
        { at: [0, 0.4, -0.04], size: [1.12, 0.88, 1.12] },
      );
      put(
        tube(),
        { colour: shade(wool, 0.8) },
        { at: [0, 0.14, 0], size: [1.12, 0.22, 1.12] },
      );
      if (look.gear === "beanie")
        put(
          ball(1),
          { colour: "#f7f3ea" },
          { at: [0, 1.28, 0], size: [0.3, 0.3, 0.3] },
        );
      return;
    }
    case "alarm":
      return alarmOf(put, main);
    default:
      return;
  }
}
