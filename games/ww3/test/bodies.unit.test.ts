// @vitest-environment jsdom
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { roster, type Wrestler } from "../src/roster/index.ts";
import { createAnimator } from "../src/view/body/animate.ts";
import { poses } from "../src/view/body/poses.ts";
import { statureOf } from "../src/view/body/stature.ts";
import { createBody } from "../src/view/real/body.ts";
import { installFakeCanvas } from "./support/fake-canvas.ts";

// Wrestlers built as bodies (each species, head, hair, hat, outfit and held thing), with heights from three feet to six, then one put
// through every pose there is with the small motions of life running under it.

let remove = (): void => undefined;
beforeAll(() => {
  remove = installFakeCanvas(window);
});
afterAll(() => remove());

const poseNames = [...poses.keys()];

// As few of the roster as have, between them, one of everything that is built its own way: whoever has the most that nobody has yet, until
// nothing is left. (All 259 are a minute's work on CI's machine, and no more of the code runs for them; every hat is fitted
// in `flesh.unit.test.ts`.)
const kindsOf = ({ look }: Wrestler): string[] => {
  const { bottom, extra, hair, species, top } = look;
  const parts = { bottom, extra, hair, species, top };
  return Object.entries(parts).map(([part, kind]) => `${part} ${kind}`);
};
const left = new Set(roster.flatMap(kindsOf));
const everyKind = left.size;
const ofEveryKind: Wrestler[] = [];
while (left.size > 0) {
  const fresh = (one: Wrestler): number =>
    kindsOf(one).filter((kind) => left.has(kind)).length;
  const next = roster.reduce((a, b) => (fresh(b) > fresh(a) ? b : a));
  for (const kind of kindsOf(next)) left.delete(kind);
  ofEveryKind.push(next);
}

describe("the bodies", () => {
  it("builds one of every kind of species, hair, clothes and extra, and lets each one go again", () => {
    expect(everyKind).toBeGreaterThan(40);
    expect(ofEveryKind.length).toBeLessThan(everyKind);
    for (const wrestler of ofEveryKind) {
      const body = createBody(wrestler, {
        amount: 0.25,
        bling: wrestler.fighter.index % 6,
        detail: 2.4,
      });
      expect(body.bones.length).toBeGreaterThan(40);
      body.dispose();
    }
  }, 120_000);

  it("has everybody between three feet and six", () => {
    const heights = roster.map(
      ({ fighter, look }) =>
        statureOf(look, fighter.weight, fighter.index).scale,
    );
    expect(Math.max(...heights) / Math.min(...heights)).toBeGreaterThan(1.6);
  });

  it("strikes every pose, walking, lying, flying and spinning, with every face", () => {
    const wrestler = roster[7];
    if (wrestler === undefined) throw new Error("no wrestler");
    const body = createBody(wrestler, { amount: 1, bling: 5, detail: 1.1 });
    const animator = createAnimator(body, 7);
    const faces = [
      "calm",
      "fierce",
      "focus",
      "hurt",
      "proud",
      "strain",
      "yell",
    ] as const;
    let time = 0;
    poseNames.forEach((pose, at) => {
      for (let step = 0; step < 4; step += 1) {
        time += 1 / 15;
        animator.update(
          1 / 15,
          {
            carry: at % 2 === 0,
            face: faces[at % faces.length],
            gait: at % 3,
            lie: (at % 3) - 1,
            lift: at % 4 === 0 ? 1 : 0,
            mix: step / 3,
            next: poseNames[(at + 1) % poseNames.length],
            pose,
            snap: 1 + (at % 3),
            spin: at % 5 === 0 ? 3 : 0,
            stride: time * 6,
          },
          at * 0.1,
          0,
          at * 0.3,
          time,
        );
      }
    });
    expect(() =>
      animator.update(1 / 15, { pose: "no-such-pose" }, 0, 0, 0, time + 1),
    ).toThrow(RangeError);
    // The body follows where it is put, easing behind by a step or two.
    expect(body.group.position.x).toBeGreaterThan(poseNames.length * 0.1 - 1.2);
    expect(body.group.position.x).toBeLessThan(poseNames.length * 0.1);
  });
});
