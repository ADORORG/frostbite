import type { Look } from "../../roster/looks.ts";
import { ball, box, cone, ring, tube } from "../shapes.ts";
import { jointSpace, type Put } from "./kit.ts";
import type { Dress } from "./palette.ts";

// The things wrestlers bring to the ring (a foam mallet, a briefcase, a guitar, a skateboard...), which ride their right hand and are
// only shown on the way to the ring and when they celebrate.

// Things that are carried, in the right hand, gripped through the fist (the grip runs along the hand's z).
export function heldOf(put: Put, look: Look, dress: Dress): boolean {
  const gold = "#f2c74a";
  const handle = (length: number, colour: string, at = 0): void =>
    put(
      tube(),
      { colour },
      {
        at: [0, 0, at],
        size: [0.016, length, 0.016],
        turn: [Math.PI / 2, 0, 0],
      },
    );
  switch (look.extra) {
    case "hammer":
    case "gavel":
      handle(0.34, look.extra === "gavel" ? "#6b4a2b" : "#e6c15a", 0.1);
      put(
        tube(),
        { colour: look.extra === "gavel" ? "#6b4a2b" : dress.accent },
        {
          at: [0, 0, 0.29],
          size: [0.07, 0.2, 0.07],
          turn: [0, 0, Math.PI / 2],
        },
      );
      return true;
    case "pickaxe":
      handle(0.42, "#8b5a2b", 0.14);
      put(
        cone(),
        { colour: "#c0c6d0", metal: 0.7 },
        { at: [0, 0.07, 0.34], size: [0.03, 0.18, 0.03] },
      );
      put(
        cone(),
        { colour: "#c0c6d0", metal: 0.7 },
        {
          at: [0, -0.07, 0.34],
          size: [0.03, 0.18, 0.03],
          turn: [Math.PI, 0, 0],
        },
      );
      return true;
    case "sword":
      put(
        box(),
        { colour: "#d8dde6", metal: 0.9 },
        { at: [0, 0, 0.42], size: [0.012, 0.045, 0.62] },
      );
      put(
        box(),
        { colour: gold, metal: 1 },
        { at: [0, 0, 0.09], size: [0.02, 0.15, 0.025] },
      );
      handle(0.12, "#3a2414", 0.02);
      return true;
    case "wand":
      handle(0.3, "#2a1a14", 0.1);
      put(
        ball(1),
        { colour: gold, shine: 1.2 },
        { at: [0, 0, 0.27], size: [0.035, 0.035, 0.035] },
      );
      return true;
    case "mic":
      handle(0.14, "#2a2a2a", 0.02);
      put(
        ball(1),
        { colour: "#9aa0a8", metal: 0.7 },
        { at: [0, 0, 0.1], size: [0.035, 0.035, 0.035] },
      );
      return true;
    case "magnifier":
      handle(0.14, "#6b4a2b", 0.03);
      put(
        ring(),
        { colour: gold, metal: 1 },
        {
          at: [0, 0, 0.16],
          size: [0.06, 0.06, 0.12],
          turn: [0, Math.PI / 2, 0],
        },
      );
      put(
        ball(1),
        { colour: "#bfe6ff", shine: 0.3 },
        { at: [0, 0, 0.16], size: [0.008, 0.055, 0.055] },
      );
      return true;
    case "ringlight":
      handle(0.4, "#2a2a2a", 0.15);
      put(
        ring(),
        { colour: "#ffffff", shine: 1.8 },
        {
          at: [0, 0.0, 0.4],
          size: [0.1, 0.1, 0.15],
          turn: [0, Math.PI / 2, 0],
        },
      );
      return true;
    case "briefcase":
      put(
        box(),
        { colour: dress.dark },
        { at: [0, -0.16, 0.0], size: [0.1, 0.26, 0.36] },
      );
      put(
        box(),
        { colour: gold, metal: 1 },
        { at: [0.052, -0.12, 0], size: [0.01, 0.03, 0.06] },
      );
      return true;
    case "shield":
      put(
        ball(2),
        { colour: dress.main, metal: 0.4 },
        { at: [0.05, -0.02, 0.06], size: [0.04, 0.3, 0.26] },
      );
      put(
        ball(1),
        { colour: gold, metal: 1 },
        { at: [0.09, -0.02, 0.06], size: [0.02, 0.07, 0.07] },
      );
      return true;
    case "board":
      put(
        box(),
        { colour: dress.second },
        { at: [0, -0.04, 0.12], size: [0.02, 0.2, 0.78] },
      );
      for (const end of [1, -1])
        put(
          tube(),
          { colour: "#f2f2f2" },
          {
            at: [0.03, -0.04, 0.12 + end * 0.28],
            size: [0.03, 0.18, 0.03],
            turn: [0, 0, Math.PI / 2],
          },
        );
      return true;
    case "guitar":
      put(
        ball(2),
        { colour: dress.accent },
        { at: [0, -0.05, -0.12], size: [0.05, 0.17, 0.2] },
      );
      put(
        box(),
        { colour: "#2a1a14" },
        { at: [0, -0.02, 0.22], size: [0.02, 0.04, 0.5] },
      );
      return true;
    case "sandwich":
      for (const [layer, colour] of [
        ["#e8b86a", 0],
        ["#5fb84a", 1],
        ["#c8312c", 2],
        ["#e8b86a", 3],
      ] as const)
        put(
          box(),
          { colour: layer },
          {
            at: [0.02 - colour * 0.022, -0.06, 0.06],
            size: [0.026, 0.13, 0.15],
          },
        );
      return true;
    default:
      return false;
  }
}

export const gripSpace = (hands: number) =>
  jointSpace([0.006, -0.09 * hands, 0]);
