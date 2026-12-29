import {
  bladeHurt,
  hurtTicks,
  jetHurt,
  laserHurt,
  lavaEvery,
  lavaHurt,
  rockHurt,
  rockReach,
  rollSafeTicks,
  rollTicks,
} from "./constants.ts";
import { within } from "./geometry.ts";
import {
  bladeReachX,
  bladeReachZ,
  bladeZ,
  crackAt,
  jetPhase,
  jetReach,
  laserPhase,
  laserReach,
} from "./hazards.ts";
import { blades, jets, rooms, traps } from "./level.ts";
import { countOf, has } from "./state.ts";
import type { PlayState } from "./types.ts";

// What hurts the dragon, tick by tick. Nobody is ever hurt but the dragon, and only its health: a hit takes some away and leaves it safe
// for a moment. A roll carries it through beams, jets, blades and falling rocks unhurt (all but its last two ticks); a hop carries it over
// molten floor. Every egg it carries makes the Depths harder on it: each hit and each burn takes an eighth more for every egg in hand.
// While a called dragon stays, nothing hurts; with the Scale Charm (the twelfth relic) every hurt is halved.
export const harder = (amount: number, state: PlayState): number => {
  if (state.helper > 0) return 0;
  // Once they have hatched there are none to carry.
  const carried =
    state.phase === "lair" || state.phase === "chase" ? 0 : countOf(state.eggs);
  const more = amount + Math.trunc((amount * carried) / 8);
  return has(state.relics, 11) ? Math.trunc(more / 2) : more;
};

export const rollSafe = (state: PlayState): boolean =>
  state.rolling > rollTicks - rollSafeTicks;

export function hit(state: PlayState, amount: number): PlayState {
  if (state.hurt > 0 || state.helper > 0) return state;
  return {
    ...state,
    health: state.health - harder(amount, state),
    hurt: hurtTicks,
    lastHurt: state.tick,
    scratched: state.scratched || state.phase === "escape",
  };
}

const inGallery = (state: PlayState): boolean =>
  state.z >= rooms.gallery.z0 &&
  state.z <= rooms.gallery.z1 &&
  state.x >= rooms.gallery.x0 &&
  state.x <= rooms.gallery.x1;

// The Rune Gallery's lasers, while the dragon explores.
export function lasers(state: PlayState): PlayState {
  if (state.phase !== "explore" || !inGallery(state)) return state;
  let next = state;
  traps.forEach((x, index) => {
    if (has(next.dark, index) || laserPhase(index, next.world) !== "firing")
      return;
    if (Math.abs(next.x - x) >= laserReach) return;
    next = rollSafe(next)
      ? { ...next, dodgedLaser: true }
      : hit(next, laserHurt);
  });
  return next;
}

const inFireRun = (state: PlayState): boolean =>
  state.x >= rooms.fireRun.x0 &&
  state.x <= rooms.fireRun.x1 &&
  state.z >= rooms.fireRun.z0 &&
  state.z <= rooms.fireRun.z1;

// The Fire Run's jets, blades and molten cracks, from the moment the collapse begins.
export function fireRun(state: PlayState): PlayState {
  if (state.phase !== "escape" || !inFireRun(state))
    return { ...state, scorching: 0 };
  let next = state;
  jets.forEach((x, index) => {
    if (
      jetPhase(index, next.world) !== "burning" ||
      Math.abs(next.x - x) >= jetReach
    )
      return;
    if (!rollSafe(next)) next = hit(next, jetHurt);
  });
  blades.forEach((x, index) => {
    if (
      Math.abs(next.x - x) >= bladeReachX ||
      Math.abs(next.z - bladeZ(index, next.world)) >= bladeReachZ
    )
      return;
    next = rollSafe(next)
      ? { ...next, dodgedBlade: true }
      : hit(next, bladeHurt);
  });
  if (crackAt(next.x) < 0) return { ...next, scorching: 0 };
  if (next.airborne > 0) return { ...next, hoppedLava: true, scorching: 0 };
  const scorching = next.scorching + 1;
  const burns = scorching % lavaEvery === 1;
  return {
    ...next,
    health: burns ? next.health - harder(lavaHurt, next) : next.health,
    lastHurt: burns ? next.tick : next.lastHurt,
    scorched: true,
    scorching,
  };
}

// Rocks that land this tick hurt the dragon if it stands under them and is not rolling; landed rocks are cleared away.
export function rocksLand(state: PlayState): PlayState {
  if (state.rocks.length === 0) return state;
  let next = state;
  for (const rock of state.rocks)
    if (
      rock.lands === state.world &&
      within(next, rock, rockReach) &&
      !rollSafe(next)
    )
      next = hit(next, rockHurt);
  return {
    ...next,
    rocks: next.rocks.filter((rock) => rock.lands > state.world),
  };
}
