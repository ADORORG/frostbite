import { distanceSquared, within } from "../geometry.ts";
import { itemTarget, selfUse } from "./items.ts";
import { isStanding, roll } from "./shared.ts";
import { goTo, press } from "./steer.ts";
import type { MatchState, Wrestler } from "./types.ts";

// The computer and the power-ups: it uses what it holds as soon as there is someone to use it on, and goes for one lying near when no
// rival is on top of it. True when that is what it does this time.
export function itemPlan(
  match: MatchState,
  index: number,
  self: Wrestler,
): boolean {
  if (self.item >= 0) {
    const target = itemTarget(match, index, self);
    if (target < 0 && target !== selfUse) return false;
    press(match, index, self, 2);
    return true;
  }
  if (match.items.length === 0 || roll(match, 100) >= 30 + self.level * 6)
    return false;
  const crowded = match.wrestlers.some(
    (other) =>
      other.team !== self.team &&
      isStanding(other) &&
      within(self.x, self.z, other.x, other.z, 1_200),
  );
  if (crowded) return false;
  let best = -1;
  let bestDistance = 3_500 * 3_500;
  match.items.forEach(({ x, z }, at) => {
    const distance = distanceSquared(self.x, self.z, x, z);
    if (distance < bestDistance) {
      best = at;
      bestDistance = distance;
    }
  });
  const found = match.items[best];
  if (found === undefined) return false;
  self.target = -1;
  goTo(match, self, found.x, found.z);
  return true;
}
