import { aimOf, type Target } from "../../rules/act.ts";
import { ticksPerSecond } from "../../rules/constants.ts";
import { canRise } from "../../rules/growth.ts";
import { things } from "../../rules/things.ts";
import type { PlayState } from "../../rules/types.ts";
import { isQuest, type PressKind, pressOf } from "../../script/press.ts";
import { seats } from "../../view/seats.ts";
import type { Saying } from "./saying.ts";

// When whoever you play says what to press. As soon as they come up to something the story waits for they say so, in full for the first of
// a kind and in a few words for the next; if you stand by it nine seconds and do nothing they say it again, another way, and then less and
// less often. Everything else in the house gets its word the first time you meet its kind, and no more. Come back to a thing spoken of a
// while ago, and it is spoken of again.
export interface Pressing {
  clear(): void;
  // `free` is whether they may speak now.
  next(state: PlayState, free: boolean): Saying | null;
}

export const nagTicks = ticksPerSecond * 9;
const againTicks = ticksPerSecond * 25;
// How long the lead must have been beside a thing: a step past it is not coming up to it.
const settled = { quest: 6, side: 16 } as const;
const spacing = ticksPerSecond * 4;

function thingKind(index: number): PressKind {
  const id = things[index]?.id ?? "";
  if (id === "books" || id === "swing") return id;
  if (id.startsWith("fire")) return "fire";
  return id in seats ? "seat" : "thing";
}

// What kind of thing a target is to somebody who does not know the game yet; null where there is nothing to say about it.
export function kindOf(state: PlayState, target: Target): PressKind | null {
  switch (target.kind) {
    case "story":
      if (target.id !== "tree" || !state.touchedTree) return target.id;
      return canRise(state) ? "rise" : null;
    case "family":
      return target.id;
    case "bed":
      return state.garden[target.index] === 0 ? "plant" : "tend";
    case "lamp":
      return state.lamps[target.index] === true ? null : "light";
    case "thing": {
      const kind = thingKind(target.index);
      // A fire that burns needs nothing more.
      return kind === "fire" && state.thingsOn[target.index] === true
        ? null
        : kind;
    }
    default:
      return target.kind;
  }
}

// What the lead stands by now: its kind, and a name for this one of them.
export function besideOf(
  state: PlayState,
): { readonly id: string; readonly kind: PressKind } | null {
  const target = aimOf(state)?.target;
  const kind = target === undefined ? null : kindOf(state, target);
  if (target === undefined || kind === null) return null;
  return {
    id: "index" in target ? `${kind}${String(target.index)}` : kind,
    kind,
  };
}

export function createPressing(): Pressing {
  const met = new Set<PressKind>();
  // When each thing, and each kind of thing, was last spoken of.
  const told = new Map<string, number>();
  const kinds = new Map<PressKind, number>();
  let by: string | null = null;
  let since = 0;
  let nags = 0;
  return {
    clear() {
      met.clear();
      told.clear();
      kinds.clear();
      by = null;
    },
    next(state, free) {
      const { tick } = state;
      const beside = besideOf(state);
      if ((beside?.id ?? null) !== by) {
        by = beside?.id ?? null;
        since = tick;
        nags = 0;
      }
      if (beside === null || !free) return null;
      const { id, kind } = beside;
      const quest = isQuest(kind);
      if (tick - since < (quest ? settled.quest : settled.side)) return null;
      const last = told.get(id) ?? Number.NEGATIVE_INFINITY;
      const still = last >= since;
      const { again, first, still: another } = pressOf(kind);
      const due = still
        ? quest && tick - last >= nagTicks * (nags + 1)
        : tick - last >= againTicks &&
          tick - (kinds.get(kind) ?? Number.NEGATIVE_INFINITY) >= spacing &&
          (quest || !met.has(kind) || again !== undefined);
      if (!due) return null;
      const line = still
        ? (another ?? again ?? first)
        : met.has(kind)
          ? (again ?? first)
          : first;
      if (still) nags += 1;
      met.add(kind);
      told.set(id, tick);
      kinds.set(kind, tick);
      return { key: `press:${id}`, line };
    },
  };
}
