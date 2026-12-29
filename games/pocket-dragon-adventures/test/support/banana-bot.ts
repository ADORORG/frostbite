import { alive } from "../../src/rules/bananas.ts";
import { distanceSquared, headingTo } from "../../src/rules/geometry.ts";
import { inMoment } from "../../src/rules/moments.ts";
import type { BotHands } from "./bot.ts";

// The bot's answer to the banana bunch: while any banana is running near it, it turns on the nearest (stepping toward it if it is far)
// and breathes fire at it, and goes back to its plan once none is near. True while it is fighting.
const near = 2_800;

export function fightBananas(hands: BotHands, wasFighting: boolean): boolean {
  const state = hands.state();
  const running = state.bananas.filter(
    (banana) =>
      alive(banana) &&
      banana.out <= state.tick &&
      distanceSquared(state, banana) < near * near,
  );
  if (state.phase !== "explore" || inMoment(state) || running.length === 0) {
    if (wasFighting) {
      hands.fire(false);
      hands.way(-1);
    }
    return false;
  }
  const nearest = running.reduce((best, banana) =>
    distanceSquared(state, banana) < distanceSquared(state, best)
      ? banana
      : best,
  );
  const facing = headingTo(state, nearest);
  hands.way(
    state.facing !== facing || distanceSquared(state, nearest) > 1_500 ** 2
      ? facing
      : -1,
  );
  hands.fire(true);
  return true;
}
