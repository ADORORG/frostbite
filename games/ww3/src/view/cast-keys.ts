import type { Scene3 } from "./scene3.ts";
import { localsOf } from "./solos.ts";

// Who is in a scene, as keys: the player's wrestler, the locals, a match's wrestlers. A change of the cast is the one thing that makes
// or lets go of bodies.

export const keyOf = (next: Scene3): string =>
  next.kind === "match" || next.kind === "empty" || next.kind === "opening"
    ? next.kind
    : `solo:${String(next.fighter)}:${String(next.bling)}`;

export const castOf = (next: Scene3): string =>
  next.kind === "match"
    ? `match:${String(next.match.venue)}:${next.match.wrestlers.map((w) => String(w.fighter)).join(",")}:${next.blings.join(",")}`
    : next.kind === "entrance"
      ? `entrance:${String(next.fighter)}`
      : next.kind === "empty"
        ? next.kind
        : `${keyOf(next)}|${localsOf(next)
            .map(([key]) => key)
            .join(",")}`;

// The scenes away from the arena, where it is hidden.
export const awayFromArena: ReadonlySet<string> = new Set([
  "opening",
  "gate",
  "home",
  "store",
  "studio",
  "town",
  "under",
  "climb",
  "gym",
  "bowl",
  "lift",
]);
