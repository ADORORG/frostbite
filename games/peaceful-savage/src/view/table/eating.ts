import { Vector3 } from "three";

import type { Acting } from "../acting.ts";
import type { Character } from "../body/character.ts";
import { smooth } from "../body/profile.ts";
import type { Pose } from "../body/rig.ts";

// One person eating or drinking: a hand goes out for it, brings it back, and up to the mouth, bite by bite or sip by sip, with a chew
// between, until it is gone. It keeps a hand busy and no more: they can walk about with it.
export type Snack = "apple" | "carrot" | "drink" | "pancake" | "toast";
export type Drink = "berry" | "orange" | "water";

// What is in the right hand, and how much of it is left (1 whole, 0 gone).
export interface Holding {
  readonly drink: Drink | null;
  readonly left: number;
  // How big it is seen (1, but for a glass as it is put away).
  readonly size: number;
  readonly what: Snack;
}

interface Way {
  // Where the hand has hold of it: out from the palm, along the fingers (in lengths of the hand), and toward the thumb (metres).
  readonly along: number;
  readonly curl: number;
  // How it is held, and so which side of the hand comes to the mouth: in a fist (the thumb's), in the palm, or between finger and thumb.
  readonly hold: "fist" | "palm" | "pinch";
  readonly out: number;
  readonly shift: number;
  readonly thumb: number;
  // From its middle to where it is bitten, after so many bites.
  readonly tip: (bites: number) => number;
}

export const ways: Readonly<Record<Snack, Way>> = {
  apple: {
    along: 0.56,
    curl: 0.72,
    out: 0.052,
    hold: "palm",
    shift: 0,
    thumb: 0.45,
    tip: (bites) => 0.034 - bites * 0.004,
  },
  carrot: {
    along: 0.5,
    curl: 1.28,
    out: 0.026,
    hold: "fist",
    shift: 0.03,
    thumb: 0.85,
    tip: (bites) => 0.082 - bites * 0.026,
  },
  drink: {
    along: 0.5,
    curl: 0.98,
    out: 0.045,
    hold: "fist",
    shift: -0.055,
    thumb: 0.6,
    tip: () => 0.115,
  },
  pancake: {
    along: 0.98,
    curl: 0.34,
    hold: "pinch",
    out: 0.03,
    shift: 0.042,
    thumb: 0.42,
    tip: (bites) => 0.032 - bites * 0.008,
  },
  toast: {
    along: 1.02,
    curl: 0.3,
    hold: "pinch",
    out: 0.03,
    shift: 0.042,
    thumb: 0.4,
    tip: (bites) => 0.044 - bites * 0.009,
  },
};

// How long the hand takes to go out for it and bring it back; how long one bite or sip takes, and how many there are.
export const taking = 1.3;
export const turn = { bite: 2.3, sip: 2.7 } as const;
export const turns = { bite: 4, sip: 3 } as const;
const parting = 0.7;
export const kindOf = (what: Snack) => (what === "drink" ? "sip" : "bite");
export const mealLasts = (what: Snack): number =>
  taking + turn[kindOf(what)] * turns[kindOf(what)] + parting;

export interface Meal {
  readonly drink: Drink | null;
  // Where it is taken from.
  readonly from: Vector3;
  readonly what: Snack;
}

const hand = (way: Way): Pose => ({
  "arm.frontR": 0.55,
  "arm.sideR": 0.1,
  elbowR: 1.5,
  indexR: way.curl * 0.92,
  middleR: way.curl,
  pinkyR: way.curl * 1.08,
  ringR: way.curl * 1.04,
  spreadR: 0.05,
  "thumb.inR": 0,
  thumbR: way.thumb,
});

const up = new Vector3(0, 1, 0);

