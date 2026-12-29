import type { Wrestler } from "../roster/index.ts";
import type { Act } from "./body/animate.ts";
import { ringCentres } from "./arena/layout.ts";
import type { Ride } from "./vehicles.ts";

// How each wrestler makes their entrance. Most come through the crowd, rise through the floor of the main ring, or are lowered from
// the rafters on a sky lift. Legends (and anyone who has taken three belts) arrive by jet, rocket or flying saucer. The top of the card
// (a Legend, or anyone holding a belt) also gets the full cinematic: columns of flame, the crowd losing its mind, and at the end they
// walk up, grab the camera and crack the fourth wall.

export type Style = "crowd" | "floor" | "sky" | Ride;

export interface Plan {
  readonly style: Style;
  readonly cinematic: boolean;
}

export interface Moment {
  readonly x: number;
  readonly z: number;
  readonly lift: number;
  readonly yaw: number;
  readonly act: Act;
  // Where the ride (or the lift's platform) is, if it is showing.
  readonly ride: readonly [number, number, number] | null;
  // The camera: following them, or grabbed.
  readonly grab: boolean;
  readonly heat: number;
}

const rides: readonly Ride[] = ["jet", "rocket", "ufo"];
const walks: readonly Style[] = ["crowd", "floor", "sky"];

export function planOf(wrestler: Wrestler, belts: number): Plan {
  const legend = wrestler.fighter.tier === "legend";
  const index = wrestler.fighter.index;
  const style =
    legend || belts >= 3
      ? (rides[index % 3] ?? "jet")
      : (walks[index % 3] ?? "crowd");
  return { cinematic: legend || belts >= 1, style };
}

// How long it lasts, seconds.
export const lengthOf = (plan: Plan): number => (plan.cinematic ? 7.2 : 5.4);

const [ringX, ringZ] = ringCentres[0] ?? [0, 0];
const clamp = (value: number): number => Math.max(0, Math.min(1, value));
const ease = (value: number): number => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

function arrival(style: Style, t: number): Omit<Moment, "grab" | "heat"> {
  const yaw = 0;
  if (style === "crowd") {
    const down = ease(t / 2.6);
    const cross = ease((t - 2.6) / 1.8);
    const x = 5 + (3.3 - 5) * down + (ringX + 1.4 - 3.3) * cross;
    const z = 12 + (7.9 - 12) * down + (ringZ + 2 - 7.9) * cross;
    const lift = 1.2 - 2.2 * down + (cross > 0.85 ? 1 : 0);
    return {
      act: { gait: t < 4.4 ? 1 : 0, pose: t < 4.4 ? "point" : "cheer" },
      lift,
      ride: null,
      x,
      yaw: Math.atan2(ringX - x, ringZ - z),
      z,
    };
  }
  if (style === "floor") {
    const rise = ease((t - 1) / 2.2);
    return {
      act: { pose: rise < 1 ? "crouchUp" : "flex", next: "flex", mix: rise },
      lift: -2.1 + rise * 2.1,
      ride: [ringX, -0.05, ringZ],
      x: ringX,
      yaw,
      z: ringZ,
    };
  }
  if (style === "sky") {
    const drop = ease((t - 0.5) / 3.2);
    const lift = 9 - drop * 9;
    return {
      act: { pose: drop < 1 ? "belt" : "cheer" },
      lift,
      ride: [ringX, lift - 0.08, ringZ],
      x: ringX,
      yaw,
      z: ringZ,
    };
  }
  if (style === "jet") {
    const fly = ease(t / 2);
    const jetZ = ringZ - 30 + fly * 30;
    const fall = clamp((t - 2.1) / 0.7);
    const lift = t < 2.1 ? 6.6 : 6.6 * (1 - fall * fall);
    const away = clamp((t - 3) / 2);
    return {
      act: { pose: fall < 1 ? "tuck" : "stance" },
      lift,
      ride: [ringX, 7.2 + away * 9, jetZ + away * 25],
      x: ringX,
      yaw,
      z: ringZ,
    };
  }
  if (style === "rocket") {
    const land = ease(t / 2.6);
    return {
      act: { pose: t < 2.8 ? "stand" : "flex" },
      lift: 0,
      ride: [ringX + 1.2, 24 - land * 24, ringZ - 0.6],
      x: t < 2.8 ? ringX + 1.2 : ringX,
      yaw,
      z: t < 2.8 ? ringZ - 0.6 : ringZ,
    };
  }
  const hover = ease(t / 1.4);
  const beam = ease((t - 1.4) / 2);
  const leave = clamp((t - 3.8) / 1.2);
  return {
    act: { pose: beam < 1 ? "spread" : "cheer" },
    lift: 5.4 * (1 - beam),
    ride: [ringX + leave * 14, 20 - hover * 13.6 + leave * 12, ringZ],
    x: ringX,
    yaw: beam < 1 ? t * 1.6 : 0,
    z: ringZ,
  };
}

// Where everything is `t` seconds into the entrance.
export function momentOf(plan: Plan, t: number): Moment {
  const base = arrival(plan.style, Math.min(t, 5.4));
  const heat = plan.cinematic ? 1 : Math.min(1, 0.4 + t * 0.12);
  if (!plan.cinematic || t < 5.4) return { ...base, grab: false, heat };
  // The camera grab: they march up to the lens, take hold of it and shout down it.
  const close = ease((t - 5.4) / 0.6);
  return {
    ...base,
    act: { face: "yell", pose: close < 1 ? "point" : "shout" },
    grab: close >= 0.5,
    heat,
    z: base.z + close * 1.2,
  };
}
