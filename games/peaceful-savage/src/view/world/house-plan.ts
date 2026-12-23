import type { ZoneId } from "../../rules/constants.ts";
import { ways } from "../../rules/layout.ts";
import type { Stuff } from "../stuff.ts";
import { wayTop } from "./house-glass.ts";
import { metres } from "./rooms.ts";

// What the house is laid out as: the floor of every room and what it is made of, and every doorway.
export const floors: readonly {
  readonly colour: string;
  readonly stuff: Stuff;
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
  readonly zone: ZoneId;
}[] = [
  {
    colour: "#b98a63",
    stuff: "flags",
    x0: -3,
    x1: 3,
    z0: 0,
    z1: 14,
    zone: "hall",
  },
  {
    colour: "#1f6f6a",
    stuff: "terrazzo",
    x0: -12,
    x1: -3,
    z0: 0,
    z1: 7,
    zone: "kitchen",
  },
  {
    colour: "#6f58a8",
    stuff: "cork",
    x0: -12,
    x1: -3,
    z0: 7,
    z1: 14,
    zone: "kids",
  },
  {
    colour: "#8a5a34",
    stuff: "boards",
    x0: 3,
    x1: 12,
    z0: 0,
    z1: 7,
    zone: "office",
  },
  {
    colour: "#8f4d63",
    stuff: "carpet",
    x0: 3,
    x1: 12,
    z0: 7,
    z1: 14,
    zone: "parents",
  },
];

// The doorways: the four from the hall (in walls running north to south), and the ways through the outer walls.
export const doorways: readonly {
  readonly along: "x" | "z";
  readonly at: number;
  readonly from: number;
  readonly to: number;
  readonly top: number;
}[] = [
  { along: "z", at: -3, from: 2.4, to: 3.8, top: 2.75 },
  { along: "z", at: -3, from: 9.6, to: 11, top: 2.75 },
  { along: "z", at: 3, from: 2.4, to: 3.8, top: 2.75 },
  { along: "z", at: 3, from: 9.6, to: 11, top: 2.75 },
  // (The front of the house has its own, cut through its one wall: house-front.ts.)
  ...ways.slice(2).map((way, k) => {
    const index = k + 2;
    const flat = way.x1 - way.x0 > way.z1 - way.z0;
    return {
      along: flat ? ("x" as const) : ("z" as const),
      at: flat ? metres(way.z0 + way.z1) / 2 : metres(way.x0 + way.x1) / 2,
      from: metres(flat ? way.x0 : way.z0),
      to: metres(flat ? way.x1 : way.z1),
      top: wayTop(index),
    };
  }),
];
