import type { PlayState } from "../../rules/types.ts";
import { borne, borneNow } from "./borne.ts";
import { drank, drinkingAt } from "./drinking.ts";
import { piped, pipingAt } from "./piping.ts";
import { shoved, shovingNow } from "./shoving.ts";
import type { Stance } from "./stance.ts";

// What the dragon does with both its front paws: plays the flute, drinks a potion, shoves a stone, or lets them dangle as it is carried. None of them, most of the time.
export function sipping(
  stance: Stance,
  state: PlayState,
  alpha: number,
  time: number,
): void {
  piped(stance, pipingAt(state, alpha), time);
  drank(stance, drinkingAt(state, alpha), time);
  shoved(stance, shovingNow(state), time);
  borne(stance, borneNow(state), time);
}
