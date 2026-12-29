import { Vector3 } from "three";

import type { HeroId } from "../../rules/constants.ts";
import type { Character } from "./character.ts";
import { both, hand } from "./keys.ts";
import type { Pose } from "./rig.ts";

// The quiet things people do that nobody recorded, made for each body: clapping, singing with a hand on the heart, sitting cross-legged
// with the eyes shut, a hand on the heart and one on the belly to feel the breath, and the breath that goes up and down the fingers of a
// hand. A pose, and hands brought exactly where they go once the body is posed.
export interface Quiet {
  after?(one: Character): void;
  readonly pose: Pose;
}

// One breath, in and out, over eight seconds (0 is empty, 1 is full): a little longer going out than coming in.
export const breathAt = (time: number): number => {
  const t = (time / 8) % 1;
  return t < 0.42
    ? 0.5 - 0.5 * Math.cos((t / 0.42) * Math.PI)
    : 0.5 + 0.5 * Math.cos(((t - 0.42) / 0.58) * Math.PI);
};

// The body's own ways, as it stands: to its left, up its back, and out from its chest.
function waysOf(one: Character) {
  const left = one.joint("shoulderL").sub(one.joint("shoulderR")).normalize();
  const up = one.joint("neck").sub(one.joint("spine")).normalize();
  up.addScaledVector(left, -up.dot(left)).normalize();
  return { ahead: new Vector3().crossVectors(left, up), left, up };
}

// How far the front of each stands out from the middle of their back, at the heart and at the belly.
const front: Readonly<Record<HeroId, readonly [number, number]>> = {
  ali: [0.17, 0.17],
  heerah: [0.2, 0.15],
  kai: [0.13, 0.14],
  zora: [0.12, 0.13],
};

// A place on the front of the body: so far to its left, so far up from the middle of the chest, so far out from it (all of its height).
function on(one: Character, left: number, up: number, out: number): Vector3 {
  const ways = waysOf(one);
  return one
    .joint("chest")
    .addScaledVector(ways.left, left * one.height)
    .addScaledVector(ways.up, up * one.height)
    .addScaledVector(ways.ahead, out);
}
const elbowsOut = (
  one: Character,
  side: "L" | "R",
  drop = 1,
  out = 0.7,
): Vector3 =>
  waysOf(one)
    .left.multiplyScalar(side === "L" ? out : -out)
    .add(new Vector3(0, -drop, 0));

// Clapping: the palms meet on the beat and spring apart, quicker together than apart.
export function clapping(time: number): Quiet {
  const beat = (time * 1.9) % 1;
  const gap = 0.014 + 0.075 * Math.sin(Math.PI * beat) ** 0.7;
  return {
    after(one) {
      const high = 0.03 + 0.014 * Math.sin(time * 1.4);
      const out = front[one.hero][0] + one.height * 0.1;
      for (const side of ["L", "R"] as const)
        one.reach(
          side,
          on(one, side === "L" ? gap : -gap, high, out),
          elbowsOut(one, side, 1, 0.3),
        );
    },
    pose: {
      ...both({
        ...hand(0.06, 0.1),
        "arm.front": 0.5,
        elbow: 1.6,
        "fore.twist": 0.05,
        "thumb.in": 0.6,
        "wrist.bend": -0.25,
      }),
      "head.nod": 0.04 * Math.sin(time * 1.9 * Math.PI * 2),
      "head.tilt": 0.09 * Math.sin(time * 0.95 * Math.PI),
      "spine.side": 0.05 * Math.sin(time * 0.95 * Math.PI),
    },
  };
}

// Singing: a hand on the heart, the other opening out to whoever is listening, swaying with it.
export function singing(time: number): Quiet {
  const sway = Math.sin(time * 1.35);
  const open = 0.5 + 0.5 * Math.sin(time * 0.9 - 0.8);
  return {
    after(one) {
      one.reach(
        "R",
        on(one, -0.035, 0.085, front[one.hero][0] + one.height * 0.012),
        elbowsOut(one, "R", 0.8),
      );
    },
    pose: {
      ...hearts("R"),
      "arm.frontL": 0.35 + open * 0.55,
      "arm.sideL": 0.35 + open * 0.75,
      elbowL: 1.25 - open * 0.75,
      "fore.twistL": -0.9 * open - 0.2,
      indexL: 0.15,
      middleL: 0.22,
      pinkyL: 0.4,
      ringL: 0.32,
      "thumb.inL": 0.3,
      thumbL: 0.2,
      "chest.bend": -0.08 - open * 0.06,
      "head.nod": -0.1 - open * 0.12,
      "head.tilt": sway * 0.12,
      "hips.sway": sway * 0.03,
      "spine.side": sway * 0.07,
    },
  };
}

