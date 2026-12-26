import { Box3, Group, Mesh, type ShaderMaterial, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { effects } from "../src/audio.ts";
import { ticksPerSecond } from "../src/rules/constants.ts";
import { places, walls } from "../src/rules/layout.ts";
import { beginMoment } from "../src/rules/moment.ts";
import type { PlayState } from "../src/rules/types.ts";
import { harpNotes } from "../src/sound/harp.ts";
import { litAt } from "../src/view/films/jackets.ts";
import { buildHarp, courses, leaving } from "../src/view/world/harp.ts";
import { shapesOf } from "../src/view/world/modelled.ts";
import { led } from "./support/states.ts";

const loom = places.loom;
const away = { x: loom.x + 3_800, z: loom.z - 5_000 };
const made = () => {
  const harp = buildHarp({ value: 1 });
  let time = 10;
  const run = (state: PlayState, seconds = 1 / 30): string[] => {
    const heard: string[] = [];
    for (let k = 0; k < seconds * 30 - 1e-6; k += 1) {
      harp.update(state, (time += 1 / 30), 1 / 30);
      heard.push(...harp.sounds());
    }
    return heard;
  };
  const lit = (): number[] =>
    harpNotes.flatMap((_, k) => {
      const mesh = harp.group.getObjectByName(`course${String(k)}`) as Mesh;
      const { uniforms, visible } = mesh.material as ShaderMaterial;
      return visible && Number(uniforms.drawn?.value) > 0.99 ? [k] : [];
    });
  return { harp, lit, run };
};
const corners = (name: string): Vector3[] => {
  const at = shapesOf("harp").get(name)?.getAttribute("position");
  if (at === undefined) throw new Error(`no ${name}`);
  return Array.from({ length: at.count }, (_, k) =>
    new Vector3().fromBufferAttribute(at, k),
  );
};

describe("Mama's harp", () => {
  it("stands on the floor, in the place the plan keeps for it", () => {
    const { harp } = made();
    const whole = new Group().add(harp.group);
    whole.updateMatrixWorld(true);
    const box = new Box3();
    harp.group.traverse((part) => {
      if (part instanceof Mesh && shapesOf("harp").has(part.name))
        box.expandByObject(part);
    });
    const kept = walls.find(
      ({ x0, x1, z0, z1 }) =>
        x0 < loom.x && x1 > loom.x && z0 < loom.z && z1 > loom.z,
    );
    if (kept === undefined) throw new Error("nothing keeps its place");
    expect(box.min.x * 1_000).toBeGreaterThan(kept.x0);
    expect(box.max.x * 1_000).toBeLessThan(kept.x1);
    expect(box.min.z * 1_000).toBeGreaterThan(kept.z0);
    expect(box.max.z * 1_000).toBeLessThan(kept.z1);
    expect(Math.abs(box.min.y)).toBeLessThan(0.002);
    expect(box.max.y).toBeLessThan(2.6);
  });

  it("has every string made fast at both ends, to the ribbon above and the board below", () => {
    const [ribbon, board] = [corners("shell"), corners("board")];
    const off = (from: Vector3, all: readonly Vector3[]): number =>
      Math.min(...all.map((one) => one.distanceTo(from)));
    harpNotes.forEach((_, k) => {
      const wires = corners(`wire${String(k)}`);
      const high = Math.max(...wires.map(({ y }) => y));
      const low = Math.min(...wires.map(({ y }) => y));
      const top = wires.find(({ y }) => y === high);
      const foot = wires.find(({ y }) => y === low);
      if (top === undefined || foot === undefined) throw new Error("no string");
      expect(off(top, ribbon)).toBeLessThan(0.03);
      expect(off(foot, board)).toBeLessThan(0.04);
      expect(high - low).toBeGreaterThan(0.3);
    });
    // The longest first, and all of them to the front of the wall behind.
    const middles = courses();
    expect(middles).toHaveLength(6);
    for (let k = 1; k < middles.length; k += 1)
      expect(middles[k]?.x ?? 9).toBeLessThan(middles[k - 1]?.x ?? 0);
  });

  it("lights a course of strings for every thread brought home", () => {
    const { lit, run } = made();
    run(led({ ...away, threads: 0 }));
    for (let threads = 0; threads <= 6; threads += 1) {
      run(led({ ...away, threads }), 1.5);
      expect(lit()).toEqual(harpNotes.slice(0, threads).map((_, k) => k));
    }
    // As it was left, the first time it is seen.
    const again = made();
    again.run(led({ ...away, threads: 4 }));
    expect(again.lit()).toEqual([0, 1, 2, 3]);
  });

  it("greets whoever comes up to it, plays under their hand as they walk by, and is still otherwise", () => {
    const { run } = made();
    expect(run(led({ ...away, threads: 2 }), 3)).toEqual([]);
    const before = { x: loom.x + 1_000, z: loom.z - 900 };
    expect(run(led({ ...before, threads: 2 }), 1.5)).toEqual([...harpNotes]);
    expect(run(led({ ...before, threads: 2 }), 2)).toEqual([]);
    const walked: string[] = [];
    for (let x = before.x; x > loom.x - 1_000; x -= 60)
      walked.push(...run(led({ ...before, threads: 2, x })));
    expect(walked).toEqual([...harpNotes]);
    for (const note of harpNotes)
      expect(effects[note].length).toBeGreaterThan(2);
  });

  it("answers the weaving, and gives its threads up one after another in time for the jackets", () => {
    const { lit, run } = made();
    const here = { threads: 6, x: loom.x, z: loom.z - 1_200 };
    run(led(here), 3);
    const weaving = beginMoment(led(here), "weave");
    expect(run(weaving, 0.5)).toEqual([]);
    const { moment } = weaving;
    if (moment === null) throw new Error("no moment");
    const on = { ...weaving, moment: { ...moment, step: 1 } };
    expect(run(on, 1.5)).toEqual([...harpNotes]);
    const woven = led({ ...here, jackets: true });
    const heard: string[] = [];
    const left: number[] = [];
    for (let k = 0; k < litAt * ticksPerSecond; k += 1) {
      heard.push(...run(woven));
      left.push(lit().length);
      if (k / 30 >= litAt) break;
    }
    expect(heard).toEqual([...harpNotes]);
    expect(left[0]).toBe(6);
    expect(new Set(left)).toEqual(new Set([6, 5, 4, 3, 2, 1, 0]));
    expect(leaving.after + 6 * leaving.each).toBeLessThan(litAt);
    // Come upon afterwards, it is a harp of silver.
    const later = made();
    later.run(woven);
    expect(later.lit()).toEqual([]);
  });
});
