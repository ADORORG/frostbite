import { full } from "./constants.ts";
import { at, type Point, within } from "./geometry.ts";
import {
  allVines,
  braziers,
  crossingBraziers,
  cryptBraziers,
  portcullis,
  vines,
} from "./level.ts";
import { countOf, has } from "./state.ts";
import type { PlayState } from "./types.ts";

// The thirteen relics of the Depths, hidden about them, each picked up by walking over it. Four are the pieces of the Dragon Flute
// (mouthpiece, body, finger-stops, bell): whole, it calls another Pocket Dragon down to help, which sets everything near ablaze, smashes
// falling rocks, breaks cracked walls and shields the dragon for a few seconds, and must rest after. Three decode: the Glyph Lens shows
// the relics on the map, the Star Chart the cracked walls, the Echo Shell the potions and scrolls (the page draws these). Three unlock: the
// Ember Key lights the Crossing's four braziers when the dragon comes near one, the Root Key burns every vine curtain when it comes near
// one, the Tide Key lights the crypt's three flames (and so lifts the portcullis) when it comes near it. Three assist: the Feather Charm
// gives one more hop in the air and longer flight, the Scale Charm halves every hurt, and the Heart Charm heals the dragon slowly once it
// has gone a few seconds unhurt.
export type Relic =
  | "mouthpiece"
  | "body"
  | "stops"
  | "bell"
  | "lens"
  | "chart"
  | "shell"
  | "feather"
  | "ember"
  | "root"
  | "tide"
  | "scale"
  | "heart";

export const relicNames: readonly Relic[] = [
  "mouthpiece",
  "body",
  "stops",
  "bell",
  "lens",
  "chart",
  "shell",
  "feather",
  "ember",
  "root",
  "tide",
  "scale",
  "heart",
];

// Where each lies, in the order above: the flute's pieces in the Beam Hall, the gallery, the crypt and the sanctum (so it is whole only
// for the escape); the decoders in the violet egg's chamber, the Beam Hall's hidden nook and the crypt's south alcove; the Feather Charm
// in the hall's neck, the Ember Key in the crypt hall, the Root Key in the Crossing, the Tide Key in the crypt's hidden nook, the Scale
// Charm in the shrine's hidden nook and the Heart Charm in the gallery. Three lie behind cracked walls.
export const relicSpots: readonly Point[] = [
  at(2_400, -1_500),
  at(-30_500, -18_500),
  at(14_500, -27_500),
  at(32_000, -17_500),
  at(-34_000, -16_200),
  at(-6_400, 3_000),
  at(23_000, -9_400),
  at(-1_000, -12_000),
  at(6_500, -21_400),
  at(-5_300, -25_300),
  at(16_900, -11_800),
  at(6_800, -37_000),
  at(-16_000, -18_600),
];
export const allRelics = 0b1_1111_1111_1111;
export const flutePieces = 0b1111;
export const relicReach = 600;

// The flute's call: how long the helper stays and shields, how far its fire reaches, and how long the flute must rest after.
export const helperTicks = 150;
export const helperReach = 8_000;
export const callRest = 1_200;
// The keys work this close to what they open; the Heart Charm heals this much a tick once the dragon has gone this long unhurt.
export const keyReach = 3_000;
export const heartEvery = 2;
export const heartAfter = 90;

export const holds = (state: PlayState, relic: Relic): boolean =>
  has(state.relics, relicNames.indexOf(relic));
export const fluteWhole = (state: PlayState): boolean =>
  (state.relics & flutePieces) === flutePieces;
export const relicsHeld = (state: PlayState): number => countOf(state.relics);

// Picks up every relic the dragon stands by.
export function gatherRelics(state: PlayState): PlayState {
  if (state.phase === "hatching") return state;
  let relics = state.relics;
  relicSpots.forEach((spot, index) => {
    if (within(state, spot, relicReach)) relics |= 1 << index;
  });
  return relics === state.relics ? state : { ...state, relics };
}

const middleOf = (box: { x0: number; z0: number; x1: number; z1: number }) =>
  at(Math.trunc((box.x0 + box.x1) / 2), Math.trunc((box.z0 + box.z1) / 2));

// The keys open what they open as the dragon comes near it; the Heart Charm heals; the helper's stay runs down.
export function relicsTick(state: PlayState): PlayState {
  let next = state;
  if (
    holds(next, "ember") &&
    braziers.some(
      (spot, index) =>
        (crossingBraziers & (1 << index)) !== 0 && within(next, spot, keyReach),
    )
  )
    next = { ...next, lit: next.lit | crossingBraziers };
  if (
    holds(next, "root") &&
    next.burnt !== allVines &&
    vines.some((vine) => within(next, middleOf(vine), keyReach))
  )
    next = { ...next, burnt: allVines };
  if (holds(next, "tide") && within(next, middleOf(portcullis), keyReach + 500))
    next = { ...next, lit: next.lit | cryptBraziers };
  const unhurt = next.lastHurt < 0 || next.tick - next.lastHurt >= heartAfter;
  if (
    holds(next, "heart") &&
    unhurt &&
    next.health > 0 &&
    next.health < full &&
    next.phase !== "hatching" &&
    next.tick % heartEvery === 0
  )
    next = { ...next, health: Math.min(full, next.health + 1) };
  return {
    ...next,
    callRest: Math.max(0, next.callRest - 1),
    helper: Math.max(0, next.helper - 1),
  };
}
