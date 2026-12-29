import {
  DataTexture,
  DataUtils,
  HalfFloatType,
  Matrix4,
  RGBAFormat,
  Vector3,
} from "three";

import type { HeroId } from "../../rules/constants.ts";
import { createFeet } from "../body/feet.ts";
import { both, hand } from "../body/keys.ts";
import {
  balls,
  hinges,
  type MoveName,
  moveOf,
  newPosture,
  sample,
} from "../body/moves.ts";
import { bindingsOf, type PackedPerson, people } from "../body/people.ts";
import { applyPose, buildRig, type Pose } from "../body/rig.ts";
import { wear } from "../body/wear.ts";

// How the ancestors dance. A whole company of them is drawn at once, so none has a skeleton of its own: every step of every dance is worked
// out beforehand on the body it belongs to, thirty to the second, and laid in a picture (a row for each moment, three points across for each
// joint), and each dancer only says which row they are in (`spirits.ts`).
export const dances = [
  "answer",
  "danceAli",
  "drums",
  "groove",
  "praise",
  "stamp",
  "swing",
  "whirl",
] as const satisfies readonly MoveName[];
// What they do besides: stand and greet, a palm raised.
export type Dance = (typeof dances)[number] | "greet";

const rate = 30;
export const jointNames: readonly string[] = [...balls, ...hinges];

interface Take {
  readonly from: number;
  readonly rows: number;
}
export interface Steps {
  readonly picture: DataTexture;
  // Where each joint is on the body as it was made, for it to turn about.
  readonly pivots: readonly Vector3[];
  // The row for so many seconds into a dance, which goes round for ever.
  row(dance: Dance, seconds: number): number;
  // Which way their hips face so many seconds into a dance, in radians, counted on past a whole turn, so it never jumps.
  facing(dance: Dance, seconds: number): number;
}
// From one way of facing to another, the short way round.
const shortWay = (from: number, to: number): number =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));

const open: Pose = both({ ...hand(0.05, 0.1), spread: 0.35 });
const greeting: Pose = {
  ...open,
  "arm.frontL": 0.35,
  "arm.sideL": 0.42,
  elbowL: 0.6,
  "fore.twistL": -0.9,
  "arm.frontR": 0.7,
  "arm.sideR": 0.75,
  elbowR: 1.75,
  "fore.twistR": -1.1,
  "head.nod": 0.06,
};
const takes: Readonly<
  Record<Dance, { readonly move: MoveName; readonly pose: Pose }>
> = {
  answer: { move: "answer", pose: open },
  danceAli: { move: "danceAli", pose: open },
  drums: { move: "drums", pose: open },
  greet: { move: "standKai", pose: greeting },
  groove: { move: "groove", pose: open },
  praise: { move: "praise", pose: open },
  stamp: { move: "stamp", pose: open },
  swing: { move: "swing", pose: open },
  whirl: { move: "whirl", pose: open },
};
export const danceLasts = (dance: Dance): number =>
  moveOf(takes[dance].move).seconds;

function worked(person: PackedPerson): Steps {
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
  const names = [...dances, "greet"] as const;
  const known = new Map<Dance, Take>();
  let rows = 0;
  for (const name of names) {
    const count = Math.round(danceLasts(name) * rate);
    known.set(name, { from: rows, rows: count });
    rows += count;
  }
  const across = joints.length * 3;
  const points = new Uint16Array(across * rows * 4);
  const faces = new Float32Array(rows);
  const posture = newPosture();
  const matrix = new Matrix4();
  for (const name of names) {
    const { move, pose } = takes[name];
    const take = known.get(name);
    if (take === undefined) continue;
    const feet = createFeet(rig);
    const arms = name === "greet" ? 1 : 0;
    // A few steps before the first, for the feet to find the ground.
    for (let k = -8; k < take.rows; k += 1) {
      const seconds = ((k + take.rows) % take.rows) / rate;
      sample(move, seconds, posture);
      applyPose(rig, pose);
      wear(
        rig,
        posture,
        { armL: arms, armR: arms, legs: 0, look: 0 },
        legLength,
        0.08,
      );
      feet({ drop: 0, dt: 1 / rate, ground: () => 0, own: 0, posture });
      if (k < 0) continue;
      rig.root.updateMatrixWorld(true);
      const hips = rig.joint("pelvis").matrixWorld.elements;
      const faced = Math.atan2(hips[8] ?? 0, hips[10] ?? 1);
      const before = k === 0 ? 0 : (faces[take.from + k - 1] ?? 0);
      faces[take.from + k] = before + shortWay(before, faced);
      joints.forEach(({ joint, toJoint }, at) => {
        const { elements } = matrix.multiplyMatrices(
          joint.matrixWorld,
          toJoint,
        );
        const to = ((take.from + k) * across + at * 3) * 4;
        for (let line = 0; line < 3; line += 1)
          for (let c = 0; c < 4; c += 1)
            points[to + line * 4 + c] = DataUtils.toHalfFloat(
              elements[c * 4 + line] ?? 0,
            );
      });
    }
  }
  const picture = new DataTexture(
    points,
    across,
    rows,
    RGBAFormat,
    HalfFloatType,
  );
  picture.needsUpdate = true;
  const row = (dance: Dance, seconds: number): number => {
    const take = known.get(dance);
    if (take === undefined) return 0;
    const at = Math.floor(seconds * rate) % take.rows;
    return take.from + (at < 0 ? at + take.rows : at);
  };
  return {
    facing(dance, seconds) {
      const take = known.get(dance);
      if (take === undefined) return 0;
      const first = faces[take.from] ?? 0;
      const last = faces[take.from + take.rows - 1] ?? 0;
      // How far round they have come each time the dance begins again.
      const round = last + shortWay(last, first) - first;
      const times = Math.floor(Math.floor(seconds * rate) / take.rows);
      return (faces[row(dance, seconds)] ?? 0) + times * round;
    },
    picture,
    pivots: joints.map(({ toJoint }) =>
      new Vector3().setFromMatrixPosition(toJoint.clone().invert()),
    ),
    row,
  };
}

const kept = new Map<HeroId, Steps>();
export function stepsOf(hero: HeroId): Steps {
  const made = kept.get(hero) ?? worked(people[hero]);
  kept.set(hero, made);
  return made;
}

// Which of the joints that dance each joint of a person goes with: the fingers with their hand, the jaw with the head.
export const danceJoint = (name: string): number => {
  const own = jointNames.indexOf(name);
  if (own >= 0) return own;
  const side = name.includes("L") ? "L" : "R";
  return /^(thumb|index|middle|ring|pinky)/.test(name)
    ? jointNames.indexOf(`wrist${side}`)
    : jointNames.indexOf("head");
};
