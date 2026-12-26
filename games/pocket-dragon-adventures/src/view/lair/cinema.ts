import { Vector3 } from "three";

import { ticksPerSecond } from "../../rules/constants.ts";
import {
  arriveMoment,
  bossMoment,
  climbMoment,
  defuMoment,
  doorMoment,
  inMoment,
  kartMoment,
  launchMoment,
  lostMoment,
  momentTicks,
  pipeTicks,
  spillMoment,
  vaultMoment,
  babiesMoment,
  stonesMoment,
} from "../../rules/moments.ts";
import { vaultSpot } from "../../rules/places.ts";
import type { PlayState } from "../../rules/types.ts";
import { metres } from "./build.ts";
import type { Mood } from "./defu.ts";
import { arriveBeats, skidPose } from "../road/pose.ts";
import { giantBeats } from "./giant.ts";
import {
  bossShot,
  eye,
  launchBeats,
  launchShot,
  liftShot,
  look,
  screenShot,
  spillShot,
} from "./climb-film.ts";
import { hatchShot, risingShot } from "./stones-film.ts";
import { lowOf, ridden } from "./lift.ts";
import { lostSet } from "../lost/beats.ts";
import { lostEye, lostLook, lostShot, lostVeil } from "../lost/shots.ts";

// The second quest's films, as numbers: where the camera is and what it looks at in each, what Defu is doing, and the dark (or the white)
// that falls between places. The rules hold the world still for each of them (`rules/moments.ts`).
export { eye, look } from "./climb-film.ts";

const ease = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

// Where Defu reads, high in her tower: far from everything else.
export const towerAt = new Vector3(0, 0, -400);
export const readsAt = new Vector3(0, 0, -401);
// Where her screen of light hangs, with the dragon in it.
export const seenAt = new Vector3(1.55, 1.2, -399.3);

// When each part of the first film begins (seconds).
export const defuBeats = {
  ask: 3.4,
  command: 8.2,
  see: 4.5,
  seen: 6.2,
} as const;

export const momentSeconds = (state: PlayState, alpha: number): number =>
  (state.tick - state.momentAt + alpha) / ticksPerSecond;

function defuShot(s: number): void {
  const { x, z } = readsAt;
  if (s < defuBeats.ask) {
    const t = ease(s / defuBeats.ask);
    eye.set(x - 2.6 + 1.5 * t, 1.5 + 0.12 * t, z + 4.6 - 2.5 * t);
    look.set(x, 1.22 + 0.2 * t, z);
  } else if (s < defuBeats.seen) {
    const t = ease((s - defuBeats.ask) / 2.4);
    eye.set(x - 0.42 + 0.2 * t, 1.62, z + 1.75 - 0.35 * t);
    look.set(x + 0.02, 1.66, z);
  } else if (s < defuBeats.command) {
    // Over her shoulder, at what she sees.
    const t = ease((s - defuBeats.seen) / 2);
    eye.set(x - 0.75, 1.95, z - 0.95 + 0.25 * t);
    look.set(seenAt.x - 0.15, 1.18, seenAt.z);
  } else {
    const t = ease((s - defuBeats.command) / 3);
    eye.set(x - 1.5 + 0.6 * t, 1.05, z + 2.7 - 0.5 * t);
    look.set(x - 0.05, 1.5, z);
  }
}

// The kart sliding in, her ship over the Lair and what comes down out of it, and the way ahead.
function arriveShot(s: number): void {
  if (s < arriveBeats.ship) {
    const kart = skidPose(s);
    eye.set(2.7 - 0.5 * s, 0.62 + 0.12 * s, -308.6 + 0.3 * s);
    look.set(kart.x * 0.9, 0.62, kart.z);
  } else if (s < arriveBeats.walk) {
    const t = ease((s - arriveBeats.ship) / 3);
    eye.set(-7.5 + 2.5 * t, 1.1 + 0.5 * t, -308 - 1.5 * t);
    look.set(1.2 - 1.2 * t, 12.5 - 10.2 * t, -330 + 4 * t);
  } else {
    const t = ease((s - arriveBeats.walk) / 2.7);
    eye.set(2.6 * (1 - t), 4.4 - 2.6 * t, -297.5 - 3.9 * t);
    look.set(0, 2.6 - 1.7 * t, -318 + 12 * t);
  }
}

// The ceiling of the Crossing coming down to the flute, and the climb.
function vaultShot(s: number): void {
  const [x, z] = [metres(vaultSpot.x), metres(vaultSpot.z)];
  if (s < 3.4) {
    const t = ease(s / 3.2);
    eye.set(x - 3.2, 1.1, z - 5.6 + 0.6 * t);
    look.set(x, 4.4 + 0.7 * t, z);
  } else {
    const t = ease((s - 3.4) / 3.6);
    eye.set(x - 3.4 + 0.6 * t, 1.6 + 0.5 * t, z - 6.2);
    look.set(x, 4.6 - 2.3 * t, z);
  }
}
function climbShot(s: number, hero: Vector3, up: boolean): void {
  const half = s < 1.5;
  if (half === up) {
    const [x, z] = [metres(vaultSpot.x), metres(vaultSpot.z)];
    eye.set(x - 2.4, up ? 1 + s : 2.4 - 0.8 * (s - 1.5), z - 4);
    look.set(x, up ? 1.2 + 2 * s : 3.4 - 1.6 * (s - 1.5), z);
  } else {
    eye.set(hero.x + 2.2, 2.3, hero.z - 3.2);
    look.set(hero.x, 0.8, hero.z + 1.6);
  }
}

