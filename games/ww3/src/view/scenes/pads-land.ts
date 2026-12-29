import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
} from "three";

import { clay, glow, ownClay } from "../clay.ts";
import {
  block,
  dome,
  door,
  light,
  part,
  pill,
  post,
  sign,
  still,
  type Pad,
} from "./pads-kit.ts";

// The start pads out in the open: the farm by Satoshi Falls (a red barn, a silo, hay, rows of crops and the falls pouring down the
// cliff behind), the Rug Badlands ranch (an adobe dome among cacti and red rocks), the Meme Swamp shack on stilts over its green pool,
// the bench in the Parkland under its lamp with the Social's pavilion behind, and the cabin in the Cryptid Wilds with a tent and a fire.

export function fallsFarm(): Pad {
  const group = new Group();
  group.add(
    block(7, 4.4, 5, "#8a2a2a", 0, 2.2, -3.2),
    dome(3.6, 0.7, clay("#5a1f1f", { prints: 0.1 }), 0, 4.3, -3.2),
    door("#ffd27a", 1.8, -0.68),
    post(1.2, 7, "#b8b0a0", 4.8, -4.2),
    dome(1.2, 1, clay("#8a8478"), 4.8, 7, -4.2),
    sign("FALLS FARM", "#f2c74a", 5.4, -0.6),
  );
  for (const [x, z] of [
    [-3.2, -0.2],
    [-4.2, 0.4],
    [3.4, 0.6],
  ] as const) {
    const bale = pill(0.55, 0.7, "#d9b24a", x, 0.55, z);
    bale.rotation.z = Math.PI / 2;
    group.add(bale);
  }
  // Rows of crops behind the barn.
  const crops = new InstancedMesh(
    new ConeGeometry(0.3, 0.9, 6),
    clay("#6a9a3a", { prints: 0.1 }),
    60,
  );
  const place = new Matrix4();
  for (let at = 0; at < 60; at += 1) {
    place.makeTranslation(
      -9 + (at % 12) * 1.6,
      0.45,
      -8 - Math.floor(at / 12) * 1.6,
    );
    crops.setMatrixAt(at, place);
  }
  group.add(crops);
  // The falls: a cliff with water pouring down it into a pool.
  const cliff = block(9, 11, 3, "#4a5a4a", -9, 5.5, -11);
  const water = part(
    new PlaneGeometry(2.6, 10.5),
    glow("#9fd8ff", 0.9),
    -9,
    5.4,
    -9.4,
  );
  const pool = part(
    new CylinderGeometry(3, 3, 0.1, 28),
    glow("#3f8ac8", 0.6),
    -9,
    0.05,
    -7.6,
  );
  group.add(cliff, water, pool);
  return {
    group,
    update(time) {
      water.scale.x = 1 + Math.sin(time * 9) * 0.04;
      pool.scale.setScalar(1 + Math.sin(time * 4) * 0.02);
    },
  };
}

export function badlandsRanch(): Pad {
  const group = new Group();
  group.add(
    dome(3.4, 0.85, clay("#c86a3a", { prints: 0.14 }), 0, 0, -3.4),
    door("#ffb070", 1.6, -0.15),
    sign("BADLANDS RANCH", "#ff9a3a", 4.2, -0.4),
  );
  for (const [x, z, tall] of [
    [4, -1, 2.4],
    [-4.4, -2, 3],
    [5.6, -5, 1.8],
  ] as const) {
    group.add(pill(0.35, tall, "#3a7a3a", x, tall / 2 + 0.3, z));
    const arm = pill(0.22, 0.8, "#3a7a3a", x + 0.5, tall * 0.6, z);
    arm.rotation.z = -0.6;
    group.add(arm);
  }
  for (const [x, z, size] of [
    [-6, -5, 1.6],
    [6.5, -2.5, 1.1],
    [-2.5, -8, 2.2],
  ] as const)
    group.add(dome(size, 0.7, clay("#9a3a2a", { prints: 0.2 }), x, 0, z));
  return still(group);
}

