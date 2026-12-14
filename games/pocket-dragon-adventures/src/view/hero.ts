import { type Group, Quaternion, Vector3 } from "three";

import { hopTicks, hurtTicks, rollTicks } from "../rules/constants.ts";
import { eggs, incubator, runeStones } from "../rules/level.ts";
import type { PlayState } from "../rules/types.ts";
import type { Action } from "./dragon/actions.ts";
import { tigerLook } from "./dragon/look.ts";
import { type Motion, poseDragon } from "./dragon/motion.ts";
import { buildDragon, type DragonRig } from "./dragon/rig.ts";

// The tiger dragon in the Depths: the run's state, eased between ticks, turned into how it moves. Where it is and which way it faces come
// from the rules; how fast it goes is measured from where it has been, so a blocked walk is a standstill; its stride runs on with the
// distance covered; and what it is doing (rolling, hopping, breathing fire, flinching, reaching for an egg, cheering the hatchlings) is
// laid over the gait, each eased in and out. Its eyes go to the nearest thing worth a look.
export interface Hero {
  readonly rig: DragonRig;
  readonly group: Group;
  // Where it stands, in metres, and the way it faces (radians clockwise from north).
  readonly at: Vector3;
  yaw(): number;
  update(
    state: PlayState,
    previous: PlayState,
    alpha: number,
    dt: number,
    time: number,
  ): void;
  // The mouth, and the way the fire goes from it, in the world.
  mouth(at: Vector3, way: Vector3): void;
  dispose(): void;
}

// The dragon is drawn half as big again as its model: about 1.1 metres from its feet to the tips of its horns.
export const heroScale = 1.5;

const tau = Math.PI * 2;
export const wrap = (angle: number): number =>
  ((((angle + Math.PI) % tau) + tau) % tau) - Math.PI;
export const yawOf = (facing: number): number => (facing * Math.PI) / 8;
export const bearing = (dx: number, dz: number): number => Math.atan2(dx, -dz);

// Something to look at within five metres: the eggs still on their pedestals, rune stones not yet read, the incubator once outside.
export function lookTarget(
  state: PlayState,
): { readonly x: number; readonly z: number } | null {
  const near: { x: number; z: number }[] = [];
  eggs.forEach((egg, index) => {
    if ((state.eggs & (1 << index)) === 0) near.push(egg);
  });
  runeStones.forEach((stone, index) => {
    if ((state.read & (1 << index)) === 0) near.push(stone);
  });
  if (state.phase === "out" || state.phase === "hatching") near.push(incubator);
  let best: { x: number; z: number } | null = null;
  let distance = 5_000 * 5_000;
  for (const point of near) {
    const d = (point.x - state.x) ** 2 + (point.z - state.z) ** 2;
    if (d < distance) {
      distance = d;
      best = point;
    }
  }
  return best;
}

// What the dragon is doing on this frame, and how far through it: the run's own timers first, then what the view keeps time for.
export function actionOf(
  state: PlayState,
  alpha: number,
  since: {
    readonly reach: number;
    readonly hurt: number;
    readonly fire: number;
  },
): { readonly action: Action; readonly t: number } {
  if (state.rolling > 0)
    return {
      action: "roll",
      t: (rollTicks - state.rolling + alpha) / rollTicks,
    };
  if (state.airborne > 0)
    return { action: "hop", t: (hopTicks - state.airborne + alpha) / hopTicks };
  if (state.ended && state.cause === "hatched")
    return { action: "cheer", t: 0.5 };
  if (state.ended) return { action: "sit", t: 1 };
  if (since.hurt < hurtTicks / 30)
    return { action: "hurt", t: since.hurt / (hurtTicks / 30) };
  if (since.fire < 1) return { action: "fire", t: since.fire };
  if (since.reach < 0.9) return { action: "reach", t: since.reach / 0.9 };
  return { action: "none", t: 0 };
}

export function createHero(detail: number): Hero {
  const rig = buildDragon(tigerLook, detail);
  const group = rig.root;
  group.scale.setScalar(heroScale);
  const at = new Vector3();
  const last = new Vector3();
  let yaw = 0;
  let speed = 0;
  let stride = 0;
  let started = false;
  let lastHurt = -1;
  let lastAct = "";
  // Seconds since the last reach and hurt; the fire's own clock runs from 0 to 0.5 while breathing (held there), then on to 1.
  let reach = 9;
  let hurt = 9;
  let fire = 1;
  let lookYaw = 0;
  const forward = new Vector3();
  const turn = new Quaternion();
  return {
    at,
    dispose: () => rig.dispose(),
    group,
    mouth(point, way) {
      rig.face.root.localToWorld(point.set(0, -0.045, 0.2));
      rig.face.root.getWorldQuaternion(turn);
      way.copy(forward.set(0, -0.12, 1).normalize()).applyQuaternion(turn);
    },
    rig,
    update(state, previous, alpha, dt, time) {
      at.set(
        (previous.x + (state.x - previous.x) * alpha) / 1000,
        0,
        (previous.z + (state.z - previous.z) * alpha) / 1000,
      );
      if (!started) last.copy(at);
      started = true;
      const moved = Math.min(at.distanceTo(last), 0.5);
      last.copy(at);
      const measured = dt > 0 ? Math.min(7, moved / dt) : 0;
      speed += (measured - speed) * (1 - Math.exp(-12 * dt));
      const turning = wrap(yawOf(state.facing) - yaw);
      yaw = wrap(
        yaw + turning * (state.rolling > 0 ? 1 : 1 - Math.exp(-14 * dt)),
      );
      // The stride runs on with the distance covered: one whole step for each four reaches of the legs (shorter walking than running).
      const gait = speed / heroScale;
      const reachOf = gait > 2.2 ? 0.22 : 0.17;
      stride =
        (stride + (moved / heroScale / (4 * reachOf)) * tau) % (tau * 1000);
      const act = `${String(state.eggs)}.${String(state.read)}.${state.phase}.${String(state.potions)}`;
      if (lastAct !== "" && act !== lastAct) reach = 0;
      lastAct = act;
      if (state.lastHurt !== lastHurt && state.lastHurt >= 0) hurt = 0;
      lastHurt = state.lastHurt;
      reach += dt;
      hurt += dt;
      fire = state.breathing
        ? Math.min(0.5, fire < 1 ? fire + dt * 4 : 0)
        : Math.min(1, fire + dt * 2.5);
      const doing = actionOf(state, alpha, { fire, hurt, reach });
      const target = lookTarget(state);
      const wanted =
        target === null
          ? Math.sin(time * 0.37) * 0.25
          : wrap(yaw - bearing(target.x / 1000 - at.x, target.z / 1000 - at.z));
      lookYaw +=
        (Math.max(-1, Math.min(1, wanted)) - lookYaw) * (1 - Math.exp(-5 * dt));
      const lift =
        doing.action === "hop"
          ? (Math.sin(Math.PI * Math.min(1, doing.t)) * 0.45) / heroScale
          : 0;
      const motion: Motion = {
        action: doing.action,
        actionT: doing.t,
        lean:
          Math.max(-1, Math.min(1, turning * 1.5)) * Math.min(1, gait / 1.5),
        lift,
        lookPitch: state.phase === "hatching" ? -0.25 : 0,
        lookYaw,
        speed: gait,
        stride,
        time,
      };
      group.position.copy(at);
      group.rotation.set(0, Math.PI - yaw, 0);
      poseDragon(rig, motion);
    },
    yaw: () => yaw,
  };
}
