import { type PerspectiveCamera, Vector3 } from "three";

import { venue } from "../rules/match/props.ts";
import type { Seen } from "../world/folk-types.ts";
import { deck, ringCentres } from "./arena/layout.ts";
import { tallOf } from "./chase.ts";
import type { Lights } from "./lights.ts";
import type { Scene3 } from "./scene3.ts";
import { roofTop } from "./scenes/penthouse.ts";
import { floorAt } from "../world/land.ts";
import { outside } from "./daylight.ts";
import { darkAt } from "./credits-path.ts";
import { eyeOf } from "./scenes/herd.ts";
import type { Town } from "./scenes/town.ts";

// The island in a scene: shown when the scene is out on it, moved so a private match on the roof or a spar at the outdoor rings has its
// floor under the ring the rules fight in, and the light of the hour let in, its shadows round whatever the camera is looking at.

const middle = new Vector3();
const eye = new Vector3();
const way = new Vector3();

// What the townsfolk can see of the player: where they are and how fast they are going, if they are out walking the island.
const was = { x: 0, z: 0 };
function seenIn(now: Scene3, dt: number): Seen {
  const walker = now.kind === "town" ? now.walker : undefined;
  if (now.kind !== "town" || walker === undefined) return nobody;
  const speed =
    dt > 0 ? Math.hypot(walker.x - was.x, walker.z - was.z) / dt : 0;
  was.x = walker.x;
  was.z = walker.z;
  return {
    board: walker.board === true,
    dancing: walker.dance !== undefined,
    fame: now.fame ?? 0,
    here: true,
    speed: Math.min(speed, 12),
    tall: tallOf(now.fighter),
    x: walker.x,
    yaw: Math.PI / 2 - walker.look,
    z: walker.z,
  };
}
const nobody: Seen = {
  board: false,
  dancing: false,
  fame: 0,
  here: false,
  speed: 0,
  tall: 1.75,
  x: 0,
  yaw: 0,
  z: 0,
};

export function placeTown(
  town: Pick<
    Town,
    "day" | "folk" | "group" | "lamps" | "look" | "near" | "tread" | "update"
  >,
  lights: Lights,
  now: Scene3,
  kind: string,
  outdoors: boolean,
  [sparX, sparZ]: readonly [number, number],
  camera: PerspectiveCamera,
  dt: number,
  time: number,
): void {
  const roof = now.kind === "match" && now.match.venue === venue.roof;
  const { group } = town;
  group.visible =
    kind === "town" ||
    kind === "climb" ||
    kind === "bowl" ||
    kind === "lift" ||
    outdoors ||
    roof;
  const [ringX, ringZ] = ringCentres[0] ?? [0, 0];
  if (roof) group.position.set(ringX, -roofTop, ringZ);
  else if (outdoors) group.position.set(-sparX, -deck, -sparZ);
  else group.position.set(0, 0, 0);
  if (!group.visible) {
    const dark = now.kind === "opening" ? darkAt(time - now.started) : 0;
    for (const lamp of town.lamps) lamp.intensity = 0;
    if (kind === "gate" || kind === "opening") lights.cave(1 - 0.8 * dark);
    else lights.stage();
    return;
  }
  if (roof || outdoors) town.update(time);
  camera.getWorldDirection(way);
  middle.copy(way).multiplyScalar(7).add(camera.position);
  if (roof || outdoors) middle.set(0, 0, 0);
  town.near(middle.x - group.position.x, middle.z - group.position.z);
  lights.outdoors(town.day(), middle);
  const seeing = eyeOf(camera, group.position, { at: eye, spread: 1, way });
  town.look(seeing);
  const seen = seenIn(now, dt);
  // (As the camera sees the player's chest, turned about as the shaders have it.)
  const { value: chest } = outside.uPlayer;
  if (seen.here) {
    camera.updateMatrixWorld();
    chest
      .set(seen.x, floorAt(seen.x, seen.z) + seen.tall * 0.6, seen.z)
      .applyMatrix4(camera.matrixWorldInverse)
      .negate();
  } else chest.set(0, 0, 0);
  town.tread.update(dt, time, seen);
  town.folk.update(dt, time, seen, town.day().night, eye, way);
}
