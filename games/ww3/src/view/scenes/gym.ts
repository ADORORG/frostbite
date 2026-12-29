import {
  BoxGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { gymSigns } from "../../world/town-map.ts";
import { clay, glow, metal } from "../clay.ts";
import { neonSign } from "./architecture.ts";

// A real gym, where the Road trains and waits between matches (the arena is kept for the big show): a rubber floor with lane lines,
// a concrete back wall with mirrors and the gym's neon sign over them, and the kit of a working gym. A lifting platform and a squat rack
// with a loaded barbell on the left, a bench press and a rack of dumbbells, kettlebells along the wall; mats and a pad holder's corner in
// the middle; heavy bags on chains on the right; lockers, a water cooler, a truss of lights overhead. The three gyms are the same room
// in their own colours under their own sign. On a lift the barbell rides over the player's head.

export const gymSpots = {
  // Where the player stands for each drill (x, z, which way they face), and between drills.
  bag: [5, -0.7, Math.PI],
  idle: [0, 0.6, 0],
  lift: [-5, -1, 0],
  pads: [0, -0.5, 0.4],
} as const;
export const bagAt = [5, -2] as const;
const tints = ["#ff7a3a", "#3fb4e8", "#9fe870"] as const;

export interface Gym {
  readonly group: Group;
  // The gym on show (0 to 2), and the barbell: held at `height` over (x, z), or on the rack (null).
  set(which: number, barbell: readonly [number, number, number] | null): void;
  // The bag swinging from a hit `since` seconds ago.
  update(time: number, since: number): void;
}

function barbell(): Group {
  const bar = new Group();
  const pole = new Mesh(
    new CylinderGeometry(0.03, 0.03, 2.2, 8),
    metal("#c9ced6"),
  );
  pole.rotation.z = Math.PI / 2;
  bar.add(pole);
  for (const side of [-1, 1])
    for (const plate of [0, 1]) {
      const disc = new Mesh(
        new CylinderGeometry(
          0.28 - plate * 0.06,
          0.28 - plate * 0.06,
          0.06,
          20,
        ),
        clay("#1d1a1c"),
      );
      disc.rotation.z = Math.PI / 2;
      disc.position.x = side * (0.82 + plate * 0.08);
      bar.add(disc);
    }
  return bar;
}

function kit(group: Group): void {
  const steel = metal("#8a8f98");
  for (const x of [-6.1, -3.9]) {
    const upright = new Mesh(new BoxGeometry(0.12, 2.4, 0.12), steel);
    upright.position.set(x, 1.2, -3);
    group.add(upright);
  }
  const platform = new Mesh(new BoxGeometry(3, 0.06, 2.4), clay("#6a4a30"));
  platform.position.set(-5, 0.03, -1.2);
  const bench = new Mesh(
    new RoundedBoxGeometry(0.4, 0.12, 1.4, 2, 0.04),
    clay("#2a2830"),
  );
  bench.position.set(-2.2, 0.5, -3.6);
  const legs = new Mesh(new BoxGeometry(0.3, 0.5, 1.2), steel);
  legs.position.set(-2.2, 0.25, -3.6);
  group.add(platform, bench, legs);
  const place = new Object3D();
  const bells = new InstancedMesh(
    new CapsuleGeometry(0.07, 0.24, 4, 8),
    metal("#3a3a40"),
    12,
  );
  for (let n = 0; n < 12; n += 1) {
    place.position.set(
      -8.4 + (n % 6) * 0.34,
      0.55 + Math.floor(n / 6) * 0.32,
      -5.2,
    );
    place.rotation.set(0, 0, Math.PI / 2);
    place.scale.setScalar(0.8 + (n % 6) * 0.08);
    place.updateMatrix();
    bells.setMatrixAt(n, place.matrix);
  }
  const shelf = new Mesh(new BoxGeometry(2.2, 0.06, 0.5), steel);
  shelf.position.set(-7.55, 0.45, -5.2);
  const kettle = new InstancedMesh(
    new SphereGeometry(0.2, 12, 8),
    metal("#2a2a30"),
    6,
  );
  for (let n = 0; n < 6; n += 1) {
    place.position.set(-1 + n * 0.6, 0.2, -5.4);
    place.rotation.set(0, 0, 0);
    place.scale.setScalar(0.8 + n * 0.08);
    place.updateMatrix();
    kettle.setMatrixAt(n, place.matrix);
  }
  group.add(bells, shelf, kettle);
  const mats = new Mesh(
    new PlaneGeometry(4.4, 3.4),
    clay("#2c3a6a", { prints: 0.1 }),
  );
  mats.rotation.x = -Math.PI / 2;
  mats.position.set(0, 0.015, -0.6);
  group.add(mats);
  for (let n = 0; n < 4; n += 1) {
    const locker = new Mesh(
      new BoxGeometry(0.8, 2, 0.6),
      clay(n % 2 === 0 ? "#4a5a6a" : "#3e4c5a"),
    );
    locker.position.set(8.6, 1, -4.6 + n * 0.85);
    locker.rotation.y = -Math.PI / 2;
    group.add(locker);
  }
  const cooler = new Mesh(
    new CylinderGeometry(0.22, 0.22, 0.5, 16),
    glow("#7fd8ff", 0.4),
  );
  cooler.position.set(7.6, 1.4, 2.2);
  const stand = new Mesh(new BoxGeometry(0.45, 1.1, 0.45), clay("#e8e0cc"));
  stand.position.set(7.6, 0.55, 2.2);
  group.add(cooler, stand);
  const truss = new Mesh(new BoxGeometry(17, 0.25, 0.25), steel);
  truss.position.set(0, 6.2, -1);
  group.add(truss);
  for (const x of [-6, -2, 2, 6]) {
    const lamp = new Mesh(
      new CylinderGeometry(0.25, 0.35, 0.3, 12),
      glow("#fff4d8", 1.8),
    );
    lamp.position.set(x, 5.9, -1);
    group.add(lamp);
  }
}

export function createGym(): Gym {
  const group = new Group();
  const floor = new Mesh(
    new PlaneGeometry(20, 13),
    clay("#2a2a2e", { prints: 0.12 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -0.5;
  floor.receiveShadow = true;
  const wall = new Mesh(
    new PlaneGeometry(20, 7.5),
    clay("#7a7670", { prints: 0.25 }),
  );
  wall.position.set(0, 3.75, -6);
  const mirror = new Mesh(new PlaneGeometry(9, 2.6), metal("#cfd8e0"));
  mirror.position.set(-1, 1.9, -5.95);
  group.add(floor, wall, mirror);
  for (const x of [-7, -3.5, 0, 3.5, 7]) {
    const lane = new Mesh(new PlaneGeometry(0.06, 11), glow("#f2c74a", 0.3));
    lane.rotation.x = -Math.PI / 2;
    lane.position.set(x, 0.012, -0.5);
    group.add(lane);
  }
  kit(group);
  const bags = [bagAt, [7, -2.6]].map(([x, z]) => {
    const swing = new Group();
    swing.position.set(x, 4.4, z);
    const chain = new Mesh(
      new CylinderGeometry(0.02, 0.02, 1.4, 6),
      metal("#8a8a90"),
    );
    chain.position.y = -0.7;
    const bag = new Mesh(
      new CapsuleGeometry(0.32, 1.2, 6, 14),
      clay("#7a2a2a"),
    );
    bag.position.y = -2.3;
    const ring = new Mesh(
      new TorusGeometry(0.34, 0.04, 6, 18),
      metal("#c9ced6"),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.55;
    swing.add(chain, bag, ring);
    group.add(swing);
    return swing;
  });
  const signs = gymSigns.slice(0, 3).map((text, at) => {
    const sign = neonSign(text, tints[at] ?? "#ffffff", 7);
    sign.position.set(0, 4.6, -5.9);
    group.add(sign);
    return sign;
  });
  const accents = tints.map((tint) => {
    const strip = new Mesh(new PlaneGeometry(20, 0.12), glow(tint, 1.4));
    strip.position.set(0, 3.6, -5.94);
    group.add(strip);
    return strip;
  });
  const bar = barbell();
  group.add(bar);
  let showing = 0;
  return {
    group,
    set(which, held) {
      showing = which;
      signs.forEach((sign, at) => {
        sign.visible = at === which;
      });
      accents.forEach((strip, at) => {
        strip.visible = at === which;
      });
      if (held === null) bar.position.set(-5, 1.55, -2.95);
      else bar.position.set(...held);
    },
    update(time, since) {
      const swing =
        since >= 0 && since < 1.6
          ? Math.sin(since * 9) * 0.22 * (1 - since / 1.6)
          : 0;
      bags.forEach((one, at) => {
        one.rotation.x = at === 0 ? swing : Math.sin(time * 1.3) * 0.05;
        one.rotation.z = at === 0 && showing === 2 ? swing * 0.3 : 0;
      });
    },
  };
}
