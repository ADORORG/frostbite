import { hurtTicks, rollTicks } from "../rules/constants.ts";
import { eggs, incubator, runeStones } from "../rules/level.ts";
import { flightOf } from "../rules/powers.ts";
import type { PlayState } from "../rules/types.ts";
import type { Action } from "./beast/acts.ts";

// What the dragon in the Depths is doing and looking at, read from the run's state and the view's own timers.

// Something to look at within five metres: the eggs still on their pedestals, rune stones not yet read, the incubator once outside.
export function lookTarget(
  state: PlayState,
): { readonly x: number; readonly z: number } | null {
  const near: { x: number; z: number }[] = [];
  eggs.forEach((egg, index) => {
    if ((state.eggs & (1 << index)) === 0) near.push(egg);
  });
  runeStones.forEach((stone, index) => {
    if ((state.read & (1 << index)) === 0) near.push(stone);
  });
  if (state.phase === "out" || state.phase === "hatching") near.push(incubator);
  let best: { x: number; z: number } | null = null;
  let distance = 5_000 * 5_000;
  for (const point of near) {
    const d = (point.x - state.x) ** 2 + (point.z - state.z) ** 2;
    if (d < distance) {
      distance = d;
      best = point;
    }
  }
  return best;
}

// What the dragon is doing on this frame, and how far through it: the run's own timers first, then what the view keeps time for.
export function actionOf(
  state: PlayState,
  alpha: number,
  since: {
    readonly reach: number;
    readonly hurt: number;
    readonly fire: number;
    readonly arrive: number;
    readonly charged: number;
    // Seconds since it fainted (infinite when it has not).
    readonly fainted?: number;
  },
): { readonly action: Action; readonly t: number } {
  if (since.arrive < 1) return { action: "land", t: since.arrive };
  if (since.charged < 1.4) return { action: "super", t: since.charged / 1.4 };
  if (state.rolling > 0)
    return {
      action: "roll",
      t: (rollTicks - state.rolling + alpha) / rollTicks,
    };
  if (state.airborne > 0 && state.flapping && state.flown > 0)
    return { action: "fly", t: 0.5 };
  if (state.airborne > 0) {
    const flight = Math.max(state.airborne, flightOf(state));
    return {
      action: "hop",
      t: Math.min(1, (flight - state.airborne + alpha) / flight),
    };
  }
  // Charging the blast: jaws open on the fire gathering in its mouth.
  if (state.charging) return { action: "fire", t: 0.45 };
  if (state.ended && state.cause === "hatched")
    return { action: "cheer", t: 0.5 };
  if (state.ended && state.cause === "fainted")
    return { action: "faint", t: Math.min(1, (since.fainted ?? 9) / 2.6) };
  if (state.ended) return { action: "sit", t: 1 };
  if (since.hurt < hurtTicks / 30)
    return { action: "hurt", t: since.hurt / (hurtTicks / 30) };
  if (since.fire < 1) return { action: "fire", t: since.fire };
  if (since.reach < 1.1) return { action: "reach", t: since.reach / 1.1 };
  return { action: "none", t: 0 };
}
