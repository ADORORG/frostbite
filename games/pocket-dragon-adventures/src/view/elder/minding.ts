import { Vector3 } from "three";

import { type Scene } from "../../encore.ts";
import { ticksPerSecond } from "../../rules/constants.ts";
import { ease } from "../beast/stance.ts";
import {
  atRest,
  type ElderPose,
  idleElder,
  mixPose,
  roarPose,
  sideOf,
} from "./poses.ts";

// The ancient dragon with the little one about its feet: it turns its head after it, bows to it, holds still to be
// climbed, gets up and goes where it is told, answers its fire, and laughs. Each is a pose it goes to in its own time; nothing it does is quick but its laugh.
export interface Minding {
  // Its pose now, and how hard it is breathing fire (0 to 1) and shaking the floor.
  update(
    scene: Scene,
    time: number,
    dt: number,
    at: Vector3,
    faces: number,
    hero: Vector3,
  ): {
    readonly fire: number;
    readonly pose: ElderPose;
    readonly shake: number;
  };
}

const keys = Object.keys(atRest()) as (keyof ElderPose)[];

export function createMinding(): Minding {
  const now = atRest();
  now.bow = 0.86;
  let blow = 0;
  return {
    update(scene, time, dt, at, faces, hero) {
      const held = (scene.ticks - scene.since) / ticksPerSecond;
      const want = idleElder(time);
      const side = sideOf(at, faces, hero);
      let fire = 0;
      let shake = 0;
      // How quickly it goes to each.
      let quick = 1.5;
      // Behind it, it does not strain to see.
      const seen = Math.abs(side) < 1.9 ? side : Math.sign(side) * 0.9;
      want.turn += Math.max(-1.25, Math.min(1.25, seen));
      if (scene.mood === "bow") {
        want.bow = 1;
        want.turn *= 0.8;
        want.lids = Math.max(want.lids, 0.34);
        want.tilt += 0.1 * Math.sin(time * 0.6);
        // It breathes on it a little.
        want.jaw = 0.06 + 0.05 * Math.max(0, want.breath);
      } else if (scene.mood === "climb") {
        // It holds still for the one on its back, and looks round to see how it is getting on.
        quick = 1.4;
        const t = Math.min(1, held / 4.6);
        want.bow = 0.1 * (1 - t);
        want.turn = 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.25));
        want.lids = Math.max(want.lids, 0.2);
        want.tail = 0.5 * Math.sin(time * 0.9);
        // Its wings are held apart, to let the little one by.
        want.wings = 0.62 * ease(t * 5) * (1 - ease((t - 0.7) / 0.3));
      } else if (scene.mood === "ride") {
        quick = 2.2;
        const going = Math.min(1, scene.stead.pace / 90);
        want.stand = ease((held - 0.5) / 2.2);
        want.bow = 0.03 + 0.06 * going;
        // It looks into its turns.
        want.turn = Math.max(-1, Math.min(1, scene.stead.spin * 26));
        want.tilt = -0.1 * want.turn;
        want.nod = 0.03 * Math.sin(time * 1.1);
        want.wings =
          0.14 + 0.3 * ease((held - 0.8) / 1) * (1 - ease((held - 2.6) / 1.4));
        want.beat = 0.12 * Math.sin(time * 1.3);
        want.tail = 0.9 * Math.sin(time * (0.7 + 0.5 * going));
        if (scene.blowing) {
          quick = 6;
          // Down at the floor before it, where whoever is riding can see it burn.
          want.bow += 0.16;
          want.nod += 0.012 * Math.sin(time * 37) - 0.52;
          want.jaw = 0.92 + 0.05 * Math.sin(time * 23);
          want.lids = Math.max(want.lids, 0.25);
        }
        blow += ((scene.blowing ? 1 : 0) - blow) * (1 - Math.exp(-7 * dt));
        fire = blow;
        shake = 0.035 * blow;
      } else if (scene.mood === "fire") {
        quick = 9;
        const t = Math.min(1, held / 4.2);
        mixPose(want, roarPose(t, time), 1);
        // Up at the sky, well over anybody's head.
        want.bow *= 0.2;
        want.nod +=
          0.62 * ease((t - 0.2) / 0.1) * (1 - ease((t - 0.85) / 0.15));
        fire = ease((t - 0.25) / 0.06) * (1 - ease((t - 0.8) / 0.18));
        shake = 0.05 * fire;
      } else if (scene.mood === "laugh") {
        quick = 10;
        const merry = 1 - ease((held - 1.7) / 0.6);
        const ha = Math.max(0, Math.sin(held * 13));
        want.nod += 0.2 * merry + 0.09 * ha * merry;
        want.jaw = (0.28 + 0.42 * ha) * merry;
        want.lids = 0.8 * merry;
        want.breath = -ha;
        want.beat = 0.2 * ha * merry;
        want.wings = 0.3;
        want.tail = 2.4 * Math.sin(held * 6.5) * merry;
        shake = 0.035 * ha * merry;
      } else
        want.bow =
          0.16 * ease(1 - Math.hypot(hero.x - at.x, hero.z - at.z) / 14);
      const step = 1 - Math.exp(-quick * dt);
      for (const key of keys)
        now[key] +=
          (want[key] - now[key]) *
          // A blink is a blink.
          (key === "lids" ? 1 - Math.exp(-14 * dt) : step);
      return { fire, pose: now, shake };
    },
  };
}
