import type { Folk } from "./folk-types.ts";
import type { Pastime } from "./pastimes.ts";

// What the townsfolk's bodies do for each thing they are about: which recorded movement (or pose over one) goes with it. Each has one way
// of walking, standing and waving for life.

const ways = ["Steady", "Easy", "Light", "Glad"] as const;
const wayOf = (one: Folk): (typeof ways)[number] =>
  ways[one.id < 4 ? ([2, 0, 1, 3][one.id] ?? 0) : Math.floor(one.own(2) * 4)] ??
  "Easy";
export const walks = (one: Folk): string => `walk${wayOf(one)}`;
export const runs = (one: Folk): string => `run${wayOf(one)}`;
export const stands = (one: Folk): string => `stand${wayOf(one)}`;
export const waves = (one: Folk): string => `wave${wayOf(one)}`;

const dances = ["groove", "danceEasy", "danceGlad", "swing", "whirl", "stamp"];
const stretches = ["jacks", "twists", "squats", "sun"];
const from = (list: readonly string[], n: number): string =>
  list[Math.floor(n * list.length)] ?? "standEasy";

// What somebody does at a place, `n` a number from 0 to 1 for this time there.
export function at(one: Folk, kind: Pastime, n: number): string {
  switch (kind) {
    case "browse":
      return n < 0.5 ? "look" : stands(one);
    case "coffee":
      return "sip";
    case "dance":
      return from(dances, n);
    case "lounge":
    case "meditate":
      return "cross";
    case "sell":
      return "talkA";
    case "sit":
      return "sit";
    case "stretch":
      return from(stretches, n);
    case "view":
      return stands(one);
    case "watch":
      return n < 0.3 ? "cheer" : stands(one);
  }
}

// Changes what a body is doing, remembering what it was, so the one can fade into the other.
export function show(one: Folk, name: string, now: number): void {
  if (one.doing.name === name) return;
  one.before = one.doing;
  one.doing = { from: now, name };
  one.changed = now;
}
