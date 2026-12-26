import { DataUtils, Matrix4, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { inNumber, numberLasts } from "../src/view/world/choreography.ts";
import { type Doing, turnOver } from "../src/view/world/gathering.ts";
import {
  type Dance,
  danceLasts,
  dances,
  jointNames,
  stepsOf,
} from "../src/view/world/spirit-steps.ts";

// An ancestor going from one dance to another turns round to face the way the next one does. They used to go straight through themselves, as
// flat as paper halfway, whenever the two dances faced different ways.
const whole = Math.PI * 2;
const steps = stepsOf("heerah");
const apart = (one: number, other: number): number =>
  Math.abs(Math.atan2(Math.sin(one - other), Math.cos(one - other)));

function jointAt(row: number, joint: string): Matrix4 {
  const { data, width } = steps.picture.image;
  const at = (row * width + jointNames.indexOf(joint) * 3) * 4;
  const [a, b, c] = [0, 4, 8].map((line) =>
    [0, 1, 2, 3].map((k) =>
      DataUtils.fromHalfFloat(Number(data?.[at + line + k] ?? 0)),
    ),
  );
  return new Matrix4()
    .fromArray([...(a ?? []), ...(b ?? []), ...(c ?? []), 0, 0, 0, 1])
    .transpose();
}

// Everything they do while one dance fades into another, the first time round and a later one.
function changing(from: Dance, to: Dance): readonly (readonly Doing[])[] {
  return [1, 3].map((times) =>
    Array.from({ length: 41 }, (_, k) =>
      inNumber(
        [
          [from, from],
          [to, to],
        ],
        numberLasts * times - 0.69 + k / 60,
        0,
        false,
      ),
    ),
  );
}
const pairs = dances.flatMap((from) =>
  dances.filter((to) => to !== from).map((to) => [from, to] as const),
);

describe("which way a dance faces", () => {
  it("is the way the hips do, and goes on without a jump as the dance begins again", () => {
    for (const dance of dances) {
      const lasts = danceLasts(dance);
      let before = steps.facing(dance, 0);
      for (let since = 0; since < lasts * 2.2; since += 1 / 30) {
        const facing = steps.facing(dance, since);
        const hips = new Vector3(0, 0, 1).transformDirection(
          jointAt(steps.row(dance, since), "pelvis"),
        );
        expect(apart(facing, Math.atan2(hips.x, hips.z))).toBeLessThan(0.05);
        expect(Math.abs(facing - before), dance).toBeLessThan(0.5);
        before = facing;
      }
    }
  });

  it("is not the same in every dance, so there is something to turn for", () => {
    const turns = changing("praise", "stamp")
      .flat()
      .map((doing) => Math.abs(turnOver(steps, doing)));
    expect(Math.max(...turns)).toBeGreaterThan(2);
  });
});

describe("going from one dance to another", () => {
  it.each(pairs)(
    "turns from %s to %s, smoothly and the short way",
    (...two) => {
      for (const all of changing(...two)) {
        let before: number | null = null;
        for (const doing of all) {
          const { next } = doing;
          if (next === undefined) continue;
          const over = turnOver(steps, doing);
          const from = steps.facing(doing.dance, doing.at);
          // All the way round, they face as the next dance does.
          expect(
            apart(from + over, steps.facing(next.dance, next.at)),
          ).toBeLessThan(1e-3);
          expect(Math.abs(over)).toBeLessThan(whole * 0.7);
          const facing = from + over * next.much;
          if (before !== null)
            expect(Math.abs(facing - before)).toBeLessThan(0.35);
          before = facing;
        }
        expect(before).not.toBeNull();
      }
    },
  );

  it("turns nobody who is not going anywhere", () => {
    expect(turnOver(steps, { at: 3, dance: "stamp" })).toBe(0);
  });

  it("turns each joint about where it is on the body", () => {
    expect(steps.pivots).toHaveLength(jointNames.length);
    const high = (joint: string): number =>
      steps.pivots[jointNames.indexOf(joint)]?.y ?? 0;
    expect(high("head")).toBeGreaterThan(high("neck"));
    expect(high("neck")).toBeGreaterThan(high("pelvis"));
    expect(high("pelvis")).toBeGreaterThan(high("ankleL"));
  });
});
