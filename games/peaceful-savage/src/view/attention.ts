import { Vector3 } from "three";

import { mirrors } from "../rules/collect.ts";
import { creationOf } from "../rules/create.ts";
import { greyAt, greyHomes } from "../rules/greys.ts";
import { familySpots, places } from "../rules/layout.ts";
import { isHero, stepOf } from "../rules/moment.ts";
import type { PlayState } from "../rules/types.ts";
import { dancing } from "./acting.ts";
import type { Intent } from "./camera.ts";
import { hung } from "./world/hung.ts";
import { groundAt } from "./world/meadow.ts";
import { peeringOf } from "./world/swinging.ts";

const metresAt = (
  point: { readonly x: number; readonly z: number },
  lift: number,
): Vector3 =>
  new Vector3(
    point.x / 1000,
    groundAt(point.x / 1000, point.z / 1000) + lift,
    point.z / 1000,
  );

// Who or what the lead is with in a moment, for the camera and for everyone's eyes.
export function focusOf(state: PlayState): Vector3 | null {
  const moment = state.moment;
  if (moment === null) return null;
  if (isHero(moment.kind)) return metresAt(familySpots[moment.kind], 1.1);
  if (moment.kind === "grey") {
    const grey = state.greys[moment.arg];
    const home = greyHomes[moment.arg];
    return grey === undefined || home === undefined
      ? null
      : metresAt(greyAt(home, grey.spot, grey.phase, state.tick), 0.3);
  }
  if (moment.kind === "mirror") {
    const mirror = mirrors[moment.arg];
    if (mirror === undefined) return null;
    const glass = hung[mirror.id];
    return glass === undefined
      ? metresAt(mirror, 1.2)
      : new Vector3(glass.x, glass.high, glass.z);
  }
  if (moment.kind === "forge") return metresAt(places.lamp, 1.1);
  if (moment.kind === "weave") return metresAt(places.loom, 1);
  if (moment.kind === "drawer") return metresAt(places.drawer, 0.7);
  if (moment.kind === "build") return metresAt(places.bench, 1.1);
  const creation = creationOf(moment.kind);
  if (creation !== undefined)
    return metresAt(creation.at, creation.id === "release" ? 2 : 1.7);
  return null;
}

// The way the looking glass or the thing being made faces, if it has a front: Zora's canvas looks in over the meadow, Daddy's relic out over his desk, and
// Mama's song down the hall.
export function facesOf(state: PlayState): Vector3 | null {
  const kind = state.moment?.kind;
  if (kind === "mirror") {
    const glass = hung[mirrors[state.moment?.arg ?? 0]?.id ?? ""];
    return glass === undefined
      ? null
      : new Vector3(Math.sin(glass.turn), 0, Math.cos(glass.turn));
  }
  if (kind === "masterpiece") return new Vector3(-1, 0, 0);
  return kind === "release" || kind === "song" ? new Vector3(0, 0, 1) : null;
}

// The shot a frame asks for. Hand-keys come in close on the hands; the breath on the chest and face; a celebration pulls back to see the
// dance. On the hill the six keys go close and wide in turn, so the hands and the snake warming are both seen.
export function intentOf(state: PlayState): Intent {
  if (state.lead === null) return "select";
  if (state.cause === "grey") return "lean";
  const step = stepOf(state);
  const moment = state.moment;
  if (state.cause === "lit" || moment?.kind === "finale") {
    if (step?.kind === "huddle") return "group";
    if (step?.kind === "breath") return "breath";
    if (step?.kind === "beat" && moment !== null)
      return step.six === true && moment.step % 2 === 0 ? "finale" : "hands";
    return "finale";
  }
  // Where something is being made, the hands that make it, close, for each key; the thing itself has a look of its own after every step (the
  // film `grow`), and is what to see for the rest.
  if (moment !== null && creationOf(moment.kind) !== undefined)
    return step?.kind === "beat" ? "hands" : "making";
  if (step?.kind === "beat") return "hands";
  if (step?.kind === "breath" || step?.kind === "centre") return "breath";
  if (step?.kind === "lean") return "lean";
  if (step?.kind === "huddle") return "group";
  if (moment !== null && moment.kind !== "practice") return "talk";
  if (dancing(state)) return "dance";
  if (peeringOf(state) !== null) return "peer";
  if (state.tick < state.visionUntil) return "vision";
  return "follow";
}
