import {
  type BufferGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  TorusGeometry,
  Vector3,
} from "three";

import { smooth } from "../body/profile.ts";
import { taperedTube } from "../body/tube.ts";
import { createMotes } from "../fx/motes.ts";
import {
  ball,
  block,
  circle,
  cloth,
  type Diorama,
  drum,
  lit,
  metal,
  point,
  put,
  somebody,
  standing,
  wooden,
} from "./kit.ts";

// Madam Walker's tin: it opens, and out of it a crown of coils grows, shining; and round it, one after another, women set out with cases of
// their own and lights come on in the doors they open.
const coats = [
  "#7a2f8f",
  "#c0603a",
  "#2f7f86",
  "#b5324f",
  "#d9a23a",
  "#3f5fb0",
  "#5a8a4a",
  "#8f4a7a",
];

function curl(turns: number, long: number, wide: number): BufferGeometry {
  const steps = turns * 14;
  const line = Array.from({ length: steps + 1 }, (_, k) => {
    const t = k / steps;
    const angle = t * turns * Math.PI * 2;
    const r = wide * Math.min(1, t * 5) * (1 - 0.45 * t);
    return new Vector3(Math.cos(angle) * r, t * long, Math.sin(angle) * r);
  });
  return taperedTube(line, {
    radius: (t) => 0.0082 * (1 - t * 0.5),
    sides: 6,
  });
}

export function walker(): Diorama {
  const group = new Group();
  const tin = standing("walker", 1.25);
  tin.position.set(0, 0, 0.42);
  group.add(tin);
  // Somebody it is made for: a head held high on a long neck, gold at her ears.
  const skin = new MeshPhysicalMaterial({
    clearcoat: 0.5,
    clearcoatRoughness: 0.35,
    color: "#5f3220",
    roughness: 0.5,
  });
  const bust = new Group();
  const face = ball(0.105, skin, [0, 0.43, 0]);
  face.scale.set(0.86, 1.12, 0.94);
  const shoulders = ball(0.15, cloth("#7a2f8f"), [0, 0.12, 0]);
  shoulders.scale.set(1.25, 0.92, 0.7);
  bust.add(
    face,
    drum(0.042, 0.2, skin, [0, 0.29, -0.005]),
    shoulders,
    ball(0.02, skin, [0, 0.415, 0.098]),
    ...[-1, 1].flatMap((side) => [
      ball(0.017, metal(), [side * 0.093, 0.365, 0.01]),
      // Her eyes, closed.
      put(new TorusGeometry(0.02, 0.0035, 6, 16, Math.PI), cloth("#160a08"), [
        side * 0.038,
        0.452,
        0.09,
      ]).rotateX(Math.PI - 0.2),
    ]),
    put(
      new TorusGeometry(0.02, 0.0055, 6, 16, Math.PI),
      cloth("#8a3a30"),
      [0, 0.385, 0.094],
    ).rotateZ(Math.PI),
  );
  group.add(bust);
  const shapes = [5, 6, 7].map((turns, k) =>
    curl(turns, 0.24 + k * 0.022, 0.019),
  );
  const hair = new MeshPhysicalMaterial({
    clearcoat: 0.55,
    clearcoatRoughness: 0.3,
    color: "#1d0f0c",
    roughness: 0.5,
  });
  const crown = new Group();
  crown.position.set(0, 0.47, -0.02);
  const count = 150;
  const coils = Array.from({ length: count }, (_, k) => {
    const high = 1 - ((k + 0.5) / count) * 1.35;
    const turn = k * 2.39996;
    const flat = Math.sqrt(1 - high * high);
    const one = new Mesh(shapes[k % shapes.length], hair);
    one.quaternion.setFromUnitVectors(
      new Vector3(0, 1, 0),
      new Vector3(Math.cos(turn) * flat, high, Math.sin(turn) * flat),
    );
    // Off her face.
    const before = Math.sin(turn) * flat > 0.45 && high < 0.62;
    if (!before) crown.add(one);
    return { delay: 1.0 + (1 - high) * 0.7 + (k % 5) * 0.06, one };
  });
  group.add(crown);
  const dust = createMotes({
    colours: ["#ffd98a", "#ffb0e0", "#fff3cf"],
    count: 60,
    flow: "rise",
    high: 0.8,
    seed: 77,
    size: 0.02,
    wide: 0.45,
  });
  dust.points.position.y = 0.1;
  group.add(dust.points);
  const women = coats.map((coat, k) => {
    const round = (k / coats.length) * Math.PI * 2 + 0.2;
    const one = new Group();
    const body = somebody(k, coat, true);
    body.add(
      block([0.03, 0.022, 0.014], wooden("#a56a4a"), [0.05, 0.075, 0.01]),
      block([0.031, 0.004, 0.015], metal(), [0.05, 0.079, 0.01]),
    );
    one.add(body);
    // The door she opens: its own light over it.
    const door = new Group();
    const leaf = block([0.085, 0.15, 0.01], lit("#ffd27a", 1.7), [0, 0.085, 0]);
    door.add(
      block([0.13, 0.2, 0.03], wooden("#c9a08a"), [0, 0.1, -0.018]),
      put(
        block([0.16, 0.02, 0.07], wooden()).geometry,
        wooden("#8a5a4a"),
        [0, 0.208, 0],
      ),
      leaf,
      ball(0.011, lit("#ffe6a0", 2.6), [0, 0.18, 0.022]),
    );
    door.position.copy(circle(1, round));
    door.lookAt(0, 0, 0);
    group.add(one, door);
    return { body, door: leaf, one, round };
  });
  return {
    day: 0.75,
    glow: "#ffb0c8",
    group,
    sky: "#4a1f5a",
    update(since, time) {
      coils.forEach(({ delay, one }) => {
        const grown = smooth(delay, delay + 1.3, since);
        one.visible = grown > 0;
        one.scale.set(grown, Math.max(0.01, grown), grown);
      });
      bust.rotation.y = Math.sin(since * 0.5) * 0.14;
      crown.rotation.y = bust.rotation.y;
      dust.show(smooth(0.6, 1.6, since));
      women.forEach(({ body, door, one, round }, k) => {
        const start = 3.1 + k * 0.17;
        const gone = smooth(start, start + 2.1, since);
        one.visible = since > start - 0.3;
        one.scale.setScalar(smooth(start - 0.3, start + 0.1, since) || 0.001);
        one.position.copy(circle(0.4 + gone * 0.42, round));
        one.rotation.y = round;
        body.rotation.z = Math.sin(time * 8 + k) * 0.05 * (gone < 1 ? 1 : 0);
        body.position.y =
          gone < 1 ? Math.abs(Math.sin(time * 8 + k)) * 0.008 : 0;
        door.visible = gone > 0.72;
      });
      const out = smooth(3, 4.9, since);
      return {
        at: circle(1.35 + out * 1.2, 0.45 - since * 0.1, 0.5 + out * 0.62),
        fov: 40,
        to: point(0, 0.36 - out * 0.12, 0),
      };
    },
  };
}