// A flat hand laid on the front of the body.
const hearts = (side: "L" | "R"): Pose => ({
  [`arm.front${side}`]: 0.5,
  [`arm.twist${side}`]: -0.7,
  [`elbow${side}`]: 1.8,
  [`fore.twist${side}`]: 0.35,
  [`index${side}`]: 0.22,
  [`middle${side}`]: 0.2,
  [`ring${side}`]: 0.22,
  [`pinky${side}`]: 0.26,
  [`thumb${side}`]: 0.1,
  [`thumb.in${side}`]: 0.4,
  [`wrist.bend${side}`]: 0.05,
});

// One hand on the heart and one on the belly, eyes shut, feeling the breath lift them.
export function feeling(time: number): Quiet {
  const breath = breathAt(time);
  return {
    after(one) {
      const [heart, belly] = front[one.hero];
      const lift = one.height * (0.018 + breath * 0.008);
      one.reach(
        "R",
        on(one, -0.035, 0.085, heart + lift),
        elbowsOut(one, "R", 0.8),
      );
      one.reach(
        "L",
        on(one, 0.045, -0.035, belly + lift),
        elbowsOut(one, "L", 0.8),
      );
    },
    pose: {
      ...hearts("L"),
      ...hearts("R"),
      "chest.bend": -0.09 * breath,
      clavicleL: 0.14 * breath,
      clavicleR: 0.14 * breath,
      "head.nod": 0.12 - breath * 0.2,
    },
  };
}

// Sitting on the ground, legs crossed, hands open on the knees, a finger to each thumb, breathing.
export function sitting(time: number, legs: number): Quiet {
  const breath = breathAt(time);
  return {
    after(one) {
      const { ahead } = waysOf(one);
      for (const side of ["L", "R"] as const)
        one.reach(
          side,
          one
            .joint(`knee${side}`)
            .lerp(one.joint(`hip${side}`), 0.3)
            .add(new Vector3(0, one.height * 0.096, 0))
            .addScaledVector(ahead, -one.height * 0.01),
          elbowsOut(one, side, 1.4),
        );
    },
    pose: {
      ...both({
        "arm.front": 0.5,
        "arm.side": 0.25,
        clavicle: 0.12 * breath,
        elbow: 0.7,
        "fore.twist": -1.35,
        "wrist.bend": 0.55,
        index: 0.85,
        middle: 0.18,
        pinky: 0.3,
        ring: 0.22,
        thumb: 0.75,
        "leg.front": 1.68,
        "leg.side": 0.94,
        "leg.twist": 1.46,
        knee: 2.48,
        ankle: -0.45,
      }),
      // One foot before the other.
      "leg.frontL": 1.74,
      kneeL: 2.26,
      "chest.bend": -0.07 * breath,
      "head.nod": 0.06 - 0.1 * breath,
      "hips.drop": -legs * 0.84,
      "spine.bend": 0.04,
    },
  };
}

// The breath that goes up and down the fingers: one hand held open like a star, a finger of the other going slowly up each finger of it on
// the breath in and down it on the breath out.
const along = ["thumb", "index", "middle", "ring", "pinky"] as const;
export function tracing(time: number): Quiet {
  const each = 3.2;
  const finger = along[Math.floor(time / each) % along.length] ?? "index";
  const within = (time / each) % 1;
  const up = 0.5 - 0.5 * Math.cos(within * Math.PI * 2);
  return {
    after(one) {
      one.reach(
        "L",
        on(one, 0.07, 0.075, front[one.hero][0] + one.height * 0.09),
        elbowsOut(one, "L", 1, 0.15),
      );
      // The tip of the finger goes to the side of the other hand's; the wrist follows wherever that puts it.
      const base = one.joint(`${finger}L1`);
      const tip = one.joint(`${finger}L3`);
      const { left } = waysOf(one);
      const aim = base.lerp(
        tip.addScaledVector(tip.clone().sub(base), 0.35),
        up,
      );
      aim.addScaledVector(left, (within < 0.5 ? -1 : 1) * one.height * 0.006);
      for (let pass = 0; pass < 2; pass += 1) {
        const point = one.joint("indexR3");
        point.addScaledVector(point.clone().sub(one.joint("indexR2")), 0.8);
        one.reach("R", one.hand("R").add(aim).sub(point), elbowsOut(one, "R"));
      }
    },
    pose: {
      "arm.frontL": 0.6,
      elbowL: 2.0,
      "fore.twistL": 0.55,
      indexL: 0,
      middleL: 0,
      pinkyL: 0,
      ringL: 0,
      spreadL: 0.5,
      thumbL: -0.2,
      "wrist.bendL": -0.1,
      "arm.frontR": 0.7,
      "arm.twistR": -0.6,
      elbowR: 1.7,
      "fore.twistR": 0.8,
      indexR: 0.05,
      middleR: 1.3,
      pinkyR: 1.4,
      ringR: 1.4,
      thumbR: 0.9,
      "chest.bend": -0.05 * up,
      "head.nod": 0.22,
      "head.turn": 0.12,
    },
  };
}
