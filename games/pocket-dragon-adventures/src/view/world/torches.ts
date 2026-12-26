import { BoxGeometry, CylinderGeometry, Group, Vector3 } from "three";

import type { RoomId } from "../../rules/level.ts";
import { roomIds } from "../../rules/level.ts";
import { stretchesOf } from "./halls.ts";
import { type Kit, solid, turned } from "./kit.ts";

// Torches in iron sconces along the walls of every hall and corridor, one every few metres at about head height for a person (well above
// the dragon), each with a flame. The Fire Run has none: its jets and molten floor light it once it wakes.
export interface Torches {
  readonly group: Group;
  // Where each flame burns, in metres.
  readonly flames: readonly Vector3[];
}

const unlit: ReadonlySet<RoomId> = new Set([
  "fireRun",
  "outside",
  "cryptNorth",
  "cryptSouth",
]);
const spacing = 6;

function sconce(kit: Kit): readonly [Group, Vector3] {
  const group = new Group();
  const bracket = new BoxGeometry(0.08, 0.08, 0.34).translate(0, 0, 0.17);
  const plate = new BoxGeometry(0.22, 0.3, 0.04).translate(0, 0, 0.02);
  const ring = new CylinderGeometry(0.08, 0.08, 0.04, 10).translate(0, 0, 0.32);
  group.add(solid([bracket, plate, ring], kit.iron, false));
  const handle = new CylinderGeometry(0.035, 0.025, 0.5, 8)
    .rotateX(-0.35)
    .translate(0, 0.1, 0.34);
  const cup = turned(
    [
      [0.001, 0.32],
      [0.07, 0.32],
      [0.1, 0.42],
      [0.001, 0.42],
    ],
    10,
  ).translate(0, 0, 0.42);
  group.add(solid([handle], kit.wood, false), solid([cup], kit.iron, false));
  return [group, new Vector3(0, 0.6, 0.43)];
}

export function buildTorches(kit: Kit): Torches {
  const group = new Group();
  group.name = "torches";
  const flames: Vector3[] = [];
  for (const id of roomIds) {
    if (unlit.has(id)) continue;
    for (const stretch of stretchesOf(id)) {
      if (stretch.opening !== null) continue;
      const ax = stretch.a[0] / 1000;
      const az = stretch.a[1] / 1000;
      const bx = stretch.b[0] / 1000;
      const bz = stretch.b[1] / 1000;
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 2.5) continue;
      const count = Math.max(1, Math.floor((length - 1) / spacing));
      for (let i = 0; i < count; i += 1) {
        const t = (i + 0.5) / count;
        const [made, flame] = sconce(kit);
        made.position.set(ax + (bx - ax) * t, 2.3, az + (bz - az) * t);
        made.rotation.y = Math.atan2(-stretch.out[0], -stretch.out[1]);
        group.add(made);
        made.updateMatrixWorld(true);
        flames.push(flame.clone().applyMatrix4(made.matrixWorld));
      }
    }
  }
  return { flames, group };
}
