import { Vector3 } from "three";

import { noise } from "../palette.ts";
import type { Expression, Face } from "./face.ts";
import type { Hair } from "../hair/hair.ts";
import { createFeet } from "./feet.ts";
import { createMover, type Moving } from "./mover.ts";
import { type Gait, gripOf, type MoveName } from "./moves.ts";
import {
  applyPose,
  type Channel,
  clampTo,
  type Pose,
  type Rig,
  sides,
} from "./rig.ts";
import { wear } from "./wear.ts";

// How a body moves, frame by frame, in layers: how real people move (standing, walking, running, a wave, a dance: see moves.ts), what it is
// asked to do (a pose, given by whoever drives it, which takes the arms or the legs for its own where it names them), and life (breathing,
// blinks, eyes then head turning to what matters, fingers never quite still, curls that bounce). Every change is eased, never snapped, and
// the feet stand on the ground, on stairs and slopes too (feet.ts).
export interface MotionInput {
  readonly dt: number;
  readonly expression: Expression;
  // The ground's height under a point of the world.
  readonly ground: (x: number, z: number) => number;
  readonly lookAt: Vector3 | null;
  // What it is doing of the movements people do (none: standing, or getting about as fast as it goes).
  readonly moving?: Moving | null | undefined;
  // The pose of what the body is doing; null to let movement and life do it all.
  readonly pose: Pose | null;
  // True when the pose wants the arms (a hand-key, a hug).
  readonly poseArms: boolean;
  // Eyes shut, as in listening to one's own breath.
  readonly shut?: boolean | undefined;
  readonly speed: number;
  readonly time: number;
  readonly turn: number;
}

export interface Motion {
  // The pose being shown now, eased toward what was asked.
  readonly current: Readonly<Record<string, number>>;
  // Which movement is on it, if any.
  doing(): MoveName | null;
  // Lets go of every movement at once, for a picture; what comes back takes them up again where they were.
  still(): () => void;
  update(input: MotionInput): void;
}

const ease = (current: number, target: number, rate: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-rate * dt));

const fingers = ["index", "middle", "ring", "pinky"] as const;

