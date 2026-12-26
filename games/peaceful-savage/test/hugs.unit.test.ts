import { Line3, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import type { HeroId } from "../src/rules/constants.ts";
import type { NewsKind, PlayState } from "../src/rules/types.ts";
import { hugApart, hugLasts } from "../src/view/body/hug.ts";
import { buildFamily, type Family } from "../src/view/family.ts";
import { timelineOf } from "./support/timeline.ts";

let calm: PlayState;
beforeAll(() => {
  const first = timelineOf("kai", 45)[60];
  if (first === undefined) throw new Error("no run");
  calm = {
    ...first,
    moment: null,
    moving: -1,
    news: null,
    party: ["heerah", "ali"],
    tick: 9_000,
    x: 0,
    z: -9500,
  };
}, 60_000);

let clock = 0;
function show(
  family: Family,
  state: PlayState,
  seconds: number,
  asked: number | null = null,
): void {
  for (let k = 0; k < seconds * 20; k += 1) {
    clock += 0.05;
    family.update({
      alpha: 1,
      camera: new Vector3(0, 1.6, -13),
      dt: 0.05,
      ending: { kind: null, since: 0 },
      hugged: asked === null ? null : asked + k * 0.05,
      lookAt: null,
      previous: state,
      select: "kai",
      state,
      time: clock,
    });
  }
}
const newly = (state: PlayState, kind: NewsKind, detail: string) => ({
  ...state,
  news: { detail, kind, tick: state.tick },
});
const flat = (at: Vector3): Vector3 => at.clone().setY(0);

describe("a hug", () => {
  it.each([
    ["ali", "heerah"],
    ["ali", "zora"],
    ["kai", "zora"],
    ["zora", "heerah"],
  ] as const)(
    "holds %s and %s chest to chest, their arms round each other",
    (lead, other) => {
      const family = buildFamily(0, 0.05);
      const state = { ...calm, lead, party: [other] };
      show(family, state, 1);
      expect(family.hugging()).toBeNull();
      show(family, newly(state, "found", other), 2);
      expect(family.hugging()?.hero).toBe(other);
      const [a, b] = [family.characters[lead], family.characters[other]];
      const apart = flat(a.joint("pelvis")).distanceTo(flat(b.joint("pelvis")));
      expect(apart).toBeLessThan(hugApart(lead, other) + 0.16);
      for (const [one, held] of [
        [a, b],
        [b, a],
      ] as const) {
        // The hands are on the far side of the one who is held.
        const way = flat(held.joint("chest")).sub(flat(one.joint("chest")));
        way.normalize();
        for (const side of ["L", "R"] as const) {
          const past = flat(one.hand(side))
            .sub(flat(held.joint("chest")))
            .dot(way);
          expect(past, `${one.hero} ${side}`).toBeGreaterThan(-0.12);
          expect(one.hand(side).distanceTo(held.joint("chest"))).toBeLessThan(
            held.height * 0.36,
          );
        }
      }
      // Nobody's knee is in the other's leg.
      for (const [one, held] of [
        [a, b],
        [b, a],
      ] as const)
        for (const mine of ["L", "R"] as const)
          for (const side of ["L", "R"] as const) {
            const knee = one.joint(`knee${mine}`);
            const near = new Line3(
              held.joint(`hip${side}`),
              held.joint(`ankle${side}`),
            ).closestPointToPoint(knee, true, new Vector3());
            expect(
              near.distanceTo(knee),
              `${one.hero} ${mine} ${side}`,
            ).toBeGreaterThan((one.height + held.height) * 0.036);
          }
      show(family, state, hugLasts);
      expect(family.hugging()).toBeNull();
      expect(family.sounds()).toContain("hug");
    },
    60_000,
  );

  it("is asked for, each of the found in turn, and let go of by walking away", () => {
    const family = buildFamily(0, 0.05);
    show(family, calm, 0.5);
    const held: (HeroId | undefined)[] = [];
    for (let time = 0; time < 3; time += 1) {
      show(family, calm, 1, 0);
      held.push(family.hugging()?.hero);
      show(family, calm, hugLasts);
      expect(family.hugging()).toBeNull();
    }
    expect(held).toEqual(["heerah", "ali", "heerah"]);
    show(family, calm, 1, 0);
    expect(family.hugging()).not.toBeNull();
    show(family, { ...calm, moving: 0 }, 0.7, 1);
    expect(family.hugging()).toBeNull();
  }, 60_000);

  it("follows something made together, and there is none with nobody there, or in the middle of a moment", () => {
    const family = buildFamily(0, 0.05);
    show(family, calm, 0.5);
    show(family, newly(calm, "made", "ali"), 1);
    expect(family.hugging()?.hero).toBe("ali");
    show(family, calm, hugLasts);
    const alone = { ...calm, party: [] };
    show(family, alone, 1, 0);
    expect(family.hugging()).toBeNull();
    const later = { ...calm, tick: calm.tick + 500 };
    show(family, newly(later, "made", "zora"), 1);
    expect(family.hugging()).toBeNull();
  }, 60_000);
});
