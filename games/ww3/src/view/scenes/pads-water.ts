import { CapsuleGeometry, CylinderGeometry, Group } from "three";

import { clay, glow, ownClay } from "../clay.ts";
import {
  block,
  dome,
  door,
  part,
  pill,
  post,
  sign,
  type Pad,
} from "./pads-kit.ts";

// The start pads by the water: a houseboat in Mint Harbor at the end of its dock, rocking a little, and a beach hut on the sand of the
// Interchain Isles under two leaning palms, with a surfboard stood against it.

export function harborHouseboat(): Pad {
  const group = new Group();
  const boat = new Group();
  const hull = part(
    new CapsuleGeometry(1.5, 5, 6, 16),
    clay("#6a4a30", { prints: 0.1 }),
    0,
    0.7,
    0,
  );
  hull.rotation.z = Math.PI / 2;
  hull.scale.set(1, 1, 0.75);
  boat.add(
    hull,
    block(4, 2.1, 2.4, "#e8e0cc", 0, 2.3, 0),
    dome(1.6, 0.4, clay("#2a6a8a"), 0, 3.3, 0),
  );
  boat.position.set(0, 0, -5);
  boat.rotation.y = Math.PI / 2;
  group.add(
    part(
      new CylinderGeometry(6, 6, 0.08, 36),
      ownClay("#1f5a8a", { prints: 0.02 }),
      0,
      0.03,
      -5,
    ),
    block(1.6, 0.18, 3.6, "#7a5a3a", 0, 0.2, -1.2),
    boat,
    door("#7ff0e0", 1.3, 0.4),
    sign("HARBOR HOUSEBOAT", "#7ff0e0", 3.2, 0.3),
  );
  for (const x of [-0.9, 0.9]) group.add(post(0.1, 1.2, "#5a4030", x, 0.3));
  return {
    group,
    update(time) {
      boat.rotation.z = Math.sin(time * 1.1) * 0.04;
      boat.position.y = Math.sin(time * 1.4) * 0.08;
    },
  };
}

export function isleHut(): Pad {
  const group = new Group();
  group.add(
    part(
      new CylinderGeometry(6, 6.4, 0.1, 36),
      clay("#e0c88a", { prints: 0.1 }),
      0,
      0.04,
      -3,
    ),
    post(2, 2.6, "#d9b27a", 0, -3.6),
    part(
      new CylinderGeometry(0.1, 3, 2, 20),
      clay("#a07a3a", { prints: 0.2 }),
      0,
      3.5,
      -3.6,
    ),
    door("#7ff0e0", 1.2, -1.58),
    sign("ISLE HUT", "#7ff0e0", 5.2, -1.4),
  );
  const board = pill(0.35, 2, "#ff7ab0", 2.2, 1.3, -1.6);
  board.rotation.z = 0.25;
  board.scale.z = 0.3;
  group.add(board);
  const fronds: ReturnType<typeof part>[] = [];
  for (const [x, z, lean] of [
    [-4, -2, -0.3],
    [4.4, -4.6, 0.25],
  ] as const) {
    const trunk = pill(0.22, 5, "#7a5a3a", x, 2.8, z);
    trunk.rotation.z = lean;
    group.add(trunk);
    for (let leaf = 0; leaf < 6; leaf += 1) {
      const turn = (leaf / 6) * Math.PI * 2;
      const frond = part(
        new CapsuleGeometry(0.18, 2, 4, 8),
        glow("#3f9a4a", 0.3),
        x - Math.sin(lean) * 2.7 + Math.cos(turn) * 1,
        5.4,
        z + Math.sin(turn) * 1,
      );
      frond.rotation.set(Math.sin(turn) * 1.1, 0, -Math.cos(turn) * 1.1);
      fronds.push(frond);
      group.add(frond);
    }
  }
  return {
    group,
    update(time) {
      fronds.forEach((frond, at) => {
        frond.position.y = 5.4 + Math.sin(time * 1.3 + at) * 0.06;
      });
    },
  };
}