export function swampShack(): Pad {
  const group = new Group();
  group.add(
    part(
      new CylinderGeometry(5, 5, 0.08, 32),
      ownClay("#3a5a2a", { prints: 0.05 }),
      0,
      0.04,
      -3.6,
    ),
    block(4.4, 3, 3.6, "#5a4a2a", 0, 3.6, -4),
    dome(2.8, 0.45, clay("#3a2a1a"), 0, 5.1, -4),
    door("#9fe870", 1.3, -2.15, 2.1),
    block(1.2, 0.15, 3.2, "#6a5030", 0, 1.1, -0.8),
    sign("SWAMP SHACK", "#9fe870", 6.4, -2),
  );
  for (const [x, z] of [
    [-1.9, -2.4],
    [1.9, -2.4],
    [-1.9, -5.6],
    [1.9, -5.6],
  ] as const)
    group.add(post(0.15, 2.2, "#4a3a2a", x, z));
  const lilies: ReturnType<typeof part>[] = [];
  for (let at = 0; at < 7; at += 1) {
    const lily = part(
      new CylinderGeometry(0.35, 0.35, 0.04, 10),
      clay("#5a9a3a"),
      Math.cos(at * 2.1) * 3.6,
      0.1,
      -3.6 + Math.sin(at * 2.1) * 3,
    );
    lilies.push(lily);
    group.add(lily);
  }
  for (let at = 0; at < 6; at += 1)
    group.add(
      pill(0.06, 1.4, "#7a6a3a", 4 + (at % 3) * 0.3, 0.8, -1 - at * 0.6),
    );
  return {
    group,
    update(time) {
      lilies.forEach((lily, at) => {
        lily.position.y = 0.1 + Math.sin(time * 1.5 + at) * 0.03;
      });
    },
  };
}

export function socialBench(): Pad {
  const group = new Group();
  for (let at = 0; at < 6; at += 1) {
    const turn = (at / 6) * Math.PI * 2;
    group.add(
      post(
        0.14,
        3.2,
        "#e8e0cc",
        Math.cos(turn) * 2.6,
        -3.4 + Math.sin(turn) * 2.6,
      ),
    );
  }
  group.add(
    dome(3.2, 0.5, clay("#9fe870", { prints: 0.06 }), 0, 3.2, -3.4),
    door("#9fe870", 1.6, -0.8),
    sign("SOCIAL BENCH", "#9fe870", 5, -1),
  );
  // The bench, out front under its lamp.
  const seat = pill(0.18, 2.2, "#6a4a30", -2.4, 0.5, 1.2);
  seat.rotation.z = Math.PI / 2;
  const back = pill(0.15, 2.2, "#6a4a30", -2.4, 0.95, 0.9);
  back.rotation.z = Math.PI / 2;
  group.add(
    seat,
    back,
    post(0.06, 0.5, "#3a3440", -3.4, 1.2, 0.25),
    post(0.06, 0.5, "#3a3440", -1.4, 1.2, 0.25),
    post(0.06, 3.6, "#3a3440", -4.2, 1.4),
    light(0.3, "#ffd27a", -4.2, 3.7, 1.4, 2.4),
  );
  return still(group);
}

export function wildsCabin(): Pad {
  const group = new Group();
  for (let row = 0; row < 5; row += 1) {
    const log = pill(0.32, 5, "#6a4a2a", 0, 0.35 + row * 0.6, -1.4);
    log.rotation.z = Math.PI / 2;
    group.add(log);
  }
  const roof = part(
    new ConeGeometry(4.2, 2.4, 4),
    clay("#3a2a1a", { prints: 0.1 }),
    0,
    4.2,
    -3.4,
  );
  roof.rotation.y = Math.PI / 4;
  group.add(
    block(5.4, 3, 4, "#5a3a20", 0, 1.5, -3.6),
    roof,
    door("#ffb070", 1.4, -1.05),
    part(new ConeGeometry(1.5, 2.2, 8), clay("#d96a2a"), 4, 1.1, -0.6),
    sign("WILDS CABIN", "#ffb070", 6, -1.5),
  );
  for (const [x, z] of [
    [-6, -6],
    [-4, -9],
    [6, -7],
    [3, -10],
    [-8, -2],
  ] as const) {
    group.add(post(0.2, 1.4, "#4a3020", x, z));
    for (let tier = 0; tier < 3; tier += 1)
      group.add(
        part(
          new ConeGeometry(1.8 - tier * 0.45, 2, 10),
          clay("#2a5a30", { prints: 0.1 }),
          x,
          2.2 + tier * 1.1,
          z,
        ),
      );
  }
  const fire = light(0.35, "#ff9a3a", -2.6, 0.45, 1.2, 3);
  group.add(fire);
  return {
    group,
    update(time) {
      fire.scale.setScalar(0.8 + Math.abs(Math.sin(time * 11)) * 0.4);
    },
  };
}
