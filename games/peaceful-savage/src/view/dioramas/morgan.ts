import { Group } from "three";

import { smooth } from "../body/profile.ts";
import {
  ball,
  block,
  type Diorama,
  drum,
  enamel,
  lit,
  metal,
  point,
  somebody,
  standing,
  stepping,
  wooden,
} from "./kit.ts";

// Morgan's signal at a busy crossing: cars and people all want to go at once, and a crash is coming; then its arms go up, everybody waits,
// the children cross, and each road has its turn.
const paints = ["#c0322f", "#2f6fa8", "#e0a030", "#3f8a5a"];

function car(colour: string): { group: Group; wheels: Group[] } {
  const group = new Group();
  const paint = enamel(colour);
  group.add(
    block([0.1, 0.05, 0.2], paint, [0, 0.055, 0]),
    block([0.092, 0.05, 0.095], paint, [0, 0.1, -0.022]),
    block([0.095, 0.03, 0.07], lit("#bfe0ff", 0.7), [0, 0.103, -0.022]),
    block([0.106, 0.008, 0.105], enamel("#1d1826"), [0, 0.128, -0.022]),
    ball(0.011, lit("#ffe9b0", 2.6), [-0.032, 0.062, 0.102]),
    ball(0.011, lit("#ffe9b0", 2.6), [0.032, 0.062, 0.102]),
  );
  const wheels = [-0.052, 0.052].flatMap((x) =>
    [-0.062, 0.062].map((z) => {
      const wheel = new Group();
      const tyre = drum(0.027, 0.014, enamel("#17151d"));
      const hub = drum(0.012, 0.017, metal(), [0, 0, 0], 6);
      tyre.rotation.z = Math.PI / 2;
      hub.rotation.z = Math.PI / 2;
      wheel.add(tyre, hub);
      wheel.position.set(x, 0.027, z);
      group.add(wheel);
      return wheel;
    }),
  );
  return { group, wheels };
}

export function morgan(): Diorama {
  const group = new Group();
  const road = enamel("#3a3348");
  const line = lit("#ffe2a0", 0.9);
  group.add(
    block([0.34, 0.006, 2.06], road, [0, 0.003, 0]),
    block([2.06, 0.006, 0.34], road, [0, 0.0031, 0]),
  );
  for (const at of [-0.86, -0.7, -0.54, -0.38, 0.38, 0.54, 0.7, 0.86])
    group.add(
      block([0.012, 0.002, 0.07], line, [0, 0.0075, at]),
      block([0.07, 0.002, 0.012], line, [at, 0.0075, 0]),
    );
  for (let k = -3; k <= 3; k += 1)
    group.add(block([0.028, 0.002, 0.09], line, [k * 0.046, 0.0075, 0.25]));
  for (const [x, z] of [
    [-0.55, -0.5],
    [0.55, -0.5],
    [-0.55, 0.52],
    [0.6, 0.5],
  ] as const) {
    const high = 0.26 + Math.abs(x * z) * 0.4;
    group.add(block([0.3, high, 0.26], wooden("#b88a72"), [x, high / 2, z]));
    group.add(block([0.33, 0.016, 0.29], wooden("#6a3a34"), [x, high, z]));
    for (let k = 0; k < 6; k += 1)
      group.add(
        block([0.04, 0.05, 0.005], lit("#ffd27a", 1.5), [
          x - 0.09 + (k % 3) * 0.09,
          0.08 + Math.floor(k / 3) * 0.1,
          z + (z < 0 ? 0.132 : -0.132),
        ]),
      );
  }
  const signal = standing("morgan", 1.35);
  signal.position.set(0.215, 0, -0.215);
  group.add(signal);
  const warning = ball(0.022, lit("#ffb52e", 3), [0.215, 0.6, -0.215]);
  group.add(warning);
  const along = [0, 1].map((k) => {
    const one = car(paints[k] ?? "#c0322f");
    one.group.position.x = k === 0 ? -0.08 : 0.08;
    one.group.rotation.y = k === 0 ? 0 : Math.PI;
    group.add(one.group);
    return { ...one, way: k === 0 ? 1 : -1 };
  });
  const over = [2, 3].map((k) => {
    const one = car(paints[k] ?? "#3f8a5a");
    one.group.position.z = k === 2 ? 0.08 : -0.08;
    one.group.rotation.y = k === 2 ? Math.PI / 2 : -Math.PI / 2;
    group.add(one.group);
    return { ...one, way: k === 2 ? 1 : -1 };
  });
  const people = ["#7a2f8f", "#d9a23a", "#2f7f86"].map((coat, k) => {
    const one = somebody(k + 1, coat, false);
    if (k > 0) one.scale.setScalar(0.74);
    const holder = new Group();
    holder.add(one);
    holder.rotation.y = Math.PI / 2;
    group.add(holder);
    return { holder, one };
  });
  const [stops, crosses, goes] = [2.1, 2.7, 5.3];
  return {
    day: 0.85,
    glow: "#ffc24a",
    group,
    sky: "#3a4a9a",
    update(since, time) {
      // Both roads come on together; everything stops short of the crossing when the arms go up; then the one road goes, and the other.
      const up = smooth(stops - 0.5, stops, since);
      const gate = 0.36;
      signal.rotation.y = smooth(goes - 0.2, goes + 0.3, since) * (Math.PI / 2);
      warning.visible = up > 0.5 && since < goes && Math.sin(time * 9) > -0.3;
      const coming = 1.02 - (1.02 - gate) * smooth(0, stops, since);
      for (const { group: one, way, wheels } of along) {
        const past = 1.3 * Math.max(0, since - goes) * 0.75;
        one.position.z = -way * (coming - past);
        one.visible = Math.abs(one.position.z) < 1.03;
        for (const wheel of wheels)
          wheel.rotation.x = one.position.z * way * 37;
      }
      for (const { group: one, way, wheels } of over) {
        const past = 1.3 * Math.max(0, since - goes - 1.1) * 0.75;
        one.position.x = -way * (coming + 0.04 - past);
        one.visible = Math.abs(one.position.x) < 1.03;
        for (const wheel of wheels)
          wheel.rotation.x = one.position.x * way * 37;
      }
      people.forEach(({ holder, one }, k) => {
        const start = crosses + k * 0.22;
        const over_ = Math.min(1, Math.max(0, (since - start) / 1.9));
        holder.position.set(-0.3 + over_ * 0.62, 0.006, 0.25);
        stepping(one, time + k, over_ > 0 && over_ < 1);
      });
      const near = smooth(1.2, 2.6, since) * (1 - smooth(4.6, 5.8, since));
      return {
        at: point(0.9 - since * 0.05, 1.05, 1.75).lerp(
          point(0.12, 0.34, 1.05),
          near,
        ),
        fov: 42 - near * 6,
        to: point(0, 0.08, 0).lerp(point(0.08, 0.24, 0.2), near),
      };
    },
  };
}
