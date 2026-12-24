import { Group } from "three";

import { smooth } from "../body/profile.ts";
import { ball, circle, type Diorama, lit, point, wooden, drum } from "./kit.ts";
import { engine, rails } from "./train.ts";

// McCoy's cup: gold drops of oil fall from it into the engine while it runs; the rods shine and quicken, and the train goes round without
// ever having to stop.
export function mccoy(): Diorama {
  const group = new Group();
  const train = engine("#a3262c", 3);
  group.add(rails(), train.group);
  const drops = Array.from({ length: 4 }, () => {
    const drop = ball(0.009, lit("#ffb52e", 2.2));
    group.add(drop);
    return drop;
  });
  // The country it runs through: a few round trees and a hill.
  for (let k = 0; k < 9; k += 1) {
    const at = circle(0.24 + ((k * 37) % 30) / 100, k * 2.4);
    group.add(
      drum(0.012, 0.09, wooden(), [at.x, 0.045, at.z], 8),
      ball(
        0.05 + (k % 3) * 0.012,
        wooden(k % 2 === 0 ? "#5d8f6a" : "#7aa05a"),
        [at.x, 0.12, at.z],
      ),
    );
  }
  let round = 0;
  let last = 0;
  return {
    day: 0.8,
    glow: "#ffb04a",
    group,
    sky: "#5a3a8a",
    update(since, time) {
      const dt = Math.max(0, Math.min(0.1, since - last));
      last = since;
      if (since < 0.05) round = 0.7;
      const fast = 0.12 + 1.25 * smooth(2.2, 4.4, since);
      round += dt * fast;
      train.update(round, 0.35 + 0.65 * smooth(2, 4, since), time);
      drops.forEach((drop, k) => {
        const life = (since * 1.25 + k / drops.length) % 1;
        drop.position
          .copy(train.cup)
          .setY(train.cup.y - 0.012 - life * life * 0.13);
        drop.visible = since < 5 && life < 0.96;
        drop.scale.setScalar(0.5 + 0.6 * Math.min(1, life * 5));
      });
      // At the cup, near enough to count the drops; then up and back, to see the whole train running.
      const out = smooth(2.5, 4.6, since);
      const near = circle(1.36, round + 0.12, 0.3);
      const far = circle(2.35, round * 0.35 + 0.5, 1.05);
      return {
        at: near.lerp(far, out),
        fov: 30 + out * 12,
        to: train.cup.clone().lerp(point(0, 0.05, 0), out * 0.9),
      };
    },
  };
}
