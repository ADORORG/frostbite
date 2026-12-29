// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { EffectName } from "../src/audio.ts";
import { effects } from "../src/audio.ts";
import { turnTo } from "../src/page/cue.ts";
import { createHearing } from "../src/page/hear.ts";
import type { Hud } from "../src/page/hud.ts";
import { createLifeWarning, lifeOf } from "../src/page/life.ts";
import { createSounding } from "../src/page/sounding.ts";
import { braziers, incubator } from "../src/rules/level.ts";
import { ringMoment } from "../src/rules/moments.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { scrollClues, toasts } from "../src/script/lines.ts";
import { byId, loadPage } from "./support/dom.ts";

// The sounds that go on for as long as something does, the page's warning as the dragon's life runs low, and the arrow that turns to
// point the way.
const start: PlayState = { ...startRun(3), tick: 400, world: 400 };
const listen = () => {
  const heard: EffectName[] = [];
  const sounding = createSounding((effect) => heard.push(effect));
  return { heard, sounding };
};

describe("the sounds that go on", () => {
  it("keep the breath roaring while it is held, and let it die away after", () => {
    const { heard, sounding } = listen();
    sounding.update(start, 0);
    for (let t = 0; t < 1_500; t += 33)
      sounding.update({ ...start, breathing: true }, 100 + t);
    const roars = heard.filter((one) => /^breath[ABC]$/u.test(one));
    expect(roars.length).toBeGreaterThan(2);
    expect(new Set(roars).size).toBeGreaterThan(1);
    sounding.update(start, 1_700);
    expect(heard.at(-1)).toBe("breathEnd");
  });

  it("build the charge, throw the bolt, and boom where it bursts", () => {
    const { heard, sounding } = listen();
    sounding.update(start, 0);
    sounding.update({ ...start, charging: true }, 100);
    sounding.update({ ...start, charging: true }, 300);
    expect(heard).toContain("charging");
    const bolt = { lands: 410, reach: 3_000, x: 0, z: 0 };
    sounding.update({ ...start, blasts: 1, bolt }, 400);
    expect(heard).toContain("bolt");
    sounding.update({ ...start, blasts: 1 }, 600);
    expect(heard.at(-1)).toMatch(/^boom/u);
  });

  it("follow a ring of the core round: grinding, home, and the heart after; and let go of what a pause held up", () => {
    const { heard, sounding } = listen();
    const turning = { ...start, moment: ringMoment, momentAt: 400 };
    sounding.update({ ...start, momentAt: 0 }, 0);
    for (let t = 0; t < 4_000; t += 50) sounding.update(turning, t);
    expect(heard).toEqual(["grind", "clunk", "heart"]);
    const late = listen();
    late.sounding.update({ ...start, momentAt: 0 }, 0);
    late.sounding.update(turning, 0);
    late.sounding.update(turning, 9_000);
    expect(late.heard).toEqual([]);
  });

  it("rain coins in three parts, crackle near a fire, bubble near the incubator, and thump when life is low", () => {
    const { heard, sounding } = listen();
    sounding.hoard(0);
    sounding.update(start, 1_100);
    sounding.update(start, 2_400);
    expect(heard).toEqual(["coinRainA", "coinRainB", "coinRainC"]);
    heard.length = 0;
    const fire = braziers[0] ?? { x: 0, z: 0 };
    sounding.update({ ...start, lit: 1, x: fire.x + 900, z: fire.z }, 4_000);
    expect(heard[0]).toMatch(/^ember/u);
    heard.length = 0;
    const home: PlayState = {
      ...start,
      escapeAt: 0,
      phase: "out",
      x: incubator.x + 900,
      z: incubator.z,
    };
    sounding.update(home, 6_000);
    expect(heard).toContain("bubbling");
    heard.length = 0;
    for (let t = 0; t < 3_000; t += 100)
      sounding.update({ ...start, health: 100 }, 8_000 + t);
    expect(
      heard.filter((one) => one === "lowLife").length,
    ).toBeGreaterThanOrEqual(3);
    sounding.update({ ...start, ended: true, health: 0 }, 12_000);
  });

  it("are all made of notes that can be played", () => {
    for (const [name, notes] of Object.entries(effects)) {
      expect(notes.length, name).toBeGreaterThan(0);
      for (const note of notes) {
        expect(Number.isFinite(note.gain), name).toBe(true);
        expect(note.gain, name).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("the news, heard and read", () => {
  it("plays its sound, and puts its words up as a clue or a toast", () => {
    const sfx = vi.fn<(effect: EffectName) => void>();
    const hud = {
      clue: vi.fn<Hud["clue"]>(),
      show: vi.fn<Hud["show"]>(),
      toast: vi.fn<Hud["toast"]>(),
    };
    const hoard = vi.fn<(time: number) => void>();
    const hear = createHearing(
      sfx,
      { hoard, update: vi.fn<() => void>() },
      hud,
      () => 7,
    );
    hear({ index: 2, kind: "scroll" });
    expect(sfx).toHaveBeenCalledWith("scroll");
    expect(hud.clue).toHaveBeenCalledWith(scrollClues[2], 7);
    hear({ kind: "satchel" });
    expect(hoard).toHaveBeenCalledWith(7);
    expect(hud.toast).toHaveBeenCalledWith(toasts.satchel, 7);
    hear({ kind: "out" });
  });
});

describe("the warning as life runs low", () => {
  beforeEach(loadPage);

  it("glows brighter the less there is, asks for a potion while there is one, and stops once healed", () => {
    expect(lifeOf(start)).toBe(0);
    expect(lifeOf({ ...start, health: 400 })).toBeLessThan(
      lifeOf({ ...start, health: 150 }),
    );
    expect(lifeOf({ ...start, ended: true, health: 10 })).toBe(0);
    const warn = createLifeWarning();
    const meter = byId("health-meter");
    const overlay = meter.closest<HTMLElement>(".overlay");
    warn(start);
    expect(meter.classList.contains("low")).toBe(false);
    warn({ ...start, health: 200, potions: 1 });
    warn({ ...start, health: 200, potions: 1 });
    expect(meter.classList.contains("low")).toBe(true);
    expect(Number(overlay?.style.getPropertyValue("--worry"))).toBeGreaterThan(
      0.5,
    );
    const ask = overlay?.querySelector<HTMLElement>(".potion-ask");
    expect(ask?.hidden).toBe(false);
    warn({ ...start, health: 200, potions: 0 });
    expect(ask?.hidden).toBe(true);
    warn(start);
    expect(overlay?.classList.contains("hurting")).toBe(false);
  });
});

describe("the arrow", () => {
  it("points where to go as the camera sees it", () => {
    const here = { x: 0, z: 0 };
    const north = { x: 0, z: -1 };
    expect(turnTo(here, { x: 0, z: -9 }, north)).toBeCloseTo(0);
    expect(turnTo(here, { x: 9, z: 0 }, north)).toBeCloseTo(90);
    expect(turnTo(here, { x: -9, z: 0 }, north)).toBeCloseTo(-90);
    expect(turnTo(here, { x: -9, z: 0 }, { x: -1, z: 0 })).toBeCloseTo(0);
  });
});
