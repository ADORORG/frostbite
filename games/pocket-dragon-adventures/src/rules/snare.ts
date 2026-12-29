import { snareDelay, snareFall, snareShut } from "./constants.ts";
import { at, type Point } from "./geometry.ts";
import { pits, portcullis } from "./level.ts";
import type { PlayState } from "./types.ts";

// The sanctum's snare. The cyan egg holds its gate up: lift it, and the portcullis starts to come down, a jerk at a time, while the floor
// breaks up on the way out. The dragon has to hop the crack, run under the gate before it slams, and fly the drop beyond. All of it goes by
// the world's clock, so dragon vision slows it. Shut in, or shut out, a blast or a nova near the gate (or another dragon's fire) smashes
// it for good, so nobody is ever stuck.
export const gateSpot: Point = at(
  Math.trunc((portcullis.x0 + portcullis.x1) / 2),
  Math.trunc((portcullis.z0 + portcullis.z1) / 2),
);
const slack = 2_600;

export const sprung = (state: PlayState): boolean =>
  state.snareAt >= 0 && state.world >= state.snareAt;

// How far up the gate is, out of a thousand, from the snare's clock: held, then down in three jerks and a slam.
export function gateHeight(state: PlayState): number {
  if (state.gateBlown || !sprung(state)) return 1_000;
  const since = state.world - state.snareAt;
  if (since >= snareFall) return 0;
  const third = Math.trunc(snareFall / 3);
  const step = Math.trunc(since / third);
  const inside = since - step * third;
  // Each jerk is over in a third of its time, then the chain holds.
  const drop = Math.min(1_000, Math.trunc((inside * 3_000) / third));
  return 1_000 - step * 300 - Math.trunc((drop * 300) / 1_000);
}

export const gateShut = (state: PlayState): boolean =>
  gateHeight(state) <= snareShut;

// What of the floor has gone in the sanctum and beyond its gate.
export const crumbled = (state: PlayState): boolean => sprung(state);

// Lifting the cyan egg springs it.
export const spring = (state: PlayState): PlayState =>
  state.snareAt >= 0 ? state : { ...state, snareAt: state.world + snareDelay };

// Smashes the gate if it is down and a burst at `from` reaches it.
export function smashGate(
  state: PlayState,
  from: Point,
  reach: number,
): PlayState {
  if (!gateShut(state)) return state;
  const dx = from.x - gateSpot.x;
  const dz = Math.max(
    0,
    Math.abs(from.z - gateSpot.z) - (portcullis.z1 - portcullis.z0) / 2,
  );
  return dx * dx + dz * dz > (reach + slack) * (reach + slack)
    ? state
    : { ...state, gateBlown: true };
}

// Whether the dragon is still on its way out of the snare: from its springing until it is clear of the drop.
export const snared = (state: PlayState): boolean =>
  state.phase === "explore" &&
  sprung(state) &&
  !state.unsnared &&
  state.x > (pits[3]?.x0 ?? 0) - 300;

// Once clear of it, it is over for good.
export const clearOf = (state: PlayState): PlayState =>
  !state.unsnared && sprung(state) && state.x <= (pits[3]?.x0 ?? 0) - 300
    ? { ...state, unsnared: true }
    : state;
