import { Quaternion, Vector3 } from "three";

import { aloft, climbFor, type Scene } from "../../encore.ts";
import { ticksPerSecond } from "../../rules/constants.ts";
import { ease } from "../beast/stance.ts";
import type { Hero } from "../hero.ts";
import type { Elder } from "./elder.ts";

// The little one on the ancient one: up its back paw over paw, or off the floor on to its brow as it bows; and then between its horns, going
// with that great head wherever it goes, leaning into its turns.
const seat = new Vector3();
const floor = new Vector3();
const turned = new Quaternion();
const level = new Quaternion();
const upright = new Vector3(0, 1, 0);
const own = new Vector3();

export function mounted(elder: Elder, scene: Scene, hero: Hero): void {
  if (!aloft(scene.mood)) return;
  const held = scene.ticks - scene.since;
  const { group } = hero;
  floor.copy(hero.at);
  if (scene.mood === "climb") {
    const back = elder.back();
    if (back === null) return;
    const t = held / climbFor;
    // A run at it, a scramble over the shoulders, and slower up the neck.
    back.at(0.72 * t + 0.28 * ease(t), seat, turned);
    const on = ease(held / 9);
    group.position.lerpVectors(floor, seat, on);
    group.quaternion.slerp(turned, on);
  } else {
    elder.seat(seat, turned);
    // It keeps itself half way between the head's tilt and the floor's.
    own.copy(upright).applyQuaternion(turned);
    level.setFromUnitVectors(own, upright);
    turned.premultiply(level.slerp(new Quaternion(), 0.45));
    const t =
      scene.behind || scene.mood !== "ride"
        ? 1
        : ease(held / ticksPerSecond / 0.7);
    group.position.lerpVectors(floor, seat, t);
    group.position.y += 0.9 * Math.sin(t * Math.PI);
    group.quaternion.slerp(turned, t);
  }
  hero.at.copy(group.position);
  group.updateMatrixWorld(true);
}
