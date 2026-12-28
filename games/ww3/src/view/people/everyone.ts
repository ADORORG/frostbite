import type { BufferGeometry } from "three";

import { type FigureHair, figureOf } from "./crowd/figures.ts";
import type { Kind } from "./crowd/company.ts";
import augusta from "./data/augusta.json" with { type: "json" };
import cedric from "./data/cedric.json" with { type: "json" };
import dex from "./data/dex.json" with { type: "json" };
import nova from "./data/nova.json" with { type: "json" };
import type { PackedPerson } from "./pack.ts";
import type { PersonLook } from "./person.ts";

// The four people everybody in town is made from, each modelled and dressed whole (`data/`), what they look like, and the figures a crowd
// takes from them.
export const bodies = { augusta, cedric, dex, nova } as const satisfies Record<
  string,
  PackedPerson
>;
export type BodyName = keyof typeof bodies;
export const bodyNames = ["nova", "cedric", "augusta", "dex"] as const;

export const looks: Readonly<Record<BodyName, PersonLook>> = {
  augusta: {
    clothes: {
      bottom: ["twill", "#5a3f5a"],
      jacket: ["fleece", "#7a3f8a"],
      top: ["flannel", "#f0c24a"],
    },
    gait: "easy",
    hair: { colour: "#a8a29c", style: "locs" },
    jacket: true,
  },
  cedric: {
    clothes: {
      bottom: ["denim", "#33485c"],
      jacket: ["melton", "#2b2f38"],
      top: ["waffle", "#c2502e"],
    },
    gait: "steady",
    hair: { colour: "#1c110b", style: "crop" },
    jacket: true,
  },
  dex: {
    clothes: { bottom: ["denim", "#3a4a6a"], top: ["fleece", "#2f8f5a"] },
    gait: "glad",
    hair: { colour: "#4a2a18", style: "tufts" },
  },
  nova: {
    clothes: { bottom: ["fleece", "#2a2a3a"], top: ["fleece", "#7a4ae0"] },
    gait: "light",
    hair: { colour: "#2a1710", style: "puffs" },
  },
};

const clouds: FigureHair = { many: 90, size: 0.036 };
const figures: readonly (readonly [BodyName, FigureHair | null])[] = [
  ["nova", clouds],
  ["cedric", null],
  ["augusta", { long: 2.6, many: 60, size: 0.02, spread: [0.1, 0.1, 0.1] }],
  ["dex", { ...clouds, many: 60, size: 0.03, spread: [0.1, 0.1, 0.1] }],
  ["nova", null],
  ["cedric", { ...clouds, many: 60, spread: [0.12, 0.11, 0.12] }],
];

const made = new Map<string, BufferGeometry>();
// The kinds a crowd is drawn from, so coarse (metres); made once, however many crowds there are.
export function kindsOf(cell: number, many = figures.length): readonly Kind[] {
  return figures.slice(0, many).map(([name, hair], at) => {
    const key = `${String(at)} ${String(cell)}`;
    const packed = bodies[name];
    const figure = made.get(key) ?? figureOf(packed, hair, cell);
    made.set(key, figure);
    return { figure, packed };
  });
}
