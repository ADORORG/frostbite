import {
  lairLaserHurt,
  laserBurn,
  laserGlow,
  laserRests,
  laserTrack,
  laserWide,
  waveFar,
  waveHurt,
  waveRests,
  waveStep,
  waveWarn,
  waveWide,
} from "./constants.ts";
import { distanceSquared, type Point } from "./geometry.ts";
import { hit, rollSafe } from "./harm.ts";
import { defuAt } from "./places.ts";
import { countOf } from "./state.ts";
import type { Lair, PlayState } from "./types.ts";

// Defu, on her balcony by the rocket. Her eyes draw a line on the floor that follows the dragon, stops, and burns (roll through it, or be
// somewhere else); and she stamps, and a ring runs out over the floor (hop it). Each power core broken makes her quicker.
export type BeamPhase = "aiming" | "set" | "burning";
// What her eyes are doing now: the line following the dragon, stopped where it will burn, or burning; null between times.
export function beamPhase(lair: Lair, world: number): BeamPhase | null {
  const since = world - lair.laserAt;
  if (lair.aim === null || since < 0 || since >= laserGlow + laserBurn)
    return null;
  return since < laserTrack ? "aiming" : since < laserGlow ? "set" : "burning";
}

// Whether a point is on the line of her eyes' beam, which runs from her through `aim` and on to the wall. Worked in whole centimetres, so
// the squares stay exact.
export function onBeam(aim: Point, point: Point): boolean {
  const dx = Math.trunc((aim.x - defuAt.x) / 10);
  const dz = Math.trunc((aim.z - defuAt.z) / 10);
  const px = Math.trunc((point.x - defuAt.x) / 10);
  const pz = Math.trunc((point.z - defuAt.z) / 10);
  if (dx * px + dz * pz <= 0) return false;
  const cross = dx * pz - dz * px;
  const wide = laserWide / 10;
  return cross * cross <= wide * wide * (dx * dx + dz * dz);
}

export function eyes(state: PlayState, lair: Lair): PlayState {
  const since = state.world - lair.laserAt;
  if (since < 0) return state;
  if (since >= laserGlow + laserBurn)
    return {
      ...state,
      lair: {
        ...lair,
        aim: null,
        laserAt: state.world + (laserRests[countOf(lair.cores)] ?? 60),
      },
    };
  if (since < laserTrack)
    return { ...state, lair: { ...lair, aim: { x: state.x, z: state.z } } };
  if (since < laserGlow || lair.aim === null || !onBeam(lair.aim, state))
    return state;
  return rollSafe(state) ? state : hit(state, lairLaserHurt);
}

// How far out the ring of her stamp has run, or null while there is none (0 while she lifts her foot).
export function waveReach(lair: Lair, world: number): number | null {
  const since = world - lair.waveAt;
  if (since < 0) return null;
  if (since < waveWarn) return 0;
  const reach = (since - waveWarn) * waveStep;
  return reach > waveFar ? null : reach;
}

export function stamp(state: PlayState, lair: Lair): PlayState {
  const reach = waveReach(lair, state.world);
  if (state.world >= lair.waveAt && reach === null)
    return {
      ...state,
      lair: {
        ...lair,
        waveAt: state.world + (waveRests[countOf(lair.cores)] ?? 120),
      },
    };
  if (reach === null || reach === 0 || state.airborne > 0) return state;
  const far = distanceSquared(state, defuAt);
  const near = Math.max(0, reach - waveWide);
  if (far < near * near || far > (reach + waveWide) * (reach + waveWide))
    return state;
  return rollSafe(state) ? state : hit(state, waveHurt);
}
