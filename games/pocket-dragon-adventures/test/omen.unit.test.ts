// @vitest-environment jsdom
import {
  MeshStandardMaterial,
  Matrix4,
  PerspectiveCamera,
  Vector3,
} from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { heard } from "../src/heard.ts";
import { sceneLine, secondly } from "../src/page/talk/second.ts";
import { rooms } from "../src/rules/level.ts";
import {
  cutMoment,
  inMoment,
  isPondering,
  mayCut,
  momentOf,
  omenMoment,
  omenTicks,
  startMoments,
} from "../src/rules/moments.ts";
import { depthsShards, stirring, vaultDue } from "../src/rules/omen.ts";
import { flutePieces } from "../src/rules/relics.ts";
import { startRun } from "../src/rules/state.ts";
import { stepTick } from "../src/rules/tick.ts";
import type { PlayState } from "../src/rules/types.ts";
import { omenLines, secondLines } from "../src/script/second.ts";
import { omenAt, omenBeats, wondered } from "../src/view/beast/wondering.ts";
import { neutral } from "../src/view/beast/stance.ts";
import { createParticles } from "../src/view/fx/particles.ts";
import { createOmen, filmOmen, throb } from "../src/view/loft/omen.ts";
import { createDebris } from "../src/view/world/debris.ts";

// The last shard found wakes the secret spot: when that plays, what is said, and how it is seen. And what a wall blasted down leaves lying, to be
// shoved about.
beforeEach(() => {
  heard();
});
const toasted = Array.from({ length: 16 }, (_, id) => ({
  facing: 0,
  gone: 500,
  heat: 0,
  id,
  x: 0,
  z: 0,
}));
// Every little film of the way here has been seen; but not this one.
const seen = 2 ** 20 - 1;
const start: PlayState = {
  ...startRun(3),
  played: seen,
  relics: 0b0111,
  shards: depthsShards & ~1,
  tick: 900,
  world: 900,
};
const found: PlayState = { ...start, shards: depthsShards };
const whole: PlayState = {
  ...found,
  bananas: toasted as unknown as PlayState["bananas"],
  relics: flutePieces,
};

describe("the last shard found", () => {
  it("shows the place it wakes, once, and again when all the rest is there", () => {
    expect(startMoments(start)).toBe(start);
    const shown = startMoments(found);
    expect(momentOf(shown)).toBe("omen");
    expect(vaultDue(shown)).toBe(false);
    expect(stirring(found)).toBe(false);
    expect(stirring(shown)).toBe(true);
    const after = { ...shown, moment: 0, tick: shown.tick + omenTicks };
    expect(startMoments(after)).toBe(after);
    // The rest of the flute, and the last banana.
    const ready = { ...whole, played: after.played, tick: after.tick };
    const again = startMoments(ready);
    expect(momentOf(again)).toBe("omen");
    const done = { ...again, moment: 0 };
    expect(startMoments(done)).toBe(done);
    // With everything there already, once is enough.
    const once = startMoments(whole);
    expect(startMoments({ ...once, moment: 0 }).moment).toBe(0);
  });

  it("comes only while exploring, and before the ceiling is down", () => {
    for (const more of [{ phase: "escape" as const }, { vault: true }]) {
      const elsewhere = { ...found, ...more };
      expect(startMoments(elsewhere).moment).not.toBe(omenMoment);
      expect(stirring({ ...elsewhere, played: 2 ** 22 - 1 })).toBe(false);
    }
  });

  it("holds the world still, takes nothing off the clock, and may be cut short", () => {
    let state = startMoments(found);
    const { world, x } = state;
    for (let k = 0; k < 60; k += 1) state = stepTick({ ...state, way: 4 });
    expect(state).toMatchObject({ world, x });
    expect(state.pondered).toBe(60);
    expect(isPondering(state)).toBe(true);
    expect(mayCut(state)).toBe(true);
    expect(inMoment(cutMoment(state))).toBe(false);
  });

  it("says what to do about it: press Z, once everything it takes is there", () => {
    const spoken = (from: PlayState) => {
      const begun = startMoments(from);
      const said: string[] = [];
      let before = begun;
      for (let k = 0; k < omenTicks; k += 1) {
        const now = { ...begun, tick: begun.tick + k };
        const line = sceneLine(before, now);
        if (line !== null) said.push(line.line.text);
        before = now;
      }
      return said;
    };
    expect(spoken(whole)).toEqual([
      omenLines.looks.text,
      omenLines.sees.text,
      secondLines.secret.text,
    ]);
    expect(spoken(found).at(-1)).toBe(omenLines.both.text);
    expect(spoken({ ...found, relics: flutePieces }).at(-1)).toBe(
      omenLines.bananas.text,
    );
    expect(spoken({ ...whole, relics: 1 }).at(-1)).toBe(omenLines.flute.text);
    for (const line of [omenLines.both, omenLines.bananas, omenLines.flute])
      expect(line.text).toContain("press Z");
    // Cut short before it is said, it is said after.
    expect(secondly(whole, whole)?.key).toBe("secret");
  });
});

