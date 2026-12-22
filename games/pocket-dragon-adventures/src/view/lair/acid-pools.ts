import {
  CircleGeometry,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from "three";

import type { Glows } from "../fx/glow.ts";
import { dressed } from "../treasures/looks.ts";
import { groundNoise } from "./build.ts";

// The pools of acid round the edges of the ground outside the Lair: they churn, bubbles swell and burst on them, and each lights the air.
export interface AcidPools {
  readonly group: Group;
  update(time: number, glows: Glows, from: number): number;
}

const green = new Color("#6dff3a");
const spot = new Vector3();
const chance = (k: number): number => {
  const v = Math.sin(k * 91.7 + 13.3) * 43758.5453;
  return v - Math.floor(v);
};

export function acidPools(): AcidPools {
  const group = new Group();
  // Pools of acid round the edges, bubbling.
  const acid = dressed(
    new MeshStandardMaterial({ color: "#2f7a12", roughness: 0.12 }),
    `
  float roll_ = wave_(vOwn.xz * 1.6 + treasureTime * 0.12) * 0.6 + wave_(vOwn.xz * 4.0 - treasureTime * 0.2) * 0.4;
  totalEmissiveRadiance += mix(vec3(0.05, 0.35, 0.02), vec3(0.55, 1.0, 0.18), smoothstep(0.35, 0.8, roll_)) * 0.75;`,
    {},
    groundNoise,
  );
  const pools: [number, number, number][] = [
    [-15.5, -322, 2.1],
    [15.8, -323.5, 2.3],
    [-16.2, -305.5, 1.7],
    [16.4, -304.8, 1.8],
    [-14.6, -335.4, 1.6],
    [14.9, -335.2, 1.7],
  ];
  for (const [x, z, r] of pools) {
    const pool = new Mesh(
      new CircleGeometry(r, 36).rotateX(-Math.PI / 2),
      acid,
    );
    pool.position.set(x, 0.025, z);
    group.add(pool);
  }
  const bubble = new Mesh(new SphereGeometry(1, 14, 10), acid);
  const bubbles = pools.flatMap(([x, z, r], k) =>
    [0, 1, 2].map((j) => {
      const one = bubble.clone();
      group.add(one);
      return { one, r, seed: k * 3 + j, x, z };
    }),
  );
  return {
    group,
    update(time, glows, from) {
      let glow = from;
      for (const { one, r, seed, x, z } of bubbles) {
        const life =
          (time * (0.35 + 0.3 * chance(seed)) + chance(seed + 9)) % 1;
        const a =
          Math.floor(time * (0.35 + 0.3 * chance(seed)) + chance(seed + 9)) *
            2.4 +
          seed;
        one.position.set(
          x + Math.cos(a) * r * 0.6,
          0.02,
          z + Math.sin(a) * r * 0.6,
        );
        one.scale.setScalar(
          0.24 *
            Math.sin(Math.min(1, life * 1.06) * Math.PI * 0.62) *
            (life > 0.94 ? 0 : 1) +
            1e-3,
        );
      }
      for (const [x, z, r] of pools) {
        glows.set(
          glow,
          spot.set(x, 0.8, z),
          r * 2.2,
          green,
          0.1 + 0.03 * Math.sin(time * 1.7 + x),
          0,
        );
        glow += 1;
      }
      return glow;
    },
  };
}
