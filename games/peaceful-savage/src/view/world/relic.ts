import {
  CylinderGeometry,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  OctahedronGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";

import { createBolts } from "../fx/bolts.ts";
import { createDial } from "../fx/dial.ts";
import { createMotes } from "../fx/motes.ts";
import { lightMesh, solidLight } from "../fx/solid-light.ts";
import { glowing, painted } from "../palette.ts";
import type { Made } from "./hologram.ts";
import { stood } from "./stood.ts";

// Daddy's relic: a sun of old gold, as wide as a hand, that a king might have worn. A ring of petals in lapis, teal and carnelian is laid
// into it, each in its own gold wall; rays stand out of its rim, a bead between each; and in the middle, in a high setting, a stone cut
// with many faces keeps its own light. It lifts out of the drawer, and floats, and light goes to and fro between it and the desk.
const petals = ["#1f3fae", "#18b5a5", "#d0402c"] as const;

export function relic(): Made {
  const group = new Group();
  const tone = { value: 1 };
  const gold = painted(tone, {
    color: "#e0a436",
    emissive: "#7a4a10",
    emissiveIntensity: 0.35,
    stuff: "brass",
  });
  const sun = new Group();
  // The disc, raised in rings as it was on the wheel it was turned on.
  const disc = new Mesh(
    new LatheGeometry(
      [
        [0, 0.02],
        [0.05, 0.022],
        [0.056, 0.03],
        [0.062, 0.022],
        [0.13, 0.016],
        [0.136, 0.026],
        [0.146, 0.026],
        [0.152, 0.014],
        [0.158, 0],
        [0.15, -0.014],
        [0, -0.018],
      ].map(([x = 0, y = 0]) => new Vector2(x, y)),
      64,
    ).rotateX(Math.PI / 2),
    gold,
  );
  sun.add(disc);
  const about = (
    k: number,
    count: number,
    far: number,
    size: readonly [number, number, number],
    z = 0.02,
  ): Matrix4 => {
    const a = (k / count) * Math.PI * 2;
    return new Matrix4().compose(
      new Vector3(Math.sin(a) * far, Math.cos(a) * far, z),
      new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -a),
      new Vector3(...size),
    );
  };
  petals.forEach((colour, c) => {
    const stone = glowing(colour, 0.55);
    stone.roughness = 0.12;
    sun.add(
      stood(
        new SphereGeometry(1, 14, 10),
        stone,
        Array.from({ length: 8 }, (_, k) =>
          about(k * 3 + c, 24, 0.096, [0.0085, 0.03, 0.007]),
        ),
      ),
    );
  });
  sun.add(
    stood(
      new TorusGeometry(1, 0.13, 6, 24),
      gold,
      Array.from({ length: 24 }, (_, k) =>
        about(k, 24, 0.096, [0.0105, 0.033, 0.018], 0.018),
      ),
    ),
    stood(
      new CylinderGeometry(0.2, 1, 1, 4).translate(0, 0.5, 0),
      gold,
      Array.from({ length: 24 }, (_, k) =>
        about(k, 24, 0.15, [0.011, k % 2 === 0 ? 0.095 : 0.055, 0.007], 0),
      ),
    ),
    stood(
      new SphereGeometry(1, 12, 8),
      glowing("#fff0c0", 0.9),
      Array.from({ length: 24 }, (_, k) =>
        about(k + 0.5, 24, 0.172, [0.0068, 0.0068, 0.0068], 0),
      ),
    ),
  );
  const gem = new Mesh(
    new OctahedronGeometry(0.042, 1).scale(1, 1, 0.62),
    glowing("#25e2cf", 1.9),
  );
  gem.position.z = 0.036;
  const inside = lightMesh(
    new OctahedronGeometry(0.062, 0),
    solidLight("#7ffff0", "#ffe08a"),
  );
  inside.position.z = 0.04;
  const claws = stood(
    new CylinderGeometry(0.5, 1, 1, 6).rotateX(Math.PI / 2),
    gold,
    Array.from({ length: 6 }, (_, k) =>
      about(k, 6, 0.041, [0.005, 0.005, 0.028], 0.032),
    ),
  );
  sun.add(gem, inside, claws);
  sun.scale.setScalar(1.35);
  const halo = createDial(0.46, 31.7, ["#ffbf4a", "#2fd3c4"]);
  halo.mesh.rotation.x = 0;
  halo.mesh.position.z = -0.03;
  const held = new Group();
  held.add(sun, halo.mesh);
  const floor = createDial(0.5, 44.1, ["#2fd3c4", "#ffbf4a"]);
  floor.mesh.position.y = 0.86;
  const bolts = createBolts(4, { edge: "#ffc861", wide: 0.02 });
  const dust = createMotes({
    colours: ["#ffd98a", "#7ff2e4", "#fff3cf"],
    count: 200,
    flow: "orbit",
    high: 0,
    seed: 83,
    size: 0.03,
    wide: 0.42,
  });
  held.add(dust.points);
  group.add(held, floor.mesh, bolts.mesh);
  const from = new Vector3();
  const to = new Vector3();
  return {
    group,
    show(made, time) {
      group.visible = made > 0;
      if (!group.visible) return;
      const whole = Math.min(1, made);
      held.position.y = 0.95 + whole * 1.15 + Math.sin(time * 1.6) * 0.035;
      held.rotation.y = Math.sin(time * 0.6) * 0.9;
      sun.rotation.z = Math.sin(time * 0.4) * 0.2;
      gem.rotation.z = time * 0.6;
      inside.rotation.set(time * 0.7, time * 0.9, 0);
      halo.show(whole * 1.2, 0.75 * whole);
      halo.mesh.rotation.z = -time * 0.12;
      floor.show(whole * 2, 0.7);
      floor.mesh.rotation.z = time * 0.1;
      dust.show(whole);
      from.set(0, held.position.y, 0);
      for (let k = 0; k < 4; k += 1) {
        const a = k * 1.571 + time * 0.3;
        to.set(Math.cos(a) * 0.44, 0.88, Math.sin(a) * 0.44);
        bolts.set(
          k,
          from,
          to,
          whole * Math.max(0, Math.sin(time * 1.7 + k * 1.9)) ** 3 * 0.8,
        );
      }
    },
  };
}
