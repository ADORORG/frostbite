import { Group, Mesh, RingGeometry } from "three";

import { smooth } from "../body/profile.ts";
import {
  ball,
  block,
  circle,
  cog,
  type Diorama,
  lit,
  metal,
  point,
  put,
  standing,
  wooden,
} from "./kit.ts";

// Banneker's clock: wooden wheels wake and turn each other round it while a day goes over, sun and then moon; then it strikes, and window by
// window the small town round it lights up, for everybody now knows the hour.
export function banneker(): Diorama {
  const group = new Group();
  const clock = standing("banneker", 1.75);
  clock.position.set(0, 0, 0.1);
  group.add(clock);
  const wheels = (
    [
      [0.3, 0.14, 24, 0.42],
      [-0.33, 0.12, 30, 0.5],
      [0.02, 0.05, 40, 0.62],
      [0.55, 0.06, 20, 0.3],
      [-0.6, 0.05, 18, 0.28],
    ] as const
  ).map(([x, z, teeth, size], k) => {
    const wheel = cog(size * 0.5, teeth, 0.03, k === 2 ? metal() : wooden());
    wheel.position.set(x * 1.25, 0.34 + (k % 2) * 0.16, -0.3 - z);
    group.add(wheel);
    return { teeth, way: k % 2 === 0 ? 1 : -1, wheel };
  });
  const arm = new Group();
  arm.position.set(0, 0.78, -0.2);
  arm.add(
    block([0.012, 0.56, 0.008], metal(), [0, -0.28, 0]),
    ball(0.055, metal(), [0, -0.58, 0]),
  );
  group.add(arm);
  const sun = ball(0.075, lit("#ffc24a", 2.6));
  const moon = ball(0.055, lit("#cfdcff", 1.9));
  group.add(sun, moon);
  const homes = Array.from({ length: 11 }, (_, k) => {
    const home = new Group();
    const round = -1.95 + (k / 10) * 3.9;
    const high = 0.1 + ((k * 5) % 4) * 0.022;
    const roof = put(
      block([0.115, 0.115, 0.13], wooden("#a8705a")).geometry,
      wooden("#a04a3a"),
      [0, high, 0],
    );
    roof.rotation.z = Math.PI / 4;
    roof.scale.set(0.86, 0.86, 1);
    const panes = [-0.028, 0.028].map((x) => {
      const pane = block([0.026, 0.034, 0.006], lit("#ffd27a", 2.2), [
        x,
        high * 0.52,
        0.058,
      ]);
      home.add(pane);
      return pane;
    });
    home.add(
      block([0.128, high, 0.11], wooden("#d9c0a8"), [0, high / 2, 0]),
      roof,
    );
    home.position.copy(circle(0.93, round));
    home.rotation.y = round + Math.PI;
    home.lookAt(0, 0, 0);
    group.add(home);
    return { panes, turn: Math.abs(round) };
  });
  const rings = [0, 1, 2].map(() => {
    const ring = new Mesh(
      new RingGeometry(0.985, 1, 96).rotateX(-Math.PI / 2),
      lit("#ffcf7a", 1.8),
    );
    group.add(ring);
    return ring;
  });
  const strikes = 4.6;
  return {
    day: 0.9,
    glow: "#ffc46a",
    group,
    sky: "#2b2266",
    update(since, time) {
      const going = smooth(0.3, 1.6, since);
      for (const { teeth, way, wheel } of wheels)
        wheel.rotation.z = (way * time * 22 * going) / teeth;
      arm.rotation.z = Math.sin(time * 4.2) * 0.26 * going;
      const over = -1.35 + since * 0.62;
      sun.position.set(
        Math.sin(over) * 1.25,
        0.25 + Math.cos(over) * 1.0,
        -0.75,
      );
      moon.position.set(
        Math.sin(over - 2.2) * 1.25,
        0.25 + Math.cos(over - 2.2) * 1.0,
        -0.72,
      );
      sun.visible = sun.position.y > 0.05;
      moon.visible = moon.position.y > 0.05;
      const hit = since - strikes;
      homes.forEach(({ panes, turn }, k) => {
        for (const pane of panes)
          pane.visible = hit > 0.15 + turn * 0.5 + (k % 2) * 0.1;
      });
      rings.forEach((ring, k) => {
        const age = hit - k * 0.45;
        ring.visible = age > 0 && age < 1.5;
        const wide = 0.2 + age * 0.62;
        ring.scale.set(wide, 1, wide);
        ring.position.y = 0.42 - age * 0.2;
      });
      // Close on the wheels, then out over the town as it strikes.
      const out = smooth(3.4, 5.4, since);
      const round = 0.55 - since * 0.1;
      return {
        at: circle(1.25 + out * 1.5, round, 0.62 + out * 0.5),
        fov: 40,
        to: point(0, 0.42 - out * 0.14, 0),
      };
    },
  };
}
