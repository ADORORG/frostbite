import {
  emblems,
  type EmblemName,
  type Metal,
} from "@frostbite/game-sdk/emblems";

import { markNames } from "../page/badges.ts";
import type { TrophyId } from "../script/cards.ts";

// The emblem and the metal of each card: a milestone's are its badge's; the rest have theirs here.
const trophyMarks: Readonly<Record<TrophyId, readonly [EmblemName, Metal]>> = {
  "all-secrets": ["mask", "iris"],
  "ancient-dragon": ["mountain", "iris"],
  "beat-defu": ["crown", "iris"],
  "final-score": ["star", "iris"],
  "flute-whole": ["wave", "gold"],
  "kart-time": ["hourglass", "ice"],
  "nova-bar": ["atom", "ice"],
  "quest-one": ["egg", "iris"],
  "quest-two": ["crown", "iris"],
  "sight-1": ["star", "silver"],
  "sight-2": ["star", "gold"],
  "speed-1": ["lightning", "silver"],
  "speed-2": ["lightning", "gold"],
  "wings-1": ["butterfly", "silver"],
  "wings-2": ["butterfly", "silver"],
  "wings-3": ["butterfly", "gold"],
  "wings-4": ["butterfly", "gold"],
  "wings-5": ["butterfly", "iris"],
};
const named: ReadonlyMap<string, readonly [EmblemName, Metal]> = new Map([
  ...Object.entries(markNames),
  ...Object.entries(trophyMarks),
]);

export const markOf = (id: string): readonly [string, boolean, Metal] => {
  const [name, metal] = named.get(id) ?? ["star", "gold"];
  const emblem: { readonly d: string; readonly stroke?: boolean } =
    emblems[name];
  return [emblem.d, emblem.stroke === true, metal];
};
