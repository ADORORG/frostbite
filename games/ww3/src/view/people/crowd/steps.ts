import {
  DataTexture,
  DataUtils,
  HalfFloatType,
  Matrix4,
  RGBAFormat,
} from "three";

import { createFeet } from "../feet.ts";
import { balls, hinges, moveOf, newPosture, sample } from "../moves.ts";
import { bindingsOf, type PackedPerson } from "../pack.ts";
import { applyPose, buildRig } from "../rig.ts";
import { wear } from "../wear.ts";
import { open, type Take, vocabulary } from "./vocabulary.ts";

// How a crowd moves. All of it is drawn at once, so none of them has a skeleton: every step of everything they know (`vocabulary.ts`) is
// worked out beforehand on the body it belongs to and laid in a picture (a row for each moment, three points across for each joint, in
// columns, as no picture may be taller than some phones allow), and each of them only says which row they are in (`company.ts`). It is a
// good second's work in all, so it is done a little at a time (`readySteps`), while the opening plays; until a movement is there, nobody
// in it is seen.

export const tallest = 2048;
export const jointNames: readonly string[] = [...balls, ...hinges];
const across = jointNames.length * 3;

export interface Steps {
  readonly picture: DataTexture;
  // Works out the next movement; false once there are none left.
  more(): boolean;
  // Which row somebody is in, so many seconds into a movement (-1 if it is not worked out yet).
  row(dance: string, seconds: number): number;
  // How far one round of a movement carries them, in metres (0 on the spot), and how long it lasts.
  strideOf(dance: string): number;
  secondsOf(dance: string): number;
}

interface Known {
  readonly from: number;
  readonly rate: number;
  readonly rows: number;
  readonly seconds: number;
  readonly stride: number;
  done: boolean;
}

function stepsFor(person: PackedPerson, takes: readonly Take[]): Steps {
  const bindings = bindingsOf(person);
  const rig = buildRig(person.build, {
    bindings,
    legs: person.legs,
    offsets: person.offsets,
  });
  const legLength =
    rig.joint("kneeL").position.length() +
    rig.joint("ankleL").position.length();
  const joints = jointNames.map((name) => ({
    joint: rig.joint(name),
    toJoint: bindings.get(name) ?? new Matrix4(),
  }));
  const known = new Map<string, Known>();
  let all = 0;
  for (const { move, name, rate } of takes) {
    const { seconds, stride } = moveOf(move);
    const rows = Math.max(1, Math.round(seconds * rate));
    known.set(name, {
      done: false,
      from: all,
      rate,
      rows,
      seconds,
      stride: stride * legLength,
    });
    all += rows;
  }
  const columns = Math.ceil(all / tallest);
  const high = Math.min(all, tallest);
  const points = new Uint16Array(across * columns * high * 4);
  const picture = new DataTexture(
    points,
    across * columns,
    high,
    RGBAFormat,
    HalfFloatType,
  );
  const posture = newPosture();
  const matrix = new Matrix4();
  const workOut = ({ arms: own, high: sits, move, name, pose }: Take): void => {
    const take = known.get(name);
    if (take === undefined) return;
    const feet = createFeet(rig);
    const arms = own === true ? 1 : 0;
    const legs = sits === undefined ? 0 : 1;
    // A few steps before the first, for the feet to find the ground.
    for (let k = -6; k < take.rows; k += 1) {
      const seconds = ((k + take.rows) % take.rows) / take.rate;
      sample(move, seconds, posture);
      applyPose(rig, { ...open, ...pose });
      wear(
        rig,
        posture,
        { armL: arms, armR: arms, legs, look: arms * 0.8 },
        legLength,
        0.08,
      );
      if (legs === 0)
        feet({ drop: 0, dt: 1 / take.rate, ground: () => 0, own: 0, posture });
      if (k < 0) continue;
      rig.root.position.y =
        sits === undefined ? 0 : sits + 0.09 - rig.legLength;
      rig.root.updateMatrixWorld(true);
      const row = take.from + k;
      const start =
        ((row % tallest) * columns + Math.floor(row / tallest)) * across;
      joints.forEach(({ joint, toJoint }, at) => {
        const { elements } = matrix.multiplyMatrices(
          joint.matrixWorld,
          toJoint,
        );
        const to = (start + at * 3) * 4;
        for (let line = 0; line < 3; line += 1)
          for (let c = 0; c < 4; c += 1)
            points[to + line * 4 + c] = DataUtils.toHalfFloat(
              elements[c * 4 + line] ?? 0,
            );
      });
    }
    take.done = true;
  };
  let next = 0;
  return {
    more() {
      const take = takes[next];
      if (take === undefined) return false;
      workOut(take);
      next += 1;
      // (Shown as soon as they can stand and walk, and again now and then.)
      if (next === 8 || next % 12 === 0 || next === takes.length)
        picture.needsUpdate = true;
      return next < takes.length;
    },
    picture,
    row(dance, seconds) {
      const take = known.get(dance);
      if (take?.done !== true) return -1;
      const at = Math.floor(seconds * take.rate) % take.rows;
      return take.from + (at < 0 ? at + take.rows : at);
    },
    secondsOf: (dance) => known.get(dance)?.seconds ?? 1,
    strideOf: (dance) => known.get(dance)?.stride ?? 0,
  };
}

// A body's steps are worked out once, however many crowds it is in.
const made = new Map<PackedPerson, Steps>();
export function stepsOf(person: PackedPerson): Steps {
  const steps = made.get(person) ?? stepsFor(person, vocabulary);
  made.set(person, steps);
  return steps;
}

// Works out more of the steps for up to so many milliseconds (0: one movement); false once every body's are done.
export function readySteps(milliseconds: number, clock: () => number): boolean {
  const until = clock() + milliseconds;
  for (const steps of made.values())
    while (steps.more()) if (clock() >= until) return true;
  return false;
}

// Which of the joints that move each joint of a person goes with: the fingers with their hand, the jaw with the head.
export const danceJoint = (name: string): number => {
  const own = jointNames.indexOf(name);
  if (own >= 0) return own;
  const side = name.includes("L") ? "L" : "R";
  return /^(thumb|index|middle|ring|pinky)/.test(name)
    ? jointNames.indexOf(`wrist${side}`)
    : jointNames.indexOf("head");
};
