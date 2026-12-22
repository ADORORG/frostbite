import { type Mesh, PerspectiveCamera, Vector2, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { startRun } from "../src/rules/state.ts";
import { atCamera } from "../src/view/beast/antics.ts";
import { chase, chaseTurn } from "../src/view/beast/chase.ts";
import {
  atGlass,
  scorch,
  scorchFrom,
  scorchTo,
  visit,
} from "../src/view/beast/lens.ts";
import { loadDragon } from "../src/view/dragons/load.ts";
import { cleanSeconds, createScorch } from "../src/view/fx/scorch.ts";
import { createHero } from "../src/view/hero.ts";
import { atEase, idleTurns } from "../src/view/idling.ts";
import { createLens } from "../src/view/lens.ts";

const step = 1 / 30;

describe("the lens the dragon burns", () => {
  it("chars while the flames are on it, clears once they stop, and clears sooner when it is in the way", () => {
    const hit = new Vector2(0.1, -0.2);
    const scorchFor = (hurry: boolean): number => {
      const lens = createScorch();
      lens.update(false, hit, 1.8, step, false);
      expect(lens.mesh.visible).toBe(false);
      expect(lens.burnt()).toBe(0);
      for (let t = 0; t < 1.5; t += step)
        lens.update(true, hit, 1.8, step, false);
      expect(lens.burnt()).toBe(1);
      let clean = 0;
      while (lens.mesh.visible && clean < 20) {
        lens.update(false, hit, 1.8, step, hurry);
        clean += step;
      }
      return clean;
    };
    expect(scorchFor(false)).toBeCloseTo(cleanSeconds, 0);
    expect(scorchFor(true)).toBeLessThan(cleanSeconds / 3);
  });

  it("takes the camera in to a dragon left standing, burns, is licked, and lets go when it moves", async () => {
    const hero = createHero(0);
    await loadDragon("tiger");
    await Promise.resolve();
    const lens = createLens();
    const [scorched, glass] = lens.group.children as [Mesh, Mesh];
    const camera = new PerspectiveCamera(55, 1.8, 0.05, 100);
    const state = startRun(2);
    const far = new Vector3();
    const seen = { breathe: 9, burnt: false, licked: false, lick: 9 };
    const frame = (now: typeof state, was: typeof state, time: number) => {
      hero.update(now, was, 1, step, time, {
        arrive: 1,
        charged: 99,
        live: true,
        toward: 0.4,
      });
      far.copy(hero.at).add(new Vector3(0.6, 1.02, -1.9));
      camera.position.copy(far);
      camera.lookAt(hero.at);
      lens.film(camera, hero, step);
      return Math.hypot(
        camera.position.x - hero.at.x,
        camera.position.z - hero.at.z,
      );
    };
    let t = 0;
    for (; t < 40; t += step) {
      const off = frame(state, state, t);
      const name = hero.idle()?.antic?.name;
      if (name === "breathe" || name === "lick")
        seen[name] = Math.min(seen[name], off);
      if (name === "play") expect(off).toBeGreaterThan(1.9);
      seen.burnt ||= scorched.visible;
      seen.licked ||= glass.visible;
    }
    expect(seen.burnt).toBe(true);
    expect(seen.licked).toBe(true);
    expect(seen.breathe).toBeLessThan(1.6);
    expect(seen.lick).toBeLessThan(1.2);
    // Moving on, the camera is the rig's again.
    const moved = { ...state, tick: 1, way: 4, x: state.x + 200 };
    frame(moved, state, t);
    for (let k = 1; k < 90; k += 1) frame(moved, moved, t + k * step);
    expect(camera.position.distanceTo(far)).toBeLessThan(0.05);
    expect(scorched.visible).toBe(false);
    expect(glass.visible).toBe(false);
  });

  it("fills its chest, opens wide for as long as the fire lasts, and looks at what it has done", () => {
    expect(scorch(scorchFrom - 0.07).breath).toBeGreaterThan(0.7);
    for (const t of [scorchFrom + 0.01, 0.4, scorchTo - 0.01])
      expect(scorch(t).jaw).toBeGreaterThan(0.9);
    expect(scorch(0.72).jaw).toBeLessThan(0.3);
    expect(Math.abs(scorch(0.72).headRoll)).toBeGreaterThan(0.2);
  });

  it("puts its paws up on the glass, licks it, and gets down", () => {
    const [from, to] = visit.lick;
    expect(atGlass(0.5).press).toBe(0);
    expect(atGlass(from - 0.5).press).toBe(1);
    expect(atGlass((from + to) / 2).tongue.out).toBe(1);
    expect(atGlass(to + 0.3).tongue.out).toBe(0);
    expect(atGlass(visit.off + 0.4).press).toBe(0);
  });

  it("is left alone by the dragons in the ring to choose from", () => {
    expect(atEase).toHaveLength(idleTurns.length - 2);
    for (const turn of atEase)
      if ("antic" in turn) expect(atCamera(turn.antic)).toBe(false);
  });
});

describe("the dragon after its tail", () => {
  const times = Array.from({ length: 400 }, (_, i) => i / 400);
  it("goes round one way and then back the other, further", () => {
    const turns = times.map((t) => chaseTurn(t) / (Math.PI * 2));
    expect(Math.min(...turns)).toBeLessThan(-1.45);
    const least = turns.indexOf(Math.min(...turns));
    expect(turns.slice(0, least).every((turn) => turn <= 1e-9)).toBe(true);
    expect(Math.max(...turns.slice(least))).toBeGreaterThan(1);
    // No faster than a dragon can: three turns in two seconds at its quickest.
    for (let i = 1; i < turns.length; i += 1)
      expect(Math.abs((turns[i] ?? 0) - (turns[i - 1] ?? 0))).toBeLessThan(
        0.05,
      );
  });

  it("looks for it over one shoulder and the other, its tail always swung to the side it looks", () => {
    const looks = times.map((t) => chase(t, 0));
    expect(Math.min(...looks.map((s) => s.headYaw))).toBeLessThan(-0.9);
    expect(Math.max(...looks.map((s) => s.headYaw))).toBeGreaterThan(0.9);
    for (const s of looks)
      if (Math.abs(s.twist) > 0.5)
        expect(Math.sign(s.tailSwing)).toBe(-Math.sign(s.twist));
  });
});
