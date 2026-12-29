// @vitest-environment jsdom
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { roster } from "../src/roster/index.ts";
import { createAnimator } from "../src/view/body/animate.ts";
import { poses } from "../src/view/body/poses.ts";
import { createBody } from "../src/view/real/body.ts";
import { installFakeCanvas } from "./support/fake-canvas.ts";

// Every wrestler on the roster built as a body (each species, head, hair, hat, outfit and held thing), with heights from three feet to
// six, then put through every pose there is with the small motions of life running under it.

let remove = (): void => undefined;
beforeAll(() => {
  remove = installFakeCanvas(window);
});
afterAll(() => remove());

const poseNames = [...poses.keys()];

describe("the bodies", () => {
  it("builds every wrestler, from three feet to six, and lets each one go again", () => {
    const heights: number[] = [];
    for (const wrestler of roster) {
      const body = createBody(wrestler, {
        amount: 0.25,
        bling: wrestler.fighter.index % 6,
        detail: 2.4,
      });
      heights.push(body.stature.scale);
      expect(body.bones.length).toBeGreaterThan(40);
      body.dispose();
    }
    expect(Math.max(...heights) / Math.min(...heights)).toBeGreaterThan(1.6);
  }, 90_000);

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
