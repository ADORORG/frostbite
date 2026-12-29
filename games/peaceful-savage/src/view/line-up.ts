import { Vector3 } from "three";

import { type HeroId, heroIds } from "../rules/constants.ts";
import { lineUpOf } from "./antics.ts";
import type { Character } from "./body/character.ts";
import type { FamilyFrame, Move } from "./family.ts";

// The family before anyone leads: side by side in the meadow before the front door, the house behind them, the one being looked at stepped
// forward with a wave.
export const standAt = new Vector3(0, 0, -7);

export const placeInLine = (hero: HeroId, chosen: boolean): Vector3 =>
  new Vector3((heroIds.indexOf(hero) - 1.5) * 1.3, 0, chosen ? -1.3 : 0).add(
    standAt,
  );

export function createLineUp(
  characters: Readonly<Record<HeroId, Character>>,
  move: Move,
): (frame: FamilyFrame) => void {
  // Who last stepped out, and when.
  let shown: HeroId | null = null;
  let since = 0;
  return (frame) => {
    if (shown !== frame.select) {
      shown = frame.select;
      since = frame.time;
    }
    for (const hero of heroIds) {
      const chosen = hero === frame.select;
      const { legs } = characters[hero];
      move(
        hero,
        placeInLine(hero, chosen),
        Math.PI,
        lineUpOf(hero, frame.time - since, chosen, legs),
        frame,
        "ease",
      );
    }
  };
}
