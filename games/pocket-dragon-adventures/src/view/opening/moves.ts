import { ease } from "../beast/stance.ts";
import type { Over } from "../cast/runner.ts";

// How a dragon gets out of the way: each move is a shift from the line it was running or flying (metres aside, up and along), out quickly
// and back slowly, and how it holds itself while it does. Leaps tuck up over what is below; slides drop flat under what is above; brakes
// rear back and skid; darts lunge ahead; jinks throw it sideways, banked over; barrel rolls turn it right over about its own length; dives
// and climbs take a flyer under and over; and tumbles leap aside and roll over on landing.
export type MoveKind =
  | "leap"
  | "slide"
  | "brake"
  | "dart"
  | "jink"
  | "barrel"
  | "dive"
  | "climb"
  | "tumble";

export interface Move {
  readonly kind: MoveKind;
  // Story time it starts, how long it takes to be out of the way, how long it stays out, and how long to come back (0 to stay there).
  readonly at: number;
  readonly out: number;
  readonly hold: number;
  readonly back: number;
  // Metres toward +x, up, and along the way it is going.
  readonly aside?: number;
  readonly up?: number;
  readonly along?: number;
}

export interface Moved {
  aside: number;
  up: number;
  along: number;
  over: Over;
}

// How far out of its line it is at `s` seconds into the move (0 on its line, 1 clear of it).
export function clear(move: Move, s: number): number {
  const away = ease(s / move.out);
  if (move.back <= 0) return away;
  return away * (1 - ease((s - move.out - move.hold) / move.back));
}

const span = (move: Move): number => move.out + move.hold + move.back;
const bell = (u: number): number =>
  Math.sin(Math.PI * Math.max(0, Math.min(1, u)));

// How it holds itself at `u` (0 to 1) through a move, `side` being the way it goes (-1 its left, 1 its right).
function held(kind: MoveKind, u: number, k: number, side: number): Over {
  switch (kind) {
    case "leap":
      return {
        fly: 0.7 * bell(u),
        hop: u,
        pitch: 0.55 * Math.cos(Math.PI * u),
      };
    case "slide":
      return { duck: k, pitch: -0.06 * k };
    case "brake":
      return { duck: 0.25 * k, fly: 0.6 * k, pitch: 0.5 * k };
    case "dart":
      return { duck: 0.35 * k, pitch: -0.12 * k };
    case "jink":
      return { bank: 0.7 * side * bell(u * 1.4), duck: 0.3 * k, hop: u };
    case "barrel":
      return { bank: 2 * Math.PI * side * ease(u), fly: 0.45 };
    case "dive":
      return { bank: 0.35 * side * k, fly: 0.5, pitch: -0.7 * bell(u * 1.6) };
    case "climb":
      return { bank: 0.9 * side * k, fly: 1, pitch: 0.75 * bell(u * 1.5) };
    case "tumble":
      return u < 0.5
        ? { bank: 0.5 * side * bell(u * 2), fly: 0.5, hop: u * 2 }
        : { roll: (u - 0.5) * 2 };
  }
}

// Every move of a dragon's laid over its line at `story`: the shift, and how it holds itself (the move it is in the middle of).
export function movesAt(moves: readonly Move[], story: number): Moved {
  const moved: Moved = { aside: 0, along: 0, over: {}, up: 0 };
  for (const move of moves) {
    const s = story - move.at;
    if (s <= 0) continue;
    const k = clear(move, s);
    const u = s / span(move);
    // The dragons face +z, so a shift toward +x is to their left: they lean over into it.
    const side = -(Math.sign(move.aside ?? 0) || 1);
    // A leap and a tumble rise and fall in an arc; the rest go out and come back.
    const arcs = move.kind === "leap" || move.kind === "tumble";
    moved.aside += (move.aside ?? 0) * k;
    moved.along += (move.along ?? 0) * k;
    moved.up +=
      (move.up ?? 0) * (arcs ? bell(move.kind === "tumble" ? u * 2 : u) : k);
    if (u < 1) moved.over = held(move.kind, u, k, side);
  }
  return moved;
}
