import { Euler, Quaternion, Vector3 } from "three";

import type { Moving } from "../people/mover.ts";
import type { Body } from "./build.ts";
import { at, clampJoint, joints } from "./joints.ts";
import { createNatural } from "./natural.ts";
import { poseOf, type Face, type Pose } from "./poses.ts";

// A wrestler in motion. Each frame the match says what they are doing (an act: a pose, or two poses and how far from one to the other,
// how fast they move, whether they lie on the ground or fly through the air) and the animator eases every joint toward it, quicker
// for a strike than for a stance. Under that run the small motions of life: walking and running legs, breathing, a blink every few
// seconds, a jaw that opens to yell, brows that knit, and fingers that close into fists. Wherever they simply stand, walk or run they move
// as recorded people do (`natural.ts`), and in a fight their legs do.

export interface Act {
  readonly pose: string;
  readonly next?: string;
  // How far from `pose` to `next`, 0 to 1.
  readonly mix?: number;
  // How hard they move their legs: 0 still, 1 walking, 2 running; and where in the stride they are (radians).
  readonly gait?: number;
  readonly stride?: number;
  // Lying: 1 on their back, -1 face down, 0 standing; extra height (metres) and a tumble (radians, backward) for flights and flips.
  readonly lie?: number;
  readonly lift?: number;
  readonly spin?: number;
  // How quickly to reach the pose (1 a stance, 3 a strike).
  readonly snap?: number;
  // Whether what they carry is in their hand.
  readonly carry?: boolean;
  readonly face?: Face;
  // How high the ground is under them (metres).
  readonly ground?: number;
  // A recorded movement (a wave, a cheer, a dance), played over standing or walking.
  readonly moving?: Moving | null;
  // How fast they really go (metres a second).
  readonly speed?: number;
}

export interface Animator {
  // Moves the body on by `dt` seconds toward `act`, standing at `x`, `z` (metres) and facing `yaw` (radians).
  update(
    dt: number,
    act: Act,
    x: number,
    z: number,
    yaw: number,
    time: number,
  ): void;
}

const fingers = ["thumb", "index", "middle", "ring", "pinky"] as const;
const euler = new Euler();
const turn = new Quaternion();
const wanted = new Quaternion();
const pitch = new Quaternion();
const heading = new Quaternion();
const xAxis = new Vector3(1, 0, 0);
const yAxis = new Vector3(0, 1, 0);
const pivot = new Vector3();

// How a face shows on the jaw (open, degrees), the lids (closed, degrees) and the brows (knit, degrees).
const faceWork: Readonly<Record<Face, readonly [number, number, number]>> = {
  calm: [2, 12, 0],
  fierce: [4, 22, 14],
  focus: [1, 18, 8],
  hurt: [10, 34, -10],
  proud: [6, 8, -6],
  strain: [9, 40, 16],
  yell: [22, 6, 18],
};

