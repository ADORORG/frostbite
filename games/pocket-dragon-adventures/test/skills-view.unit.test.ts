import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { soundOf, wordsOf } from "../src/feedback.ts";
import { ask, heard } from "../src/heard.ts";
import { newsOf } from "../src/page/news.ts";
import { skillLevel, skillLines, skillNames } from "../src/page/skills.ts";
import { blades, jets, runMiddle, traps } from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { comboWord, skillUp, skillWords } from "../src/script/lines.ts";
import { createGlows } from "../src/view/fx/glow.ts";
import { drawDangers } from "../src/view/fx/guide.ts";
import { createParticles } from "../src/view/fx/particles.ts";
import { createPrints } from "../src/view/fx/prints.ts";
import { createRocks, rockSpots } from "../src/view/fx/rocks.ts";
import { createCollapse } from "../src/view/world/collapse.ts";
import { createKit } from "../src/view/world/kit.ts";
import { heightAt, reliefFloor } from "../src/view/world/relief.ts";
import { heightOn, surfacing } from "../src/view/world/stone.ts";

// The skills as the page announces them, the dangers that glow in dragon vision, the loose rocks, the wet prints, the ground's lie, and
// rocks smashed and heaps cleared by a nova.

describe("skills and combos on the page", () => {
  it("announces a combo and each skill that grows, and lists the skills", () => {
    const start = startRun(1);
    const after: PlayState = {
      ...start,
      combos: 1,
      hops: 10,
      lastChain: 4,
      rolls: 8,
      visions: 1,
    };
    const news = newsOf(start, after);
    expect(news).toContainEqual({ chain: 4, kind: "combo" });
    // Where there is time to stop and feel it, the scene says so and not a line of words; where there is none, the words do.
    expect(news.filter((item) => item.kind === "skill")).toHaveLength(0);
    const told = newsOf(
      { ...start, phase: "escape" },
      { ...after, phase: "escape" },
    );
    expect(told.filter((item) => item.kind === "skill")).toHaveLength(4);
    expect(wordsOf({ chain: 4, kind: "combo" })).toEqual({
      toast: `${comboWord} x4!`,
    });
    expect(wordsOf({ kind: "skill", level: 2, skill: "flight" })).toEqual({
      toast: `${skillWords.flight} ${skillUp}: 2`,
    });
    expect(soundOf({ chain: 3, kind: "combo" })).toBe("charged");
    expect(skillNames.map((skill) => skillLevel(after, skill))).toEqual([
      1, 2, 2, 1,
    ]);
    expect(skillLines(start)[0]).toMatch(/Lv 0/u);
  });

  it("lets the picture ask for a sound, played once", () => {
    ask("kick");
    for (let k = 0; k < 12; k += 1) ask("kick");
    expect(heard()).toHaveLength(8);
    expect(heard()).toHaveLength(0);
  });
});

describe("the dangers in dragon vision", () => {
  it("rings the live dangers near the dragon only while vision is on", () => {
    const glows = createGlows(200);
    const gallery: PlayState = {
      ...startRun(1),
      vision: 30,
      x: traps[0] ?? 0,
      z: -20_000,
    };
    expect(drawDangers({ ...gallery, vision: 0 }, 0, glows, 0)).toBe(0);
    const lit = [0, 10, 20, 30, 40, 50, 60].map((world) =>
      drawDangers({ ...gallery, world }, 0, glows, 0),
    );
    expect(Math.max(...lit)).toBeGreaterThan(0);
    const run: PlayState = {
      ...startRun(1),
      phase: "escape",
      rocks: [{ lands: 30, x: (jets[0] ?? 0) - 500, z: runMiddle }],
      vision: 30,
      world: 10,
      x: blades[0] ?? 0,
      z: runMiddle,
    };
    expect(drawDangers(run, 1, glows, 5)).toBeGreaterThan(10);
  });
});

describe("the ground underfoot", () => {
  it("heaves a few centimetres, never below the walls' feet, rougher down the Fire Run", () => {
    for (const [x, z] of [
      [0, 0],
      [3, -20],
      [-30, -40],
      [12.5, -8],
    ] as const) {
      expect(heightAt(x, z)).toBeGreaterThanOrEqual(0);
      expect(heightAt(x, z)).toBeLessThan(0.14);
    }
    // Points every half metre each way, and one floor's are another's where they meet.
    const floor = reliefFloor({ x0: 0, x1: 2000, z0: 0, z1: 1000 }, 0.001, 0.5);
    expect(floor.getAttribute("position").count).toBe(15);
    expect(surfacing("floor")).toBe(surfacing("floor"));
    // The rock's shape repeats with its picture.
    expect(heightOn("wall", 0.3, 0.7)).toBeCloseTo(
      heightOn("wall", 1.3, -1.3),
      6,
    );
  });

  it("leaves wet prints for a few steps after a puddle, drying away", () => {
    const prints = createPrints();
    const foot = new Vector3(1, 0, 1);
    prints.step(foot, 0, false);
    expect(prints.group.children.filter((print) => print.visible)).toHaveLength(
      0,
    );
    prints.step(foot, 0, true);
    for (let k = 0; k < 12; k += 1) prints.step(foot, 0.5, false);
    expect(prints.group.children.filter((print) => print.visible)).toHaveLength(
      8,
    );
    for (let k = 0; k < 80; k += 1) prints.update(0.1);
    expect(prints.group.children.filter((print) => print.visible)).toHaveLength(
      0,
    );
  });

  it("lays loose rocks about the floors that the dragon kicks ahead of it", () => {
    const spots = rockSpots();
    expect(spots.length).toBeGreaterThan(80);
    const rocks = createRocks(createKit().darkStone);
    const first = spots[0] ?? { size: 0.1, x: 0, z: 0 };
    heard();
    const hero = new Vector3(first.x, 0, first.z + 0.1);
    rocks.update(hero, 0, 3, 1 / 30);
    expect(heard()).toContain("kick");
    for (let k = 0; k < 200; k += 1)
      rocks.update(new Vector3(99, 0, 99), 0, 0, 1 / 30);
    // Walking slowly past does not kick.
    rocks.update(hero, 0, 0.1, 1 / 30);
    expect(heard()).toHaveLength(0);
  });
});

describe("rocks smashed in the air, and heaps a nova clears", () => {
  it("bursts a rock smashed before it lands, heaps one that lands, and blows heaps away in a nova", () => {
    const collapse = createCollapse(createKit());
    const dust = createParticles(200, () => 0.5);
    const hero = new Vector3(-20, 0, -40);
    const base: PlayState = {
      ...startRun(1),
      phase: "escape",
      world: 10,
      x: -20_000,
      z: -40_000,
    };
    const rock = { lands: 40, x: -21_000, z: -40_000 };
    collapse.update({ ...base, rocks: [rock] }, 0, 1 / 30, hero, dust);
    collapse.update({ ...base, rocks: [] }, 0, 1 / 30, hero, dust);
    const landing = { lands: 12, x: -20_500, z: -40_200 };
    collapse.update({ ...base, rocks: [landing] }, 0, 1 / 30, hero, dust);
    collapse.update({ ...base, rocks: [], world: 13 }, 0, 1 / 30, hero, dust);
    const before = dust.update(0, createGlows(400), 0);
    collapse.update({ ...base, novas: 1, world: 14 }, 0, 1 / 30, hero, dust);
    expect(dust.update(0, createGlows(400), 0)).toBeGreaterThan(before);
  });
});