export function createMotion(
  rig: Rig,
  face: Face,
  hair: Pick<Hair, "springs">,
  seed: number,
  gait: Gait,
): Motion {
  const random = noise(seed);
  const current: Record<string, number> = {};
  let nextBlink = 1 + random() * 3;
  let blinking = -1;
  let shut = 0;
  const headWas = new Vector3();
  const headNow = new Vector3();
  const velocityWas = new Vector3();
  const springs = hair.springs.map(() => ({
    offset: new Vector3(),
    velocity: new Vector3(),
  }));
  const b = rig.build;
  const legLength =
    rig.joint("kneeL").position.length() +
    rig.joint("ankleL").position.length();
  const mover = createMover(gait, legLength, seed);
  const feet = createFeet(rig);
  const own = { armL: 0, armR: 0, legs: 0, look: 0 };

  // Which parts of the body the pose has for its own: the arms it names, if it wants them, and the legs.
  function owning(input: MotionInput, dt: number): void {
    const names = Object.keys(input.pose ?? {});
    const has = (...starts: string[]) =>
      names.some((name) => starts.includes(name)) ? 1 : 0;
    const arms = (side: string) =>
      input.poseArms
        ? has(`arm.front${side}`, `arm.side${side}`, `elbow${side}`)
        : 0;
    own.armL = ease(own.armL, arms("L"), 10, dt);
    own.armR = ease(own.armR, arms("R"), 10, dt);
    own.legs = ease(own.legs, has("leg.frontL", "leg.frontR", "kneeL"), 12, dt);
    // Whoever waves at somebody looks at them.
    const doing = mover.doing();
    const looking =
      input.lookAt === null
        ? 0
        : doing === null || doing.startsWith("wave")
          ? 0.7
          : 0.35;
    own.look = ease(own.look, looking, 5, dt);
  }

  // Fingers held as the movement has them, each a little different and never quite still, where the pose does not say.
  function handle(target: Record<string, number>, time: number): void {
    const doing = mover.doing();
    const grip = gripOf(doing ?? (mover.pace.run > 0.5 ? gait.run : null));
    for (const side of sides) {
      const off = side === "L" ? 0 : 2.1;
      if (target[`index${side}`] === undefined) {
        target[`thumb.in${side}`] = 1 - grip.spread * 2;
        fingers.forEach((finger, k) => {
          target[`${finger}${side}`] =
            grip.curl * (0.82 + k * 0.14) +
            Math.sin(time * (0.5 + k * 0.13) + seed + off + k) * 0.045;
        });
      }
      target[`thumb${side}`] ??= 0.1 + grip.curl * 0.6;
      target[`spread${side}`] ??= grip.spread;
    }
  }

  return {
    current,
    doing: () => mover.doing(),
    still: () => mover.hold(),
    update(input) {
      const dt = Math.min(0.1, Math.max(0, input.dt));
      const target: Record<string, number> = { ...(input.pose ?? {}) };
      owning(input, dt);
      const posture = mover.update(dt, input.speed, input.moving ?? null);
      handle(target, input.time);
      // Breathing, all the time; a lean into a turn taken at speed.
      target["chest.bend"] =
        (target["chest.bend"] ?? 0) + Math.sin(input.time * 1.6 + seed) * 0.025;
      target["spine.side"] =
        (target["spine.side"] ?? 0) -
        Math.max(-3, Math.min(3, input.turn)) * 0.045 * mover.pace.going;
      // Eyes first, then the head, turn to what matters.
      if (input.lookAt !== null) {
        const local = rig.root.worldToLocal(input.lookAt.clone());
        rig.joint("head").getWorldPosition(headNow);
        const height = rig.root.worldToLocal(headNow).y + b.head * 0.8;
        const yaw = Math.atan2(local.x, local.z);
        // (Something at their own feet is no nearer than a step away: nobody folds in half to see it.)
        const pitch = Math.atan2(
          local.y - height,
          Math.max(0.5, Math.hypot(local.x, local.z)),
        );
        const yawHead = Math.max(-1.0, Math.min(1.0, yaw * 0.7));
        target["head.turn"] =
          (target["head.turn"] ?? 0) + (Math.abs(yaw) < 2.2 ? yawHead : 0);
        // The eyes go down before the head does, and a head goes only a little way, so nobody's neck hangs.
        target["head.nod"] =
          (target["head.nod"] ?? 0) -
          Math.max(-0.2, Math.min(0.32, pitch * 0.45));
        face.look(
          Math.max(-0.5, Math.min(0.5, yaw - yawHead)),
          Math.max(-0.38, Math.min(0.35, pitch * 0.55)),
        );
      } else face.look(0, 0);
      const channels = new Set([
        ...Object.keys(target),
        ...Object.keys(current),
      ]);
      for (const channel of channels)
        current[channel] = ease(
          current[channel] ?? 0,
          clampTo(channel, target[channel] ?? 0),
          11,
          dt,
        );
      const pose: Partial<Record<Channel, number>> = {};
      Object.assign(pose, current);
      applyPose(rig, pose);
      wear(rig, posture, own, legLength, gait.wide);
      const drop = current["hips.drop"] ?? 0;
      // The hips' own drop is a bend of the knees, unless the legs are the pose's.
      rig.joint("pelvis").position.y -= drop * (1 - own.legs);
      feet({ drop, dt, ground: input.ground, own: own.legs, posture });
      // A blink every two to six seconds.
      nextBlink -= dt;
      if (nextBlink <= 0 && blinking < 0) {
        blinking = 0;
        nextBlink = 2 + random() * 4;
      }
      if (blinking >= 0) blinking += dt;
      if (blinking > 0.16) blinking = -1;
      shut = ease(shut, input.shut === true ? 1 : 0, 4, dt);
      face.blink(
        Math.max(
          shut,
          blinking < 0 ? 0 : Math.sin((blinking / 0.16) * Math.PI) ** 0.7,
        ),
      );
      face.brows(
        input.expression === "worry"
          ? -0.6
          : input.expression === "open"
            ? 0.5
            : 0.1,
      );
      face.show(input.expression);
      face.settle(dt);
      // Curls bounce: each puff on a spring that the head's own movement pulls.
      rig.root.updateMatrixWorld(true);
      rig.joint("head").getWorldPosition(headNow);
      const velocity = headNow
        .clone()
        .sub(headWas)
        .divideScalar(Math.max(dt, 1e-3));
      const pull = velocity.clone().sub(velocityWas).multiplyScalar(-0.0016);
      headWas.copy(headNow);
      velocityWas.copy(velocity);
      hair.springs.forEach((spring, index) => {
        const state = springs[index];
        if (state === undefined || dt === 0) return;
        state.velocity
          .addScaledVector(pull, 60)
          .addScaledVector(state.offset, -140 * dt)
          .multiplyScalar(Math.exp(-7 * dt));
        state.offset
          .addScaledVector(state.velocity, dt)
          .clampLength(0, b.head * 0.16);
        spring.joint.position.copy(spring.rest).add(state.offset);
      });
    },
  };
}
