import { defu } from "../rules/woods/base-map.ts";
import { sceneTicks } from "../rules/woods/scenes.ts";
import type { WoodsState } from "../rules/woods/types.ts";
import { colour, friendColours } from "./palette.ts";
import { middleOf } from "./woods-base-tiles.ts";

// The finale, after the rocket is defused (the `peace` scene of `rules/woods/scenes.ts`), as both views show it: where each egg, each
// hatchling and each dragon is at each moment, in tiles of the woods' map (x east, y south, `lift` above the floor). It plays in eight
// beats of three seconds, a line of words each: the rocket's glass belly cracks open; its eggs pour out and spread over the hall; they
// hatch; the hatchlings scamper round; they huddle together and merge into one giant dragon; it breathes fire, and the rocket burns
// and topples; DeFu's tiger dragon swoops down for her; and they flee into the sky. Only the screen plays it: the rules just count it.
export const finaleBeats = 8;
export const hatchlingCount = 72;

export interface Place {
  readonly lift: number;
  readonly x: number;
  readonly y: number;
}

const clamp = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));
// How far a share is from one moment to another, from 0 (before) to 1 (after).
export const between = (share: number, from: number, to: number): number =>
  clamp((share - from) / (to - from), 0, 1);
// Eased in and out.
export const smooth = (value: number): number =>
  value * value * (3 - 2 * value);
export const mix = (from: number, to: number, share: number): number =>
  from + (to - from) * share;
export const fraction = (value: number): number => value - Math.floor(value);

// How far into the finale the state is, from 0 to 1: 1 once it has played (or been skipped), so the hall stays as it ended; null before
// the rocket is defused.
export function finaleShare(state: WoodsState): number | null {
  if (state.scene?.id === "peace")
    return clamp((state.tick - state.scene.start) / sceneTicks.peace, 0, 1);
  return state.outcome === "defused" && state.scene === null ? 1 : null;
}

// Seconds into the finale, for things that wobble, flicker and hop.
export const seconds = (share: number): number =>
  (share * sceneTicks.peace) / 60;

const rocket = middleOf("R");
export const rocketSpot: Place = { lift: 0, x: rocket.x, y: rocket.y };
// Where the hatchlings merge and the giant dragon stands: on the hall's floor, east of the rocket and nearer the camera.
export const giantSpot: Place = {
  lift: 0,
  x: rocket.x + 4.5,
  y: rocket.y + 1.5,
};
export const defuSpot: Place = { lift: 0, x: defu.x + 0.5, y: defu.y + 0.5 };

// The hall's floor south of DeFu's platform, which no egg or hatchling leaves.
const keepIn = (x: number, y: number): Place => ({
  lift: 0,
  x: clamp(x, 1.6, 26.4),
  y: clamp(y, 3.2, 9.5),
});

// The hatchlings come in Glitchy's colours, the four friends', pink, lavender and cyan: each its colour and its shade.
export const hatchlingColours: readonly (readonly [string, string])[] = [
  [colour.mint, colour.mintDark],
  ...friendColours,
  [colour.pink, "#c43a9e"],
  [colour.lavender, colour.lavenderDark],
  [colour.cyan, "#1fa8c4"],
];
export const hatchlingColour = (at: number): readonly [string, string] =>
  hatchlingColours[at % hatchlingColours.length] ?? [
    colour.mint,
    colour.mintDark,
  ];

// The moments of the finale, as shares of it.
export const crackShare = 0.04;
const spillFrom = 0.05;
const spillTo = 0.22;
const flight = 0.035;
const hatchFrom = 0.27;
const wobble = 0.04;
const mergeFrom = 0.5;
const mergeTrip = 0.07;
export const hopShare = 0.81;

// How much of the rocket's eggs have poured out of it.
export const spilled = (share: number): number =>
  between(share, spillFrom, spillTo);

// Where egg `at` lands: spread over the hall from the rocket by the golden angle, the first ones nearest it, a few of them piled on
// others close to it.
export function landing(at: number): Place {
  const reach = Math.sqrt((at + 0.5) / hatchlingCount);
  const angle = at * 2.39996;
  const spot = keepIn(
    rocket.x + Math.cos(angle) * (1.3 + 10 * reach),
    rocket.y + 0.4 + Math.sin(angle) * (1.2 + 2.4 * reach),
  );
  return { ...spot, lift: reach < 0.45 && at % 3 === 0 ? 0.22 : 0 };
}

