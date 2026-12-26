import { Vector3 } from "three";

import type { EffectName } from "../../audio.ts";
import { type HeroId, ticksPerSecond } from "../../rules/constants.ts";
import { places } from "../../rules/layout.ts";
import { things } from "../../rules/things.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Acting } from "../acting.ts";
import {
  type Drink,
  eating,
  kindOf,
  type Meal,
  type Snack,
  taking,
  turn,
  turns,
} from "./eating.ts";

// Eating and drinking, seen only. Whoever leads opens the fridge, pours the juice, runs the tap, pops the toaster or makes pancakes, and
// everyone there has some (eating.ts).

// Which of the house's things have something in them to eat or drink, and what each of the family takes.
const everyone = (
  what: Snack,
  drink: Drink | null = null,
): Readonly<Record<HeroId, { drink: Drink | null; what: Snack }>> => {
  const same = { drink, what };
  return { ali: same, heerah: same, kai: same, zora: same };
};
const servings: Readonly<
  Record<string, ReturnType<typeof everyone> | undefined>
> = {
  fridge: {
    ali: { drink: null, what: "apple" },
    heerah: { drink: "berry", what: "drink" },
    kai: { drink: "orange", what: "drink" },
    zora: { drink: null, what: "carrot" },
  },
  ice: everyone("drink", "water"),
  juice: everyone("drink", "orange"),
  stove: everyone("pancake"),
  tap: everyone("drink", "water"),
  toaster: everyone("toast"),
};
const heights: Readonly<Record<string, number>> = { fridge: 1.05 };

export interface Meals {
  // What one of them is doing about it, if anything; `place` is theirs among the ones there (the lead first).
  of(hero: HeroId, place: number): Acting | null;
  // Whether one has turned round with what they took.
  turned(place: number): boolean;
  // What has just been heard.
  sounds(): readonly EffectName[];
  // Follows the run: whether anyone is at a meal.
  update(state: PlayState, dt: number, may: boolean): boolean;
}

export function createMeals(): Meals {
  let served: { from: Vector3; id: string } | null = null;
  let since = 0;
  let seen = -1;
  let heard: EffectName[] = [];
  const mealOf = (hero: HeroId): Meal | null => {
    const own = served === null ? undefined : servings[served.id]?.[hero];
    return served === null || own === undefined
      ? null
      : { ...own, from: served.from };
  };
  const later = (place: number): number => since - place * 0.55;
  return {
    of(hero, place) {
      const meal = mealOf(hero);
      return meal === null ? null : eating(meal, later(place));
    },
    sounds() {
      const out = heard;
      heard = [];
      return out;
    },
    turned: (place) => served !== null && later(place) > taking * 0.75,
    update(state, dt, may) {
      const { news } = state;
      if (news !== null && news.tick !== seen) {
        seen = news.tick;
        const index = Number(news.detail);
        const thing = news.kind === "thing" ? things[index] : undefined;
        const id = news.kind === "pancakes" ? "stove" : (thing?.id ?? "");
        const at = news.kind === "pancakes" ? places.stove : thing;
        const on = news.kind === "pancakes" || state.thingsOn[index] === true;
        // Only just now: a run looked at from the middle is not at the table.
        const fresh = state.tick - news.tick < ticksPerSecond;
        if (servings[id] !== undefined && at !== undefined && on && fresh) {
          served = {
            from: new Vector3(at.x / 1000, heights[id] ?? 1.02, at.z / 1000),
            id,
          };
          // After pancakes there is a cheer first.
          since = id === "stove" ? -2.6 : 0;
        }
      }
      if (!may) served = null;
      if (served === null) return false;
      const before = since;
      since += dt;
      const kinds = Object.values(servings[served.id] ?? {});
      const [first] = kinds;
      if (first !== undefined)
        heard.push(...soundsOf(first.what, before, since));
      if (since > 14.5) served = null;
      return served !== null && since >= 0;
    },
  };
}

// What the lead's own bites and sips sound like, between one moment and the next.
function soundsOf(what: Snack, from: number, to: number): EffectName[] {
  const kind = kindOf(what);
  const out: EffectName[] = [];
  for (let k = 0; k < turns[kind]; k += 1) {
    const at = taking + turn[kind] * (k + 0.28);
    if (from >= at || to < at) continue;
    if (kind === "sip") out.push("sip");
    else out.push(what === "apple" || what === "carrot" ? "crunch" : "munch");
  }
  return out;
}
