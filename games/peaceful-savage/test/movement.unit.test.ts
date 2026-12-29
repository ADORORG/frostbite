import { type Object3D, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { type HeroId, heroIds } from "../src/rules/constants.ts";
import { buildCharacter, type Character } from "../src/view/body/character.ts";
import type { MotionInput } from "../src/view/body/motion.ts";
import { createMover } from "../src/view/body/mover.ts";
import {
  balls,
  blend,
  danceOf,
  gaits,
  type MoveName,
  moveOf,
  newPosture,
  sample,
  waveOf,
} from "../src/view/body/moves.ts";

const characters = new Map<HeroId, Character>();
const personOf = (hero: HeroId): Character => {
  const known = characters.get(hero);
  if (known !== undefined) return known;
  const made = buildCharacter(hero, {
    detail: 0,
    hairAmount: 0.05,
    tone: { fade: { value: 1 }, value: 1 },
  });
  characters.set(hero, made);
  return made;
};
const dt = 1 / 30;
const still: MotionInput = {
  dt,
  expression: "calm",
  ground: () => 0,
  lookAt: null,
  pose: null,
  poseArms: false,
  speed: 0,
  time: 0,
  turn: 0,
};
const jointOf = (one: Character, name: string): Object3D => {
  const found = one.root.getObjectByName(name);
  if (found === undefined) throw new Error(`no ${name}`);
  return found;
};

// Goes straight ahead at a speed for some seconds, and says what each frame looked like.
function going(
  hero: HeroId,
  speed: number,
  seconds: number,
  more: Partial<MotionInput> = {},
) {
  const one = personOf(hero);
  one.place(50, 50, 0);
  one.update(still);
  const seen: Record<"ankleL" | "ankleR" | "toesL" | "toesR", Vector3>[] = [];
  for (let k = 0; k < seconds * 30; k += 1) {
    one.place(0, k * speed * dt, 0);
    one.update({ ...still, speed, time: k * dt, ...more });
    seen.push({
      ankleL: one.joint("ankleL"),
      ankleR: one.joint("ankleR"),
      toesL: one.joint("toesL"),
      toesR: one.joint("toesR"),
    });
  }
  return seen;
}
const names = ["ankleL", "ankleR", "toesL", "toesR"] as const;
const across = (a: Vector3, b: Vector3): number =>
  Math.hypot(a.x - b.x, a.z - b.z);
const walkingPace: Readonly<Record<HeroId, number>> = {
  ali: 2,
  heerah: 1.7,
  kai: 1.9,
  zora: 1.7,
};

describe("the movements people do", () => {
  const everyone: readonly MoveName[] = [
    ...heroIds.flatMap((hero) => [
      ...Object.values(gaits[hero]).filter(
        (name): name is MoveName => typeof name === "string",
      ),
      danceOf[hero],
      waveOf[hero],
    ]),
    "cheer",
    "drums",
    "groove",
    "hop",
    "jacks",
    "laugh",
    "peek",
    "slow",
    "squats",
    "sun",
    "swing",
    "twists",
    "yawn",
  ];

  it("unpacks every one whole: turns that are turns, and rounds that close without a jump", () => {
    for (const name of everyone) {
      const move = moveOf(name);
      expect(move.frames.length).toBeGreaterThan(15);
      expect(move.seconds).toBeGreaterThan(0.6);
      for (const frame of move.frames)
        for (let ball = 0; ball < balls.length; ball += 1)
          expect(
            Math.hypot(...frame.subarray(ball * 4, ball * 4 + 4)),
          ).toBeCloseTo(1, 2);
      if (!move.loop) continue;
      const [first, last] = [move.frames[0], move.frames.at(-1)];
      if (first === undefined || last === undefined) throw new Error(name);
      balls.forEach((ball, k) => {
        const turn = new Quaternion()
          .fromArray(first, k * 4)
          .angleTo(new Quaternion().fromArray(last, k * 4));
        expect(turn, `${name} ${ball}`).toBeLessThan(0.85);
      });
    }
  });

  it("goes round for ever, or ends and stays at its end", () => {
    const [a, b] = [newPosture(), newPosture()];
    const round = moveOf("walkKai");
    sample("walkKai", 0.31, a);
    sample("walkKai", 0.31 + round.seconds * 3, b);
    a.forEach((value, k) => {
      expect(b[k]).toBeCloseTo(value, 2);
    });
    sample("cheer", 99, a);
    expect([...a]).toEqual([...(moveOf("cheer").frames.at(-1) ?? [])]);
    expect(blend(a, b, 0)).toBeUndefined();
    expect([...a]).not.toEqual([...b]);
  });
});

describe("getting about", () => {
  it("keeps a foot planted at every step of a walk, and no foot under the ground", () => {
    for (const hero of heroIds) {
      const seen = going(hero, walkingPace[hero], 4).slice(45);
      let slid = 0;
      const planted = new Set<string>();
      seen.slice(1).forEach((now, k) => {
        const was = seen[k];
        if (was === undefined) return;
        const speeds = names.map((name) => across(now[name], was[name]) / dt);
        const least = Math.min(...speeds);
        planted.add(names[speeds.indexOf(least)]?.slice(-1) ?? "");
        slid += least;
        for (const name of names) expect(now[name].y).toBeGreaterThan(0.002);
      });
      // Something of a foot rests on the ground all the while, but for a heel or a toe rolling over it.
      expect(slid / seen.length, hero).toBeLessThan(walkingPace[hero] * 0.16);
      expect(planted.size, hero).toBe(2);
    }
  });

  it("breaks into a run when they hurry, both feet off the ground at once, and stands again when they stop", () => {
    const lowest = (seen: ReturnType<typeof going>) =>
      seen.map((at) => Math.min(...names.map((name) => at[name].y)));
    for (const hero of heroIds) {
      const flat = Math.min(...lowest(going(hero, 0, 1)));
      const run = lowest(going(hero, walkingPace[hero] * 1.6, 3).slice(45));
      expect(Math.max(...run), hero).toBeGreaterThan(flat + 0.02);
      const walk = lowest(going(hero, walkingPace[hero], 3).slice(45));
      expect(Math.max(...walk), hero).toBeLessThan(Math.max(...run));
    }
    const mover = createMover(gaits.kai, 0.69);
    for (let k = 0; k < 60; k += 1) mover.update(dt, 3, null);
    expect(mover.pace.run).toBeGreaterThan(0.95);
    for (let k = 0; k < 60; k += 1) mover.update(dt, 0, null);
    expect(mover.pace.going).toBeLessThan(0.02);
  });

  it("finds each step of a stair with each foot", () => {
    const stair = (_x: number, z: number): number =>
      Math.max(0, Math.floor(z / 0.3) * 0.16);
    const seen = going("ali", 1.4, 4, { ground: stair }).slice(40);
    const over = seen.map((at) =>
      Math.min(
        at.ankleL.y - stair(0, at.ankleL.z),
        at.ankleR.y - stair(0, at.ankleR.z),
      ),
    );
    // The lower foot is on its step, near enough: neither hanging in the air nor sunk to the shin.
    const mean = over.reduce((sum, value) => sum + value, 0) / over.length;
    expect(mean).toBeGreaterThan(0);
    expect(mean).toBeLessThan(0.2);
    expect(seen.at(-1)?.ankleL.y).toBeGreaterThan(1.5);
  });

  it("is never a statue: standing, the weight shifts while the feet stay where they are", () => {
    for (const hero of heroIds) {
      const one = personOf(hero);
      one.place(0, 0, 0);
      const heads: Vector3[] = [];
      const feet: Vector3[] = [];
      for (let k = 0; k < 300; k += 1) {
        one.update({ ...still, time: k * dt });
        if (k < 90) continue;
        heads.push(one.joint("head"));
        feet.push(one.joint("toesL"));
      }
      const spread = (all: readonly Vector3[]): number =>
        Math.max(...all.map((at) => across(at, all[0] ?? at)));
      expect(spread(heads), hero).toBeGreaterThan(0.02);
      if (hero !== "kai") expect(spread(feet), hero).toBeLessThan(0.05);
    }
  });
});

describe("doing something over it", () => {
  it("comes into a wave and out of it, and from one to another, without a joint ever jumping", () => {
    const one = personOf("zora");
    one.place(0, 0, 0);
    const asked = (k: number): MoveName | null =>
      k < 20 ? null : k < 60 ? "waveZora" : k < 90 ? "danceZora" : null;
    const watched = ["shoulderL", "shoulderR", "hipL", "spine", "head"];
    const was = new Map<string, Quaternion>();
    for (let k = 0; k < 150; k += 1) {
      const name = asked(k);
      one.update({
        ...still,
        moving: name === null ? null : { name },
        time: k * dt,
      });
      for (const joint of watched) {
        const now = jointOf(one, joint).quaternion.clone();
        const before = was.get(joint);
        if (before !== undefined && k > 1)
          expect(now.angleTo(before), `${joint} at ${String(k)}`).toBeLessThan(
            0.75,
          );
        was.set(joint, now);
      }
      if (k === 50) expect(one.doing()).toBe("waveZora");
      if (k === 80) expect(one.doing()).toBe("danceZora");
    }
    expect(one.doing()).toBeNull();
  });

  it("raises a hand in every wave, higher than the elbow it hangs from", () => {
    for (const hero of heroIds) {
      const one = personOf(hero);
      one.place(0, 0, 0);
      let high = -1;
      for (let k = 0; k < 50; k += 1) {
        one.update({ ...still, moving: { name: waveOf[hero] }, time: k * dt });
        for (const side of ["L", "R"] as const)
          high = Math.max(high, one.hand(side).y - one.joint(`elbow${side}`).y);
      }
      expect(high, hero).toBeGreaterThan(one.height * 0.08);
    }
  });

  it("lets a movement end by itself, and lets the legs walk on under one asked for on the way", () => {
    const mover = createMover(gaits.ali, 0.93, 3);
    for (let k = 0; k < 400; k += 1) mover.update(dt, 0, { name: "waveAli" });
    const alone = createMover(gaits.ali, 0.93, 3);
    for (let k = 0; k < 400; k += 1) alone.update(dt, 0, null);
    // The wave is long over: they stand as they would have.
    const [ended, stood] = [
      mover.update(dt, 0, { name: "waveAli" }),
      alone.update(dt, 0, null),
    ];
    expect(ended[40]).toBeCloseTo(stood[40] ?? 0, 3);
    const hips = (moving: MoveName | null): number => {
      const walker = createMover(gaits.ali, 0.93);
      let most = 0;
      for (let k = 0; k < 90; k += 1) {
        const now = walker.update(dt, 2, moving && { name: moving });
        if (k > 45) most = Math.max(most, Math.abs(now[48] ?? 0));
      }
      return most;
    };
    expect(hips("danceAli")).toBeCloseTo(hips(null), 1);
  });

  it("puts every movement down for a picture and takes it up again where it was", () => {
    const mover = createMover(gaits.kai, 0.69, 2);
    for (let k = 0; k < 40; k += 1) mover.update(dt, 0, { name: "groove" });
    const before = [...mover.update(0, 0, { name: "groove" })];
    const again = mover.hold();
    expect(mover.doing()).toBeNull();
    for (let k = 0; k < 40; k += 1) mover.update(dt, 0, null);
    again();
    expect(mover.doing()).toBe("groove");
    const after = [...mover.update(0, 0, { name: "groove" })];
    after.forEach((value, k) => {
      expect(value).toBeCloseTo(before[k] ?? 0, 4);
    });
  });
});