describe("the secret spot, seen", () => {
  const camera = new PerspectiveCamera();
  const at = (s: number): PlayState => {
    const begun = startMoments(found);
    return { ...begun, tick: begun.tick + Math.round(s * 30) };
  };

  it("takes in the shards' lights, and then beats, until it is opened", () => {
    const omen = createOmen();
    const [dust, fire] = [createParticles(400), createParticles(400)];
    expect(omen.update(start, 0, 1, dust, fire)).toBeNull();
    let brightest = 0;
    let dimmest = 9;
    for (let s = 0.3; s < omenBeats.end; s += 0.05) {
      const now = omen.update(at(s), 0, s, dust, fire);
      expect(now).not.toBeNull();
      if (s > 3.4 && s < omenBeats.back) {
        brightest = Math.max(brightest, now?.bright ?? 0);
        dimmest = Math.min(dimmest, now?.bright ?? 0);
      } else if (s < omenBeats.hall) expect(now?.far).toBe(0);
    }
    expect(brightest).toBeGreaterThan(dimmest * 2);
    const quiet = omen.update({ ...at(0), moment: 0 }, 0, 30, dust, fire);
    expect(quiet?.far).toBeGreaterThan(1);
    expect(quiet?.shake).toBe(0);
    expect(throb(-0.4)).toBeGreaterThanOrEqual(0);
  });

  it("is filmed from the dragon, from under it, and back to the dragon's face", () => {
    const hero = new Vector3(0, 0, -20);
    expect(filmOmen(camera, start, 0, hero, 0, [])).toBe(false);
    for (let s = 0; s < omenBeats.end - 0.05; s += 0.1) {
      expect(filmOmen(camera, at(s), 0, hero, 0.4, [])).toBe(true);
      const { x, y, z } = camera.position;
      expect(y).toBeGreaterThan(0.1);
      if (s < omenBeats.hall || s > omenBeats.back) {
        expect(camera.position.distanceTo(hero)).toBeLessThan(3);
        continue;
      }
      const { crossing } = rooms;
      expect(x * 1000).toBeGreaterThan(crossing.x0);
      expect(x * 1000).toBeLessThan(crossing.x1);
      expect(z * 1000).toBeGreaterThan(crossing.z0);
      expect(z * 1000).toBeLessThan(crossing.z1);
    }
    expect(omenAt(start)).toBeNull();
    const stood = neutral();
    wondered(stood, null, 0);
    expect(stood).toEqual(neutral());
    wondered(stood, 1.2, 0);
    expect(stood.head).toBeGreaterThan(0.2);
  });
});

describe("a wall blasted down", () => {
  const matrix = new Matrix4();
  const spot = new Vector3();
  const standing: PlayState = {
    ...startRun(1),
    tick: 100,
    x: -1_500,
    z: 4_000,
  };
  const lying = (debris: ReturnType<typeof createDebris>): Vector3[] => {
    const all: Vector3[] = [];
    for (let k = 0; k < debris.mesh.count; k += 1) {
      debris.mesh.getMatrixAt(k, matrix);
      if (Math.abs(matrix.determinant()) < 1e-9) continue;
      all.push(spot.setFromMatrixPosition(matrix).clone());
    }
    return all;
  };
  const dust = createParticles(200);
  const made = () => {
    const debris = createDebris(new MeshStandardMaterial());
    let time = 0;
    const go = (frames: number, of: (k: number) => PlayState): number => {
      let shake = 0;
      for (let k = 0; k < frames; k += 1) {
        time += 1 / 60;
        shake = Math.max(
          shake,
          debris.update(of(k), time, 1 / 60, dust, false),
        );
      }
      return shake;
    };
    debris.update(standing, 0, 1 / 60, dust, true);
    return { debris, go };
  };

  it("comes down in pieces that lie on the floor of the nook and before it, and stay there", () => {
    const { debris, go } = made();
    expect(lying(debris)).toEqual([]);
    const down = { ...standing, broken: 1 };
    expect(go(1, () => down)).toBeGreaterThan(0.1);
    go(600, () => down);
    const heap = lying(debris);
    expect(heap.length).toBeGreaterThan(30);
    for (const { x, y, z } of heap) {
      expect(y).toBeLessThan(1.2);
      expect(y).toBeGreaterThan(0);
      expect(x).toBeGreaterThan(rooms.beamNook.x0 / 1000);
      expect(x).toBeLessThan(0);
      expect(z).toBeGreaterThan(-8);
      expect(z).toBeLessThan(8);
    }
    go(60, () => down);
    expect(lying(debris)).toEqual(heap);
  });

  it("is shouldered aside by the dragon as it goes through, with a clack, and hopped over", () => {
    const { debris, go } = made();
    const down = { ...standing, broken: 1 };
    go(400, () => down);
    const before = lying(debris);
    const over = { ...down, airborne: 5, x: -4_500 };
    go(30, () => over);
    expect(lying(debris)).toEqual(before);
    heard();
    go(180, (k) => ({ ...down, x: -1_500 - k * 24 }));
    expect(heard()).toContain("kick");
    const after = lying(debris);
    expect(after).not.toEqual(before);
    const here = new Vector3(-1.5 - 179 * 0.024, 0, 4);
    for (const piece of after)
      expect(Math.hypot(piece.x - here.x, piece.z - here.z)).toBeGreaterThan(
        0.3,
      );
    go(300, () => ({ ...down, x: -5_900 }));
    for (const { x } of lying(debris))
      expect(x).toBeGreaterThan(rooms.beamNook.x0 / 1000);
  });

  it("stands again in a new run, and lies where it fell if it was down before anybody looked", () => {
    const { debris, go } = made();
    go(200, () => ({ ...standing, broken: 0b101 }));
    expect(lying(debris).length).toBeGreaterThan(60);
    go(1, () => standing);
    expect(lying(debris)).toEqual([]);
    const late = createDebris(new MeshStandardMaterial());
    expect(late.update({ ...standing, broken: 7 }, 5, 1 / 60, dust, true)).toBe(
      0,
    );
    for (const { y } of lying(late)) expect(y).toBeLessThan(1);
  });
});
vi.setConfig({ testTimeout: 30_000 });
