import { Vector3 } from "three";

import type { Holding } from "./eating.ts";
import type { Eating, Expression } from "./face.ts";
import type { MoveName } from "./moves.ts";
import type { Person } from "./person.ts";
import { both, hand } from "./pose-help.ts";
import type { Pose } from "./rig.ts";

// Everything a person can be doing, told one way: a recorded movement, or a pose with hands brought exactly where they go once the body is
// posed, and what their face does with it. `person.act` plays it.
export interface Doing {
  // Whether the pose wants the arms.
  readonly arms?: boolean;
  after?(one: Person): void;
  readonly expression?: Expression;
  readonly holds?: Holding | null;
  readonly mouth?: Eating;
  readonly moving?: { readonly name: MoveName; readonly pace: number };
  readonly pose?: Pose | null;
  // Eyes shut.
  readonly shut?: boolean;
}

export const being = (expression: Expression = "calm"): Doing => ({
  expression,
});
export const moving = (
  name: MoveName,
  expression: Expression = "smile",
  pace = 1,
): Doing => ({ expression, moving: { name, pace } });

// The body's own ways, as it stands: to its left, up its back, and out from its chest.
function waysOf(one: Person) {
  const left = one.joint("shoulderL").sub(one.joint("shoulderR")).normalize();
  const up = one.joint("neck").sub(one.joint("spine")).normalize();
  up.addScaledVector(left, -up.dot(left)).normalize();
  return { ahead: new Vector3().crossVectors(left, up), left, up };
}

// A place before the body: so far to its left, so far up from the middle of the chest (both of its height), so far out from it (metres).
export function before(
  one: Person,
  left: number,
  up: number,
  out: number,
): Vector3 {
  const ways = waysOf(one);
  return one
    .joint("chest")
    .addScaledVector(ways.left, left * one.height)
    .addScaledVector(ways.up, up * one.height)
    .addScaledVector(ways.ahead, out);
}
const elbowsOut = (one: Person, side: "L" | "R", drop = 1, out = 0.7) =>
  waysOf(one)
    .left.multiplyScalar(side === "L" ? out : -out)
    .add(new Vector3(0, -drop, 0));

// Clapping: the palms meet on the beat and spring apart, quicker together than apart.
export function clapping(time: number): Doing {
  const beat = (time * 1.9) % 1;
  const gap = 0.014 + 0.075 * Math.sin(Math.PI * beat) ** 0.7;
  return {
    after(one) {
      const high = 0.03 + 0.014 * Math.sin(time * 1.4);
      const out = one.front.heart + one.height * 0.1;
      for (const side of ["L", "R"] as const)
        one.reach(
          side,
          before(one, side === "L" ? gap : -gap, high, out),
          elbowsOut(one, side, 1, 0.3),
        );
    },
    arms: true,
    expression: "smile",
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

// Hands that go along with what is being said: small, before the belly, one opening on a word now and then as the other rests, and never
// the same twice running.
export function speaking(
  time: number,
  expression: Expression = "smile",
): Doing {
  const swell = (rate: number, off: number): number =>
    (0.5 +
      0.5 * Math.sin(time * rate + off + 1.3 * Math.sin(time * 0.7 + off))) **
    1.6;
  const much = { L: swell(1.5, 0.4) * 0.6, R: swell(2.1, 2.2) };
  const arm = (side: "L" | "R"): Pose => ({
    [`arm.front${side}`]: 0.2,
    [`elbow${side}`]: 1.6,
    // The palm looks in at the belly, and turns up as it opens.
    [`fore.twist${side}`]: 0.1 + 1.25 * much[side],
    [`index${side}`]: 0.34 - 0.22 * much[side],
    [`middle${side}`]: 0.44 - 0.24 * much[side],
    [`pinky${side}`]: 0.56 - 0.2 * much[side],
    [`ring${side}`]: 0.52 - 0.24 * much[side],
    [`spread${side}`]: 0.12 * much[side],
    [`thumb${side}`]: 0.2,
    [`wrist.bend${side}`]: -0.1 - 0.35 * much[side],
  });
  return {
    after(one) {
      for (const side of ["L", "R"] as const) {
        const s = side === "L" ? 1 : -1;
        const open = much[side];
        one.reach(
          side,
          before(
            one,
            s * (0.035 + 0.075 * open),
            -0.055 + 0.05 * open + (side === "L" ? 0 : 0.016),
            one.front.belly + one.height * (0.035 + 0.06 * open),
          ),
          elbowsOut(one, side, 1, 0.45),
        );
      }
    },
    arms: true,
    expression,
    pose: {
      ...arm("L"),
      ...arm("R"),
      "head.nod": 0.05 * Math.sin(time * 3.1),
      "head.tilt": 0.05 * Math.sin(time * 1.3),
    },
  };
}

// Sat on something `high` off the ground (metres), hands on their knees; `along` 0 to 1 is how far down onto it they are.
export function seated(one: Person, high: number, along = 1): Doing {
  return {
    arms: true,
    expression: "calm",
    pose: {
      ...both({
        ...hand(0.35),
        "arm.front": 0.55 * along,
        "arm.side": 0.12,
        elbow: 0.75 * along,
        "fore.twist": -0.2,
        knee: 1.5 * along,
        "leg.front": 1.5 * along,
        "leg.side": 0.12,
      }),
      "hips.drop": (high + 0.07 - one.legs) * along,
      "spine.bend": 0.12 * Math.sin(Math.PI * along),
    },
  };
}

// Reading something small in the right hand: the elbow in, the hand before the chest, the head down to it (the eyes more than the neck).
export function reading(time: number): Doing {
  const swipe = Math.max(0, Math.sin(time * 1.7)) ** 8;
  return {
    after(one) {
      one.reach(
        "R",
        before(one, -0.03, 0.0, one.front.heart + one.height * 0.13),
        elbowsOut(one, "R", 1, 0.25),
      );
    },
    arms: true,
    expression: "calm",
    pose: {
      "arm.frontR": 0.45,
      elbowR: 1.75,
      "fore.twistR": 1.0,
      "head.nod": 0.3,
      indexR: 0.45,
      middleR: 0.55,
      pinkyR: 0.7,
      ringR: 0.62,
      thumbR: 0.25 + swipe * 0.5,
      "wrist.bendR": -0.15,
    },
  };
}
