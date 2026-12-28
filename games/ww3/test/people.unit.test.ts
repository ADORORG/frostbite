import { SkinnedMesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import {
  being,
  clapping,
  type Doing,
  moving,
  reading,
  seated,
  speaking,
} from "../src/view/people/doing.ts";
import { eating, mealLasts, type Snack } from "../src/view/people/eating.ts";
import { bodies, bodyNames, looks } from "../src/view/people/everyone.ts";
import moves from "../src/view/people/data/moves.json" with { type: "json" };
import { isMove } from "../src/view/people/moves.ts";
import { createPerson, type Person } from "../src/view/people/person.ts";

// The four whole people: made to their own measure, they carry their necks and heads as people do whatever they are doing, keep a foot
// that is down where it came down, bring what they eat to their mouths, and are quit of cleanly.

const moveNames = Object.keys(moves.moves).filter(isMove);
const lean = { detail: 0, hairAmount: 0.06 } as const;
const nova = createPerson(bodies.nova, looks.nova, lean);
// Does something for so many seconds, and calls `each` after every frame.
function play(
  person: Person,
  doing: (t: number) => Doing | null,
  seconds: number,
  each: (t: number) => void = () => undefined,
  speed = 0,
): void {
  for (let frame = 1; frame <= seconds * 30; frame += 1) {
    const t = frame / 30;
    person.act(doing(t), { dt: 1 / 30, speed, time: t });
    each(t);
  }
}
// How far a line between two joints is from upright (radians).
const from = (person: Person, low: string, high: string): number =>
  person
    .joint(high)
    .sub(person.joint(low))
    .angleTo(new Vector3(0, 1, 0));

describe("the people of the town", () => {
  it("are four, each to their own measure, with a hairstyle of their own and a jacket only on those who wear one", () => {
    const made = bodyNames.map((name) =>
      createPerson(bodies[name], looks[name], lean),
    );
    expect(new Set(made.map(({ height }) => height.toFixed(3))).size).toBe(4);
    made.forEach((one, at) => {
      const name = bodyNames[at] ?? "nova";
      const parts: string[] = [];
      one.root.traverse((part) => {
        if (part instanceof SkinnedMesh) parts.push(part.name);
      });
      expect(parts).toContain("face");
      expect(parts.includes("jacket")).toBe(looks[name].jacket === true);
      expect(one.front.belly).toBeGreaterThan(0.08);
      one.thinHair(0.5);
      one.talk(1);
      play(one, () => being("smile"), 0.3);
      one.dispose();
      expect(one.root.parent).toBeNull();
    });
    expect(new Set(bodyNames.map((name) => looks[name].hair.style)).size).toBe(
      4,
    );
  });

  it("can wear a whole cloud of hair, kept off the face", () => {
    const one = createPerson(
      bodies.dex,
      { ...looks.dex, hair: { colour: "#2a1710", size: 1.1, style: "cloud" } },
      { detail: 1, hairAmount: 0.2, tone: { fade: { value: 1 } } },
    );
    play(one, () => being("calm"), 0.2);
    expect(one.lips().at.y).toBeGreaterThan(one.joint("neck").y - 0.1);
    one.dispose();
  });

  it("hold their necks and heads as people do, in every movement there is", () => {
    for (const name of moveNames) {
      let worst = 0;
      play(
        nova,
        () => moving(name),
        2.4,
        (t) => {
          if (t > 0.6) worst = Math.max(worst, from(nova, "neck", "head"));
        },
      );
      expect(worst, name).toBeLessThan(0.95);
    }
    expect(moveNames.length).toBeGreaterThan(20);
    expect(isMove("nothing of the kind")).toBe(false);
  });

  it("plays a movement once through and lets go of it, and blends from one to the next", () => {
    play(nova, () => being(), 1);
    expect(nova.doing()).toBeNull();
    play(nova, () => moving("hop"), 0.2);
    expect(nova.doing()).toBe("hop");
    // Changed over and over, and back to one still fading.
    const order = ["groove", "wave", "groove", "cheer", "hop", "look"] as const;
    for (const name of order) {
      const wanted = isMove(name) ? name : "groove";
      play(nova, () => moving(wanted, "smile", 1.2), 0.12);
      expect(nova.doing()).toBe(wanted);
    }
    play(nova, () => null, 1.2);
    expect(nova.doing()).toBeNull();
  });

  it("walk and run with a foot that is down staying where it came down", () => {
    for (const speed of [1.2, 2.9]) {
      const one = createPerson(bodies.cedric, looks.cedric, lean);
      const track: Vector3[] = [];
      let z = 0;
      for (let frame = 1; frame <= 150; frame += 1) {
        z += speed / 30;
        one.place(0, z, 0);
        one.act(being(), { dt: 1 / 30, speed, time: frame / 30 });
        // (The ball of the foot: the heel comes up over it.)
        if (frame > 45) track.push(one.joint("toesL"));
      }
      const low = Math.min(...track.map(({ y }) => y)) + 0.012;
      const slides = track.flatMap((at, n) => {
        const was = track[n - 1];
        return was === undefined || at.y > low || was.y > low
          ? []
          : [Math.abs(at.z - was.z)];
      });
      expect(slides.length).toBeGreaterThan(12);
      // Hardly a millimetre or two a frame, where the body goes 40 to 97.
      slides.sort((p, q) => p - q);
      expect(slides[Math.floor(slides.length / 2)]).toBeLessThan(0.004);
      one.dispose();
    }
  });

  it("look at what matters, the eyes and then the head, and not behind their own backs", () => {
    const one = createPerson(bodies.dex, looks.dex, lean);
    const facing = (at: Vector3 | null, shut = false): number => {
      for (let frame = 0; frame < 45; frame += 1)
        one.act(
          { ...being(), shut },
          { dt: 1 / 30, lookAt: at, time: frame / 30 },
        );
      return one.lips().ahead.x;
    };
    expect(facing(new Vector3(2, 1.6, 2))).toBeGreaterThan(0.2);
    expect(facing(new Vector3(-2, 1.6, 2))).toBeLessThan(-0.2);
    expect(Math.abs(facing(new Vector3(0.05, 1.6, -3)))).toBeLessThan(0.45);
    expect(Math.abs(facing(null, true))).toBeLessThan(0.2);
    one.dispose();
  });

  it("clap with their palms meeting, talk with their hands before them, sit, and read what is in their hand", () => {
    let [near, far] = [9, 0];
    play(nova, clapping, 2, (t) => {
      const gap = nova.hand("L").distanceTo(nova.hand("R"));
      if (t < 0.8) return;
      near = Math.min(near, gap);
      far = Math.max(far, gap);
    });
    expect(near).toBeLessThan(0.14);
    expect(far).toBeGreaterThan(near + 0.05);
    play(
      nova,
      (t) => speaking(t),
      1.5,
      (t) => {
        if (t < 1) return;
        expect(nova.hand("R").y).toBeGreaterThan(nova.joint("pelvis").y - 0.12);
        expect(nova.hand("R").y).toBeLessThan(nova.joint("neck").y);
      },
    );
    const stood = nova.joint("pelvis").y;
    play(nova, () => seated(nova, 0.45), 1.5);
    expect(nova.joint("pelvis").y).toBeLessThan(stood - 0.2);
    expect(nova.joint("kneeL").z).toBeGreaterThan(nova.joint("pelvis").z + 0.2);
    play(nova, (t) => reading(t), 1.5);
    expect(nova.hand("R").z).toBeGreaterThan(nova.joint("chest").z + 0.1);
  });

  it("bring an apple, a sugared ring or a cup right to their lips, bite by bite, until it is gone", () => {
    for (const what of ["apple", "toast", "drink"] as const satisfies Snack[]) {
      const one = createPerson(bodies.augusta, looks.augusta, lean);
      const meal = {
        drink: what === "drink" ? ("coffee" as const) : null,
        from: new Vector3(-0.2, 1, 0.4),
        what,
      };
      let nearest = 9;
      let left = 1;
      let held = 0;
      play(
        one,
        (t) => {
          const doing = eating(meal, t);
          const holding = doing?.holds ?? null;
          if (holding !== null) {
            held += 1;
            expect(holding.left).toBeLessThanOrEqual(left + 1e-6);
            ({ left } = holding);
          }
          return doing;
        },
        mealLasts(what) + 0.5,
        () => {
          nearest = Math.min(nearest, one.hand("R").distanceTo(one.lips().at));
        },
      );
      expect(held, what).toBeGreaterThan(30);
      expect(left, what).toBeLessThan(0.55);
      expect(nearest, what).toBeLessThan(0.26);
      expect(eating(meal, mealLasts(what) + 1)).toBeNull();
      expect(eating(meal, -1)).toBeNull();
      const handful = one.root.getObjectByName("handful");
      expect(handful?.visible).toBe(false);
      one.dispose();
    }
  });
});
