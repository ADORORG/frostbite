import type { Group } from "three";

import { createEnsemble, type Standing } from "./people/crowd/ensemble.ts";

// The people about in a shop: each walks a line back and forth (an aisle, the counter's front), as people walk, and stops at each end to
// look something over or have a word.

export interface Path {
  // Where the line starts and ends (x, z), how fast they walk it (m/s), and how long they stop at each end.
  readonly from: readonly [number, number];
  readonly to: readonly [number, number];
  readonly speed: number;
  readonly pause: number;
  readonly height?: number;
}

export interface Folk {
  readonly mesh: Group;
  update(time: number): void;
}

const walks = ["walkEasy", "walkLight", "walkSteady", "walkGlad"] as const;
const stops = ["look", "talkA", "standEasy", "look", "talkB"] as const;

export function createFolk(paths: readonly Path[], seed: number): Folk {
  const people = createEnsemble(Math.max(1, paths.length * 2), 0.045, true);
  return {
    mesh: people.group,
    update(time) {
      people.show(
        paths.map((path, index): Standing => {
          const [ax, az] = path.from;
          const [bx, bz] = path.to;
          const length = Math.max(0.1, Math.hypot(bx - ax, bz - az));
          const walk = length / path.speed;
          const cycle = (walk + path.pause) * 2;
          const t = (time + index * 2.3 + seed) % cycle;
          const back = t >= walk + path.pause;
          const within = back ? t - walk - path.pause : t;
          const moving = within < walk;
          const share = Math.min(1, within / walk);
          const along = back ? 1 - share : share;
          const way = Math.atan2(bx - ax, bz - az) + (back ? Math.PI : 0);
          // At the end of a line they turn to what is beside it.
          const turned = Math.min(1, Math.max(0, within - walk) * 2);
          return {
            dance: moving
              ? (walks[(index + seed) % walks.length] ?? "walkEasy")
              : (stops[(index * 3 + seed + (back ? 1 : 0)) % stops.length] ??
                "look"),
            gone: share * length,
            id: 200 + seed * 7 + index,
            x: ax + (bx - ax) * along,
            y: path.height ?? 0,
            yaw: way + turned * 1.4,
            z: az + (bz - az) * along,
          };
        }),
        time,
      );
    },
  };
}
