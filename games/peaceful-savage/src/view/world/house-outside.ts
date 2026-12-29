import { Group, Mesh, SphereGeometry, Vector3 } from "three";

import { taperedTube } from "../body/tube.ts";
import { painted } from "../palette.ts";
import type { Rooms } from "./rooms.ts";
import { block } from "./shapes.ts";
import {
  inside,
  landing,
  stairLine,
  stairWide,
  treadRise,
  treads,
} from "./stair.ts";

// What stands about the house besides its shell and its porch: the raised stair curving round to the kitchen's side door, with its rail,
// and the round step before the office's tall window.
export function buildOutside(rooms: Rooms): Group {
  const group = new Group();
  const tone = rooms.tones.meadow;
  const stone = painted(tone, { color: "#b89a7c", stuff: "stone" });
  for (const [reach, high] of [
    [1.9, 0.05],
    [1.45, 0.1],
  ] as const) {
    const step = new Mesh(new SphereGeometry(1, 36, 10), stone);
    step.scale.set(reach, high, reach * 0.62);
    step.position.set(9.4, 0, -0.35);
    step.receiveShadow = true;
    group.add(step);
  }
  // Six broad treads curving round the corner of the house, each a pebble of stone higher than the last, a landing at the door and one
  // step down inside.
  for (let tread = 0; tread < treads; tread += 1) {
    const here = stairLine((tread + 0.5) / treads);
    const next = stairLine((tread + 0.6) / treads);
    const high = (tread + 1) * treadRise;
    const slab = block(
      stone,
      [stairWide, high, 1.15],
      [here.x, high / 2, here.z],
    );
    slab.rotation.y = Math.atan2(next.x - here.x, next.z - here.z);
    group.add(slab);
  }
  for (const pad of [landing, inside])
    group.add(
      block(
        stone,
        [pad.x1 - pad.x0 + 0.3, pad.high, pad.z1 - pad.z0],
        [(pad.x0 + pad.x1) / 2, pad.high / 2, (pad.z0 + pad.z1) / 2],
      ),
    );
  // A rail of bronze sweeping up the outside of the stair, on slender posts.
  const bronze = painted(tone, { color: "#b57a4c", stuff: "bronze" });
  const rail = Array.from({ length: 13 }, (_, step) => {
    const t = step / 12;
    const [here, next] = [stairLine(t), stairLine(t + 0.02)];
    const along = Math.hypot(next.x - here.x, next.z - here.z) || 1;
    return new Vector3(
      here.x - ((next.z - here.z) / along) * (stairWide / 2),
      0.88 + t * landing.high,
      here.z + ((next.x - here.x) / along) * (stairWide / 2),
    );
  });
  group.add(
    new Mesh(
      taperedTube(rail, { across: 0.62, radius: () => 0.05, sides: 10 }),
      bronze,
    ),
  );
  for (const at of rail)
    group.add(
      new Mesh(
        taperedTube([at.clone().setY(-0.05), at], {
          radius: () => 0.015,
          sides: 6,
        }),
        bronze,
      ),
    );
  return group;
}