// Places the camera for the film that is playing; false when none of these is.
export function filmLair(
  state: PlayState,
  alpha: number,
  hero: Vector3,
  // Seconds since the run ended, once it has: the last film turns on behind the card.
  after = 0,
): boolean {
  const s = momentSeconds(state, alpha) + after;
  const won = state.ended && state.lair?.spilled === true;
  if (!won && !inMoment(state)) return false;
  switch (state.moment) {
    case defuMoment:
      defuShot(s);
      return true;
    case arriveMoment:
      arriveShot(s);
      return true;
    case doorMoment:
      if (ridden(state, alpha) === null)
        screenShot(s, state.lair?.stage === 2 ? 2 : 1, hero);
      else liftShot(s, lowOf(state, alpha), hero);
      return true;
    case bossMoment:
      bossShot(s, lowOf(state, alpha), hero);
      return true;
    case launchMoment:
      launchShot(s);
      return true;
    case lostMoment:
      if (lostSet(s) === null) launchShot(s);
      else {
        lostShot(s, s);
        eye.copy(lostEye);
        look.copy(lostLook);
      }
      return true;
    case spillMoment:
      spillShot(s);
      return true;
    case vaultMoment:
      vaultShot(s - pipeTicks / ticksPerSecond);
      return true;
    case stonesMoment:
      risingShot(s);
      return true;
    case babiesMoment:
      hatchShot(s, state.lair?.stones?.pattern ?? []);
      return true;
    case climbMoment:
      climbShot(
        s,
        hero,
        state.climbing === 1 || (state.climbing === 0 && state.aloft),
      );
      return true;
    default:
      return false;
  }
}

// What Defu is doing in each film (null where she is not in it), and whether she is speaking.
export function defuActs(
  state: PlayState,
  s: number,
): { readonly mood: Mood; readonly speaking: boolean } | null {
  switch (state.moment) {
    case defuMoment:
      return s < defuBeats.see
        ? { mood: "reading", speaking: s < 2.6 }
        : s < defuBeats.seen + 1
          ? { mood: "shocked", speaking: s > 5.2 }
          : s < 9
            ? { mood: "raging", speaking: true }
            : { mood: "commanding", speaking: true };
    case bossMoment:
      return s < 5.4
        ? { mood: s < 3.4 ? "calm" : "commanding", speaking: s > 2.9 }
        : { mood: "laughing", speaking: false };
    case launchMoment:
    case lostMoment:
      return { mood: "laughing", speaking: false };
    case spillMoment:
      return s < giantBeats.scared
        ? { mood: "shocked", speaking: s > 1 && s < 3.4 }
        : s < giantBeats.calls
          ? { mood: "scared", speaking: s < giantBeats.scared + 2 }
          : s < giantBeats.taken
            ? s < giantBeats.boards
              ? {
                  mood: s < giantBeats.low - 0.6 ? "calling" : "scared",
                  speaking: s < giantBeats.calls + 2,
                }
              : { mood: "fleeing", speaking: false }
            : { mood: "riding", speaking: s < giantBeats.floor + 1 };
    default:
      return null;
  }
}

// What falls over the picture between places: how much (0 to 1), and whether it is white.
export function veilOf(
  state: PlayState,
  alpha = 0,
): { readonly dark: number; readonly white: number } {
  const clear = { dark: 0, white: 0 };
  if (!inMoment(state)) return clear;
  const s = momentSeconds(state, alpha);
  const total = (momentTicks[state.moment] ?? 0) / ticksPerSecond;
  const near = (at: number, wide: number): number =>
    Math.max(0, 1 - Math.abs(s - at) / wide);
  switch (state.moment) {
    case doorMoment:
      return { dark: 1 - ease((s - 0.4) / 1.4), white: 0 };
    case defuMoment:
      return {
        dark: Math.max(1 - ease(s / 0.9), ease((s - total + 0.6) / 0.5)),
        white: 0,
      };
    case kartMoment:
    case arriveMoment:
    case bossMoment:
      return { dark: 1 - ease(s / 0.8), white: 0 };
    case climbMoment:
      return { dark: near(1.5, 0.45), white: 0 };
    case launchMoment:
      return {
        dark: ease((s - total + 0.7) / 0.6),
        white: near(launchBeats.flash, 0.6),
      };
    case lostMoment:
      return lostVeil(s);
    case spillMoment:
      return { dark: 0, white: 0.75 * near(giantBeats.made, 0.45) };
    default:
      return clear;
  }
}
