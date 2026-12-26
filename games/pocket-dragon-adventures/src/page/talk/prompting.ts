import type { PlayState } from "../../rules/types.ts";
import { type NearKey, nearLines, type Prompt } from "../../script/nearby.ts";
import type { Happening } from "./events.ts";
import { type Thing, thingNear } from "./things.ts";

// When the dragon says what to press. It says it as soon as it comes up to something it can use: in full for the first of a kind, in a few
// words for the next. Standing by it nine seconds, it says it again; and again only much later. Come back to one it has spoken of a while
// ago, it speaks of it again; but never twice in a breath of the same kind of thing, so a row of lasers is not a row of remarks.
export interface Prompting {
  // `free` is whether it may speak now.
  next(state: PlayState, time: number, free: boolean): Happening | null;
  clear(): void;
}

export const pressAfter = 9_000;
const againAfter = 25_000;
// How long after one of a kind the next is worth a word.
const spacing: Readonly<Partial<Record<NearKey, number>>> = {
  guard: 14_000,
  laser: 12_000,
};
const usualSpacing = 4_000;

export function createPrompting(): Prompting {
  const met = new Set<NearKey>();
  // When it last spoke of each thing, and of each kind of thing.
  const told = new Map<string, number>();
  const kinds = new Map<NearKey, number>();
  let by: Thing | null = null;
  let since = 0;
  let nags = 0;
  const lineFor = (kind: NearKey, still: boolean) => {
    const lines: Prompt = nearLines[kind];
    if (still) return lines.still ?? lines.again ?? lines.first;
    return met.has(kind) ? (lines.again ?? lines.first) : lines.first;
  };
  return {
    clear() {
      met.clear();
      told.clear();
      kinds.clear();
      by = null;
      since = 0;
      nags = 0;
    },
    next(state, time, free) {
      const thing = thingNear(state);
      if (thing?.id !== by?.id) {
        since = time;
        nags = 0;
      }
      by = thing;
      if (thing === null || !free) return null;
      const { id, kind } = thing;
      const last = told.get(id) ?? Number.NEGATIVE_INFINITY;
      const lastOfKind = kinds.get(kind) ?? Number.NEGATIVE_INFINITY;
      const still = last >= since;
      const due = still
        ? time - last >= pressAfter * (nags + 1)
        : time - last >= againAfter &&
          time - lastOfKind >= (spacing[kind] ?? usualSpacing);
      if (!due) return null;
      const line = lineFor(kind, still);
      if (still) nags += 1;
      met.add(kind);
      told.set(id, time);
      kinds.set(kind, time);
      return { key: `${still ? "press" : "near"}:${id}`, line };
    },
  };
}
