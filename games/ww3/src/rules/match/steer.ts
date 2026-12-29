import { noStick, tiredStamina } from "../constants.ts";
import { fenceCrossed } from "../arena.ts";
import { distanceSquared, moved, toward, within } from "../geometry.ts";
import { waypoint } from "../route.ts";
import { act } from "./attack.ts";
import { fenceLive } from "./fences.ts";
import type { MatchState, Wrestler } from "./types.ts";

// How the computer moves and presses: the same stick and buttons the player has.

// Heads for (x, z) the way the arena allows, sprinting when it is far, and holding back from a live fence rather than walking into it.
export function goTo(
  match: MatchState,
  self: Wrestler,
  x: number,
  z: number,
): void {
  self.tx = x;
  self.tz = z;
  const far = distanceSquared(self.x, self.z, x, z) > 2_000 * 2_000;
  self.sprint = far && self.stamina >= tiredStamina * 2;
  if (within(self.x, self.z, x, z, 250)) {
    self.stick = noStick;
    return;
  }
  const [wx, wz] = waypoint(self.x, self.z, x, z);
  const direction = toward(wx - self.x, wz - self.z);
  const [ax, az] = moved(self.x, self.z, direction, 700);
  const fence = fenceCrossed(self.x, self.z, ax, az);
  self.stick = fence >= 0 && fenceLive(match, fence) ? noStick : direction;
}

export function press(
  match: MatchState,
  index: number,
  self: Wrestler,
  button: number,
): void {
  self.stick = noStick;
  self.sprint = false;
  act(match, index, button);
}
