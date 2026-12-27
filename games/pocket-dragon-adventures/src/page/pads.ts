import type { Names } from "../in-hand.ts";

// The controllers there are, as a browser tells of them: which of its buttons does what, and what each is called on it. Any gamepad the
// browser knows (`standard`: Xbox, PlayStation, Nintendo, and those made for phones) has its buttons in one order; an older one has the four
// round ones in another; and a joystick, or a board an arcade stick is wired to, has a trigger, and numbers.
export const acts = [
  "hop",
  "roll",
  "act",
  "vision",
  "run",
  "nova",
  "blast",
  "fire",
  "drink",
  "start",
  "pack",
  "call",
] as const;
export type Act = (typeof acts)[number];

export interface PadLike {
  readonly axes: readonly number[];
  readonly buttons: readonly {
    readonly pressed: boolean;
    readonly value?: number;
  }[];
  readonly connected: boolean;
  readonly id: string;
  readonly mapping: string;
}

type Kind = "joystick" | "old" | "standard";
// The place of each act's button, in the order of `acts`.
const places: Readonly<Record<Kind, readonly number[]>> = {
  joystick: [1, 3, 2, 5, 8, 6, 4, 0, 7, 9, 10, 11],
  old: [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  standard: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};
// What a standard one's buttons are called, in the order of `acts`.
const makes = {
  nintendo: "B A Y X L R ZL ZR − + LS RS",
  playstation: "✕ ○ □ △ L1 R1 L2 R2 Create Options L3 R3",
  xbox: "A B X Y LB RB LT RT View Start LS RS",
} as const;

export function kindOf(pad: PadLike): Kind {
  if (pad.mapping === "standard") return "standard";
  return pad.buttons.length < 10 ||
    /stick|flight|hotas|throttle|attack|extreme|warthog|t\.?\d{4,5}/iu.test(
      pad.id,
    )
    ? "joystick"
    : "old";
}

const makeOf = (id: string): keyof typeof makes =>
  /054c|playstation|dual ?(?:shock|sense)|\bps[345]\b/iu.test(id)
    ? "playstation"
    : /057e|nintendo|switch|joy-?con|pro controller/iu.test(id)
      ? "nintendo"
      : "xbox";

// Where the button for something is on this one; null where it has none.
export function placeOf(pad: PadLike, act: Act): number | null {
  const place = places[kindOf(pad)][acts.indexOf(act)] ?? -1;
  return place >= 0 && place < pad.buttons.length ? place : null;
}

const called = new Map<string, Names>();
// What this one's buttons are called, for the lines that name a key.
export function namesOf(pad: PadLike): Names {
  const kind = kindOf(pad);
  const about = `${kind}|${String(pad.buttons.length)}|${pad.id}`;
  const before = called.get(about);
  if (before !== undefined) return before;
  const words = makes[makeOf(pad.id)].split(" ");
  const nameOf = (act: Act): string => {
    const place = placeOf(pad, act);
    // With no button for running, the stick pushed right over does it.
    if (place === null) return act === "run" ? "the stick right over" : "?";
    return kind === "standard"
      ? (words[acts.indexOf(act)] ?? "?")
      : `button ${String(place + 1)}`;
  };
  const names: Names = {
    B: nameOf("blast"),
    C: nameOf("roll"),
    E: nameOf("act"),
    Enter: nameOf("start"),
    F: nameOf("fire"),
    P: nameOf("start"),
    Q: nameOf("drink"),
    Shift: nameOf("run"),
    Space: nameOf("hop"),
    V: nameOf("vision"),
    X: nameOf("nova"),
    Z: nameOf("call"),
  };
  called.set(about, names);
  return names;
}
