import type { Group, Vector3 } from "three";

import type { Wrestler } from "../roster/index.ts";
import { createAnimator, type Act, type Animator } from "./body/animate.ts";
import { createBody, type Body } from "./body/build.ts";
import { yawOf } from "./acts-help.ts";
import type { Quality } from "./quality.ts";

// Everyone on screen: a body and its animator for each, made when first needed and let go when a scene no longer shows them, eased
// toward where the rules (or a scene's choreography) put them each frame.

const tooFar = 60;

export interface Actor {
  readonly body: Body;
  readonly animator: Animator;
  yaw: number;
  stride: number;
  x: number;
  z: number;
}

export interface Cast {
  actor(key: string, wrestler: Wrestler, bling: number): Actor;
  // Lets go of everyone not named.
  keep(keys: ReadonlySet<string>): void;
  // Moves an actor to (x, z) with an act; `face` is one of the rules' directions to turn toward, null to keep the yaw as set; `turn` is
  // a spin on top (a dance's) that is not kept.
  move(
    actor: Actor,
    act: Act,
    x: number,
    z: number,
    face: number | null,
    dt: number,
    time: number,
    turn?: number,
  ): void;
  // The actor for `key` (made if new), turned toward `yaw` when one is given (eased), then moved as `move` does.
  place(
    key: string,
    wrestler: Wrestler,
    bling: number,
    act: Act,
    x: number,
    z: number,
    dt: number,
    time: number,
    turn: number,
    yaw: number | null,
  ): void;
}

// `eye` is where the camera is: nobody so far from it that they are a speck is drawn.
export function createCast(world: Group, quality: Quality, eye: Vector3): Cast {
  const detail =
    quality.amount >= 0.8 ? 1.5 : quality.amount >= 0.5 ? 1.9 : 2.5;
  const actors = new Map<string, Actor>();
  const cast: Cast = {
    place(key, wrestler, bling, act, x, z, dt, time, turn, yaw) {
      const actor = cast.actor(key, wrestler, bling);
      if (yaw !== null) {
        let delta = (yaw - actor.yaw) % (Math.PI * 2);
        if (delta > Math.PI) delta -= Math.PI * 2;
        if (delta < -Math.PI) delta += Math.PI * 2;
        actor.yaw += delta * (1 - Math.exp(-dt * 12));
      }
      cast.move(actor, act, x, z, null, dt, time, turn);
    },
    actor(key, wrestler, bling) {
      const known = actors.get(key);
      if (known !== undefined) return known;
      const body = createBody(wrestler, {
        amount: quality.amount,
        bling,
        detail,
      });
      world.add(body.group);
      const made = {
        animator: createAnimator(body, wrestler.fighter.index),
        body,
        stride: 0,
        x: 0,
        yaw: 0,
        z: 0,
      };
      actors.set(key, made);
      return made;
    },
    keep(keys) {
      for (const [key, actor] of actors)
        if (!keys.has(key)) {
          actor.body.dispose();
          actors.delete(key);
        }
    },
    move(actor, act, x, z, face, dt, time, turn = 0) {
      const moved = Math.hypot(x - actor.x, z - actor.z);
      const speed = dt > 0 ? moved / dt : 0;
      actor.x = x;
      actor.z = z;
      actor.body.group.visible = Math.hypot(x - eye.x, z - eye.z) < tooFar;
      if (face !== null) {
        let delta = yawOf(face) - actor.yaw;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        actor.yaw += delta * (1 - Math.exp(-dt * 12));
      }
      const walking =
        (act.gait ?? 0) === 0 && speed > 0.4 && (act.lie ?? 0) === 0;
      actor.stride += speed * dt * 4.2;
      const gait = walking ? (speed > 3.2 ? 2 : 1) : (act.gait ?? 0);
      actor.animator.update(
        dt,
        { ...act, gait, speed, stride: act.stride ?? actor.stride },
        x,
        z,
        actor.yaw + turn,
        time,
      );
    },
  };
  return cast;
}