export function createAnimator(body: Body, seed: number): Animator {
  const { bones, frame, group } = body;
  const count = joints.length;
  const turns = new Float32Array(count * 3);
  let blinkIn = 1 + (seed % 5) * 0.7;
  let blinking = -1;
  let drop = 0;
  let lie = 0;
  let lift = 0;
  let spin = 0;
  const hands = [0.3, 0.3];
  const blendPose = (a: Pose, b: Pose | null, t: number): void => {
    for (let index = 0; index < count * 3; index += 1) {
      const joint = Math.floor(index / 3);
      const from = (a.held[joint] ?? 0) > 0 ? (a.turns[index] ?? 0) : 0;
      const to =
        b !== null && (b.held[joint] ?? 0) > 0
          ? (b.turns[index] ?? 0)
          : b === null
            ? from
            : 0;
      turns[index] = from + (to - from) * t;
    }
  };
  const add = (name: string, x: number, y: number, z: number): void => {
    const index = at(name) * 3;
    turns[index] = (turns[index] ?? 0) + x;
    turns[index + 1] = (turns[index + 1] ?? 0) + y;
    turns[index + 2] = (turns[index + 2] ?? 0) + z;
  };
  const deg = Math.PI / 180;
  const height = body.build.height;
  const natural = createNatural(frame, height, seed);
  const own = { lower: 1, upper: 1 };
  // How much of them moves as recorded people do: all of them when they stand about, less as they go into a pose; and their legs whenever
  // they are on their feet and going somewhere.
  const naturally = (act: Act, t: number): { lower: number; upper: number } => {
    if (act.moving != null) return { lower: 1, upper: 1 };
    const flat = (act.lie ?? 0) !== 0 || (act.spin ?? 0) !== 0;
    if (flat || (act.gait ?? 0) < 0) return { lower: 0, upper: 0 };
    const upper =
      (act.pose === "stand" ? 1 - t : 0) + (act.next === "stand" ? t : 0);
    return { lower: (act.gait ?? 0) > 0 ? 1 : upper, upper };
  };
  return {
    update(dt, act, x, z, yaw, time) {
      const a = poseOf(act.pose);
      const b = act.next === undefined ? null : poseOf(act.next);
      const t = Math.min(1, Math.max(0, act.mix ?? 0));
      blendPose(a, b, t);
      // Walking and running: the stride swings hips, knees and arms against each other and lifts the body at each step.
      const gait = act.gait ?? 0;
      const stride = act.stride ?? 0;
      const asked = naturally(act, t);
      const eased = 1 - Math.exp(-dt * 10);
      own.lower += (asked.lower - own.lower) * eased;
      own.upper += (asked.upper - own.upper) * eased;
      const going = act.speed ?? 0;
      natural.update(
        dt,
        going > 0.4 ? going : gait > 1.5 ? 3.2 : gait > 0.5 ? 1.3 : 0,
        act.moving ?? null,
      );
      if (gait > 0) {
        const swing = Math.sin(stride);
        const lean = gait > 1.5 ? 14 : 4;
        add("spine1", lean * deg, 0, 0);
        for (const [side, sign] of [
          ["L", 1],
          ["R", -1],
        ] as const) {
          const s = swing * sign;
          add(`hip${side}`, -s * (gait > 1.5 ? 42 : 26) * deg, 0, 0);
          add(
            `knee${side}`,
            Math.max(0, Math.sin(stride * sign + (Math.PI / 2) * sign)) *
              (gait > 1.5 ? 70 : 36) *
              deg +
              8 * deg,
            0,
            0,
          );
          add(`shoulder${side}`, s * (gait > 1.5 ? 36 : 18) * deg, 0, 0);
          add(`elbow${side}`, -(gait > 1.5 ? 40 : 12) * deg, 0, 0);
        }
      }
      // Breathing, and a slight bounce in a stance.
      add("chest", Math.sin(time * 2.2 + seed) * 1.6 * deg, 0, 0);
      const face = act.face ?? a.face;
      const [jaw, lids, knit] = faceWork[face];
      blinkIn -= dt;
      if (blinkIn <= 0) {
        blinking = 0;
        blinkIn = 2 + ((seed * 7 + Math.floor(time)) % 5) * 0.8;
      }
      let closed = lids;
      if (blinking >= 0) {
        blinking += dt;
        closed = Math.max(
          closed,
          75 * Math.sin(Math.min(1, blinking / 0.16) * Math.PI),
        );
        if (blinking > 0.16) blinking = -1;
      }
      add(
        "jaw",
        (jaw + (face === "yell" ? Math.sin(time * 18) * 4 : 0)) * deg,
        0,
        0,
      );
      for (const side of ["L", "R"] as const) {
        add(`lid${side}`, closed * deg, 0, 0);
        add(`brow${side}`, 0, 0, (side === "L" ? -knit : knit) * deg);
      }
      // Fingers close by each hand's grip.
      const rate = 1 - Math.exp(-dt * 10);
      hands[0] =
        (hands[0] ?? 0) +
        (a.hands[0] +
          ((b?.hands[0] ?? a.hands[0]) - a.hands[0]) * t -
          (hands[0] ?? 0)) *
          rate;
      hands[1] =
        (hands[1] ?? 0) +
        (a.hands[1] +
          ((b?.hands[1] ?? a.hands[1]) - a.hands[1]) * t -
          (hands[1] ?? 0)) *
          rate;
      for (const [side, grip, sign] of [
        ["L", hands[0] ?? 0, 1],
        ["R", hands[1] ?? 0, -1],
      ] as const)
        for (const finger of fingers)
          for (const part of [1, 2, 3]) {
            const bend =
              finger === "thumb"
                ? ([40, 50, 40][part - 1] ?? 0)
                : ([80, 95, 70][part - 1] ?? 0);
            add(
              `${finger}${String(part)}${side}`,
              0,
              0,
              -bend * grip * sign * deg,
            );
          }
      // Every joint eases toward its turn from rest, held inside its limits so no blend of poses and stride bends a body the wrong way.
      const snap = 1 - Math.exp(-dt * 9 * (act.snap ?? 1.4));
      for (let index = 0; index < count; index += 1) {
        const bone = bones[index];
        const rest = frame.rest[index];
        const spec = joints[index];
        if (bone === undefined || rest === undefined || spec === undefined)
          continue;
        euler.set(
          ...clampJoint(
            spec,
            turns[index * 3] ?? 0,
            turns[index * 3 + 1] ?? 0,
            turns[index * 3 + 2] ?? 0,
          ),
        );
        turn.setFromEuler(euler);
        wanted.copy(rest).multiply(turn);
        const recorded = natural.turns[index];
        const much = natural.legs.has(index) ? own.lower : own.upper;
        if (recorded != null && much > 0.001)
          bone.quaternion.slerp(
            wanted.slerp(recorded, much),
            snap + (1 - snap) * much,
          );
        else bone.quaternion.slerp(wanted, snap);
      }
      // The whole body: dropped into the pose's crouch, laid down or flung, and turned to face its way.
      const settle = 1 - Math.exp(-dt * 8 * (act.snap ?? 1.4));
      drop += (a.drop + ((b?.drop ?? a.drop) - a.drop) * t - drop) * settle;
      lie += ((act.lie ?? 0) - lie) * (1 - Math.exp(-dt * 10));
      lift += ((act.lift ?? 0) - lift) * (1 - Math.exp(-dt * 16));
      spin += ((act.spin ?? 0) - spin) * (1 - Math.exp(-dt * 16));
      const tilt = -lie * (Math.PI / 2) + spin;
      heading.setFromAxisAngle(yAxis, yaw);
      pitch.setFromAxisAngle(xAxis, tilt);
      group.quaternion.copy(heading).multiply(pitch);
      // Turned about the hips, so a body laid down lies where it stood and a flip turns about its middle.
      const hips = 0.95 * height;
      pivot.set(0, hips, 0).applyQuaternion(pitch).applyQuaternion(heading);
      const flat = Math.abs(Math.sin(tilt));
      group.position.set(
        x,
        hips -
          pivot.y -
          drop * height * (1 - flat) * (1 - own.lower) -
          (own.lower > 0.01 ? natural.sink() * own.lower * (1 - flat) : 0) +
          lift +
          (act.ground ?? 0) -
          (hips - 0.14) * flat,
        z,
      );
      group.position.x += 0 - pivot.x;
      group.position.z += 0 - pivot.z;
      if (body.held !== null) body.held.visible = act.carry ?? false;
      body.working?.update(dt, face, Math.max(0, closed - lids) / 60, time);
    },
  };
}
