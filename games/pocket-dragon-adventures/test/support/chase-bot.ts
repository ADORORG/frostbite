import { acrossAt, isGood, lanes, type Placed } from "../../src/rules/road.ts";
import type { Chase, PlayState } from "../../src/rules/types.ts";
import type { BotHands } from "./bot.ts";

// The bot at the wheel: it looks down the road for the lane with the least in the way and the most worth having, leans that way, burns
// off what fire will clear, and holds on for the extra speed while there is diesel to spare.
const looks = 34_000;

const worth = (item: Placed, chase: Chase): number => {
  const far = item.s - chase.s;
  const near = 1.4 - far / looks;
  if (item.kind === "diesel") return (chase.fuel < 60_000 ? 90 : 12) * near;
  if (item.kind === "box") return 4 * near;
  return (isGood(item.kind) ? 9 : -60) * near;
};

export function chaseMove(hands: BotHands, state: PlayState): void {
  const { chase } = state;
  if (chase === null) return;
  const ahead = chase.course.items.filter(
    (item, k) =>
      chase.gone[k] === 0 && item.s > chase.s && item.s < chase.s + looks,
  );
  const value = (lane: number): number =>
    ahead
      .filter(
        (item) =>
          Math.abs(
            acrossAt(
              item,
              state.tick +
                Math.trunc((item.s - chase.s) / Math.max(200, chase.speed)),
            ) - lane,
          ) < 1_300,
      )
      .reduce((sum, item) => sum + worth(item, chase), 0) -
    Math.abs(lane - chase.x) / 400;
  const best = [...lanes].sort((a, b) => value(b) - value(a))[0] ?? 0;
  const off = best - (chase.x + chase.drift * 9);
  hands.way(off > 350 ? 2 : off < -350 ? 14 : 0);
  hands.fire(
    state.fire > 420 &&
      ahead.some(
        (item) =>
          !isGood(item.kind) &&
          Math.abs(acrossAt(item, state.tick) - chase.x) < 1_500 &&
          item.s < chase.s + 16_000,
      ),
  );
  hands.run(chase.fuel > 65_000);
}
