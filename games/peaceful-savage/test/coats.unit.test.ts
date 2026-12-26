import { Group, MeshStandardMaterial, Object3D } from "three";
import { describe, expect, it } from "vitest";

import { coats } from "../src/view/world/coats.ts";
import { shapesOf } from "../src/view/world/modelled.ts";

const made = () => {
  const prop = coats({
    accent: new MeshStandardMaterial(),
    body: new MeshStandardMaterial(),
    size: [1.16, 1.75, 0.3],
    tone: { value: 1 },
  });
  const [rail, long, wrap, small] = prop.parts;
  if (long === undefined || wrap === undefined || small === undefined)
    throw new Error("Three coats and a rail");
  return { long, prop, rail: rail ?? new Object3D(), small, wrap };
};
type Passing = readonly { readonly across: number; readonly out: number }[];
const run = (
  prop: ReturnType<typeof made>["prop"],
  much: number,
  from: number,
  people: Passing = [],
): void => {
  for (let k = 0; k <= 60; k += 1) prop.opens?.(much, from + k / 30, people);
};

describe("the coats in the hall", () => {
  it("are coats: wool and cord, lined, with collars, buttons and toggles, each on a hanger", () => {
    const stuffs = (name: string) => [...shapesOf(name).keys()].sort();
    expect(stuffs("coat-long")).toEqual(
      expect.arrayContaining(["brass", "horn", "lining", "wood", "wool"]),
    );
    expect(stuffs("coat-wrap")).toEqual(
      expect.arrayContaining(["lining", "thread", "wool"]),
    );
    expect(stuffs("coat-small")).toEqual(
      expect.arrayContaining(["fleece", "horn", "lining"]),
    );
  });

  it("hangs the small one crooked until it is hung up, and then straight", () => {
    const { long, prop, small } = made();
    run(prop, 0, 0);
    expect(Math.abs(small.rotation.z)).toBeGreaterThan(0.3);
    expect(Math.abs(long.rotation.z)).toBeLessThan(0.02);
    run(prop, 1, 3);
    run(prop, 1, 6);
    expect(Math.abs(small.rotation.z)).toBeLessThan(0.05);
  });

  it("swings the one somebody brushes by, and not the rail", () => {
    const { long, prop, rail, small } = made();
    run(prop, 1, 0);
    run(prop, 1, 3);
    let far = [0, 0];
    for (let k = 0; k < 90; k += 1) {
      prop.opens?.(1, 6 + k / 30, [{ across: 0.4, out: 0.4 }]);
      far = [long, small].map((one, n) =>
        Math.max(far[n] ?? 0, Math.abs(one.rotation.z)),
      );
    }
    expect(far[0]).toBeGreaterThan(0.03);
    expect(far[1]).toBeLessThan(0.02);
    expect(rail).toBeInstanceOf(Group);
    expect(rail.rotation.z).toBe(0);
  });
});