// One of them at a meal, `since` seconds after it began: null once it is over.
export function eating(meal: Meal, since: number): Acting | null {
  const { what } = meal;
  if (since < 0 || since > mealLasts(what)) return null;
  const way = ways[what];
  const kind = kindOf(what);
  const at = Math.max(0, since - taking);
  const round = Math.min(turns[kind] - 1, Math.floor(at / turn[kind]));
  const over = at >= turn[kind] * turns[kind];
  const within = over ? 1 : (at / turn[kind]) % 1;
  const last = round === turns[kind] - 1;
  const sip = kind === "sip";
  const [closes, leaves] = sip ? [0.28, 0.66] : [0.27, 0.36];
  // How far it is up at the mouth, how far the teeth have closed on it, and how much has gone.
  const raised =
    since < taking
      ? 0
      : smooth(0.02, closes - 0.04, within) *
        (1 - smooth(leaves, leaves + 0.2, within));
  const done =
    round + (over ? 1 : smooth(closes, sip ? leaves : closes, within));
  const bites = Math.min(3, Math.floor(done + 1e-3));
  const out = smooth(0, 0.5, since) * (1 - smooth(0.7, taking, since));
  const gone = !sip && last && (over || within > closes + 0.02);
  const away = sip
    ? smooth(0, parting * 0.7, since - taking - turn.sip * turns.sip)
    : 0;
  const opens = sip
    ? 0
    : smooth(closes - 0.13, closes - 0.05, within) *
      (1 - smooth(closes, closes + 0.05, within));
  const chewing = !sip && !over && since > taking && within > closes + 0.06;
  return {
    after(one) {
      if (gone) return;
      bring(one, meal, way, { bites, done, out, raised });
    },
    arms: true,
    expression: over || (last && within > 0.5) ? "smile" : "calm",
    holds:
      gone || since < 0.5 || away >= 1
        ? null
        : {
            drink: meal.drink,
            left: sip ? 1 - done / turns.sip : 1 - bites / 4,
            size: 1 - away,
            what,
          },
    mouth: { chews: chewing ? 1 : 0, opens },
    pose: gone
      ? { "head.nod": 0.03 }
      : { ...hand(way), "head.nod": sip ? -0.2 * raised : 0.1 * raised },
  };
}

interface Bringing {
  readonly bites: number;
  readonly done: number;
  readonly out: number;
  readonly raised: number;
}

// Where a thing is in the right hand, whose thumb is on its -x.
export const heldBy = (way: Way, palm: number): Vector3 =>
  new Vector3(-way.shift, -way.along * palm, way.out);

// The hand itself: from before the chest, out to where the thing is taken from, or up to the lips, turned as each asks.
function bring(
  one: Character,
  meal: Meal,
  way: Way,
  { bites, done, out, raised }: Bringing,
): void {
  const lips = one.lips();
  const { ahead } = lips;
  const level = ahead.clone().setY(0).normalize();
  const left = new Vector3().crossVectors(up, level);
  const { height: tall } = one;
  const rest = one
    .joint("chest")
    .addScaledVector(up, 0.03 * tall)
    .addScaledVector(level, 0.185 * tall)
    .addScaledVector(left, -0.055 * tall);
  // At the lips: a glass tips further the emptier it is; what is bitten points in at the mouth.
  const tip = way.tip(bites);
  const lean =
    meal.what === "drink" ? 0.5 + Math.min(1, done / turns.sip) * 0.8 : 1.12;
  const thumb = up
    .clone()
    .multiplyScalar(Math.cos(lean))
    .addScaledVector(level, -Math.sin(lean));
  const palm = level
    .clone()
    .negate()
    .addScaledVector(up, 0.12)
    .addScaledVector(left, 0.12)
    .normalize();
  const tips = level.clone().negate().addScaledVector(up, 0.42).normalize();
  const facing = { fist: thumb, palm, pinch: tips }[way.hold];
  const there = lips.at.clone().addScaledVector(facing, -tip);
  if (meal.what === "drink") {
    // The near side of the rim, on the lower lip.
    const near = level.clone().negate();
    near.addScaledVector(thumb, -near.dot(thumb)).normalize();
    there.addScaledVector(near, -0.034).addScaledVector(up, -0.004);
  }
  const resting = {
    fist: up.clone().addScaledVector(level, 0.12),
    palm: left
      .clone()
      .multiplyScalar(0.75)
      .addScaledVector(up, 0.55)
      .addScaledVector(level, -0.35),
    pinch: left.clone().addScaledVector(up, 0.5).addScaledVector(level, 0.3),
  }[way.hold];
  const at = rest
    .clone()
    .lerp(there, raised)
    .addScaledVector(level, Math.sin(Math.PI * raised) * 0.05);
  at.lerp(meal.from, out);
  const toward = resting.normalize().lerp(facing, raised);
  const pole = up
    .clone()
    .multiplyScalar(-1)
    .addScaledVector(left, -0.55 - 0.25 * raised);
  one.grasp("R", {
    at,
    held: heldBy(way, one.palm),
    pole,
    ...(way.hold === "palm"
      ? { palm: toward }
      : way.hold === "fist"
        ? { thumb: toward }
        : { fingers: toward }),
  });
}