const leaving = (at: number): number =>
  spillFrom + (spillTo - spillFrom - flight) * (at / hatchlingCount);
export const hatching = (at: number): number =>
  hatchFrom + 0.09 * fraction(at * 0.618034);
const departing = (at: number): number =>
  mergeFrom + 0.05 * fraction(at * 0.4142);

// An egg: tumbling out of the rocket in an arc, then lying where it landed; it wobbles harder and harder, cracking, until it hatches.
export interface FinaleEgg extends Place {
  readonly crack: number;
  readonly tilt: number;
}

export function eggAt(at: number, share: number): FinaleEgg | null {
  const leave = leaving(at);
  const hatch = hatching(at);
  if (share < leave || share >= hatch) return null;
  const land = landing(at);
  const way = between(share, leave, leave + flight);
  const crack = between(share, hatch - wobble, hatch);
  return {
    crack,
    lift: mix(1.7, land.lift, way) + Math.sin(way * Math.PI) * 1.1,
    tilt:
      (1 - way) * ((at % 5) + 3) +
      Math.sin(seconds(share) * 30 + at) * 0.4 * crack,
    x: mix(rocket.x, land.x, way),
    y: mix(rocket.y, land.y, way),
  };
}

// The two halves of an egg's shell, flung apart (`open` from 0 to 1) for a moment as its hatchling pops out.
export function shellAt(
  at: number,
  share: number,
): (Place & { readonly open: number }) | null {
  const hatch = hatching(at);
  const open = between(share, hatch, hatch + 0.025);
  return share < hatch || open >= 1 ? null : { ...landing(at), open };
}

// A hatchling: it pops out of its egg, runs round and round near where it hatched, then spirals in to the giant dragon's spot,
// shrinking away as it gets there. `facing` is the way it runs (0 south, towards the camera; a quarter turn east), `stride` turns its
// legs and wings.
export interface Hatchling extends Place {
  readonly facing: number;
  readonly size: number;
  readonly stride: number;
}

function running(
  at: number,
  share: number,
): Place & { readonly facing: number } {
  const land = landing(at);
  const born = hatching(at);
  const way = at % 2 === 0 ? 1 : -1;
  const angle =
    at * 2.4 + (share - born) * way * (40 + 30 * fraction(at * 0.37));
  const reach =
    (0.5 + 0.9 * fraction(at * 0.73)) *
    smooth(between(share, born, born + 0.03));
  return {
    ...keepIn(
      land.x + Math.cos(angle) * reach,
      land.y + Math.sin(angle) * reach * 0.7,
    ),
    facing: Math.atan2(-Math.sin(angle) * way, Math.cos(angle) * 0.7 * way),
  };
}

export function hatchlingAt(at: number, share: number): Hatchling | null {
  const born = hatching(at);
  const leave = departing(at);
  const trip = between(share, leave, leave + mergeTrip);
  if (share < born || trip >= 1) return null;
  const time = seconds(share);
  const hop = Math.abs(Math.sin(time * 14 + at)) * 0.12;
  const stride = time * 15 + at;
  if (share < leave)
    return {
      ...running(at, share),
      lift: hop,
      size: 0.5 + 0.5 * smooth(between(share, born, born + 0.015)),
      stride,
    };
  const from = running(at, leave);
  const swirl = smooth(trip) * Math.PI * 1.5;
  const closer = 1 - smooth(trip);
  const east = from.x - giantSpot.x;
  const south = from.y - giantSpot.y;
  const x =
    giantSpot.x + (east * Math.cos(swirl) - south * Math.sin(swirl)) * closer;
  const y =
    giantSpot.y + (east * Math.sin(swirl) + south * Math.cos(swirl)) * closer;
  return {
    facing: Math.atan2(giantSpot.x - x, giantSpot.y - y) + 0.9,
    lift: hop + trip * 0.8,
    size: 1 - between(trip, 0.7, 1),
    stride,
    x,
    y,
  };
}

// The glow the hatchlings swirl into, from 0 to 1, as the giant dragon forms in it.
export const mergeGlow = (share: number): number =>
  between(share, 0.5, 0.56) * (1 - between(share, 0.6, 0.66));
