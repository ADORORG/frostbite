import { eggsPerHeart } from "../rules/constants.ts";
import { colour } from "./palette.ts";
import { write } from "./text.ts";

// The few words when fifty more eggs bring a heart (`../rules/egg-hearts.ts`), across the screen for two seconds from the tick it came:
// how many eggs it took (counting the quest's levels before this one) and the heart. They sit at a height clear of the level's own
// banners and of Glitchy: in the middle of the screen in Egg Hills, and higher where the camera keeps Glitchy in the middle (the castle,
// the woods).
export const eggHeartTicks = 120;
export const eggHeartRow = 70;

export function eggHeartNote(
  context: CanvasRenderingContext2D,
  tick: number,
  eggHeart: number,
  eggs: number,
  row = eggHeartRow,
): void {
  if (eggHeart < 0 || tick - eggHeart >= eggHeartTicks) return;
  const reached = Math.floor(eggs / eggsPerHeart) * eggsPerHeart;
  write(
    context,
    `${String(reached)} EGGS! +1 HEART`,
    128,
    row,
    10,
    colour.gold,
  );
}
