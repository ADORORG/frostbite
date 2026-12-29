import type { Act } from "./body/animate.ts";

// Nine things the player's wrestler gets up to when left standing, one after another with a rest between, never the same two running: a
// long stretch; a flurry at nobody; a boot to tie; muscles to admire; a message; a solo on a guitar that is not there; bouncing on their
// toes; a neck to roll and knuckles to crack; and a look at a watch, to see whether it is time yet. Any of it ends the moment they move.

interface Key {
  readonly pose: string;
  // How long until it is reached, and how long it is then held (seconds).
  readonly in: number;
  readonly hold: number;
}
const key = (pose: string, reach: number, hold = 0): Key => ({
  hold,
  in: reach,
  pose,
});

export interface Idle {
  readonly name: string;
  readonly keys: readonly Key[];
  readonly face: Act["face"];
  // How high they bounce as they do it (metres).
  readonly bounce?: number;
}

const strum: readonly Key[] = [0, 1, 2, 3, 4, 5].map((n) =>
  key(n % 2 === 0 ? "strumDown" : "strumUp", 0.17, n === 5 ? 0.1 : 0),
);

export const idles: readonly Idle[] = [
  {
    face: "strain",
    keys: [key("danceUp", 0.8, 1.1), key("danceBow", 0.9, 0.9)],
    name: "stretch",
  },
  {
    face: "fierce",
    keys: [
      key("stance", 0.35, 0.25),
      key("punchWind", 0.16),
      key("punchHit", 0.1, 0.1),
      key("stance", 0.18, 0.1),
      key("chopWind", 0.18),
      key("chopHit", 0.1, 0.12),
      key("punchWind", 0.16),
      key("punchHit", 0.1, 0.12),
      key("stance", 0.25, 0.5),
    ],
    name: "shadow boxing",
  },
  { face: "focus", keys: [key("laces", 0.6, 2.2)], name: "a boot to tie" },
  {
    face: "proud",
    keys: [key("flex", 0.45, 1), key("belt", 0.4, 0.8), key("flex", 0.4, 0.7)],
    name: "muscles",
  },
  { face: "calm", keys: [key("phone", 0.5, 2.8)], name: "a message" },
  {
    face: "yell",
    keys: [
      key("strumUp", 0.35, 0.2),
      ...strum,
      ...strum,
      key("cheer", 0.3, 0.8),
    ],
    name: "air guitar",
  },
  {
    bounce: 0.09,
    face: "focus",
    keys: [key("stance", 0.3, 2.6)],
    name: "on their toes",
  },
  {
    face: "calm",
    keys: [
      key("neckLeft", 0.5, 0.35),
      key("neckRight", 0.6, 0.35),
      key("knuckles", 0.5, 0.9),
    ],
    name: "neck and knuckles",
  },
  {
    face: "yell",
    keys: [key("watch", 0.45, 1.2), key("point", 0.25, 0.9)],
    name: "is it time?",
  },
];

// Left alone this long, they start; and rest this long after each (seconds).
export const restsFor = 3.6;
const settles = 0.5;
const lengthOf = ({ keys }: Idle): number =>
  keys.reduce((sum, one) => sum + one.in + one.hold, 0) + settles;
const round = idles.reduce((sum, one) => sum + restsFor + lengthOf(one), 0);

// What somebody (by number) is up to, `alone` seconds after they were last told to do anything; null while they only stand.
export function idleAt(who: number, alone: number): Act | null {
  let left = alone % round;
  for (let n = 0; n < idles.length; n += 1) {
    // (Each starts somewhere of their own in the nine, and goes round by fours, so that no two are ever next to each other twice.)
    const idle = idles[(who + n * 4) % idles.length];
    if (idle === undefined) return null;
    left -= restsFor;
    if (left < 0) return null;
    const long = lengthOf(idle);
    if (left >= long) {
      left -= long;
      continue;
    }
    let from = "stand";
    for (const one of [...idle.keys, key("stand", settles)]) {
      if (left < one.in + one.hold) {
        const t = Math.min(1, left / one.in);
        const lift =
          idle.bounce === undefined
            ? {}
            : { lift: Math.abs(Math.sin(alone * 8.5)) * idle.bounce };
        return {
          ...lift,
          ...(idle.face === undefined ? {} : { face: idle.face }),
          mix: t * t * (3 - 2 * t),
          next: one.pose,
          pose: from,
          snap: 2.4,
        };
      }
      left -= one.in + one.hold;
      from = one.pose;
    }
  }
  return null;
}
