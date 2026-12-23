import type { Scene as World } from "three";
import { Vector3 } from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import {
  lostMoment,
  momentTicks,
  pipeTicks,
  vaultMoment,
} from "../src/rules/moments.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import {
  blowing,
  pipeBeats,
  piped,
  pipingAt,
} from "../src/view/beast/piping.ts";
import { neutral, pawFL } from "../src/view/beast/stance.ts";
import {
  glitchyAt,
  lostBeats,
  lostSet,
  rocketAt,
} from "../src/view/lost/beats.ts";
import { lostAir } from "../src/view/lost/light.ts";
import { lostShot, lostVeil } from "../src/view/lost/shots.ts";
import { compile } from "./support/shaders.ts";
import { inLair } from "./support/second-states.ts";

// Two films in three dimensions: the last rocket gone into the sun, with Glitchy, the three little ones and the man's hands; and the flute
// played for the way up to the sky garden.
const made = vi.hoisted(() => ({ scenes: new Set<unknown>() }));
vi.mock("three", async (importOriginal) => {
  const three = await importOriginal<typeof import("three")>();
  class FakeRenderer {
    outputColorSpace = "";
    shadowMap = { enabled: false, type: 0 };
    toneMapping = 0;
    toneMappingExposure = 1;
    dispose(): void {}
    render(scene: unknown): void {
      made.scenes.add(scene);
    }
    setPixelRatio(): void {}
    setSize(): void {}
  }
  return { ...three, WebGLRenderer: FakeRenderer };
});
const { createDepthView } = await import("../src/view/view.ts");
const { dragons } = await import("../src/view/dragons/catalog.ts");
const { loadDragon } = await import("../src/view/dragons/load.ts");
const { loadGlitchy } = await import("../src/view/glitchy/load.ts");
const { createGlitchy } = await import("../src/view/glitchy/glitchy.ts");
const { flying, holding, limp, mixed, shielding, sleeping } =
  await import("../src/view/glitchy/poses.ts");
const { loadLab } = await import("../src/view/world/lab.ts");
const { loadTreasures } = await import("../src/view/treasures/load.ts");

class FakeContext {}
const canvas = {
  clientHeight: 540,
  clientWidth: 960,
  getContext: () => new FakeContext(),
} as unknown as HTMLCanvasElement;
const settle = async (): Promise<void> => {
  for (let k = 0; k < 4; k += 1)
    await new Promise((done) => setTimeout(done, 0));
};
beforeAll(async () => {
  await Promise.all([
    ...dragons.map((dragon) => loadDragon(dragon.id)),
    loadGlitchy(),
    loadLab(),
    loadTreasures(),
  ]);
  await settle();
}, 120_000);
afterEach(() => {
  made.scenes.clear();
  vi.unstubAllGlobals();
});

const part = (name: string): World["children"][number] | undefined => {
  for (const scene of made.scenes) {
    const found = (scene as World).getObjectByName(name);
    if (found !== undefined) return found;
  }
  return undefined;
};

describe("the last rocket, in three dimensions", () => {
  it("is drawn from the launch pad to the man's hands, and is put away after it", async () => {
    vi.stubGlobal("WebGL2RenderingContext", FakeContext);
    const view = createDepthView(canvas, 1);
    if (view === null) throw new Error("the view was not made");
    const top = inLair(3, { rockets: 3 }, { moment: lostMoment });
    const film = momentTicks[lostMoment] ?? 0;
    expect(film / 30).toBe(lostBeats.end);
    let time = 0;
    let previous: PlayState = { ...top, momentAt: top.tick };
    const show = (state: PlayState): void => {
      time += 100;
      view.show({ alpha: 1, previous, running: true, state, time });
      previous = state;
    };
    const seen: string[] = [];
    for (let t = 0; t < film; t += 6) {
      show({ ...top, momentAt: top.tick, tick: top.tick + t });
      if (t % 240 === 0) await settle();
      if (part("lost")?.visible !== true) continue;
      if (part("hands")?.visible === true && !seen.includes("hands"))
        seen.push("hands");
      if (part("glitchy")?.visible === true && !seen.includes("glitchy"))
        seen.push("glitchy");
    }
    expect(seen).toEqual(["glitchy", "hands"]);
    expect(part("lost")?.visible).toBe(true);
    let shaders = 0;
    for (const scene of made.scenes) shaders += compile(scene as World);
    expect(shaders).toBeGreaterThan(20);
    // The Depths again: nothing of it is left standing there.
    show(startRun(3));
    expect(part("lost")?.visible).toBe(false);
    view.dispose();
  }, 240_000);

  it("goes from the rocket's belly to the black outside to the hands, each with its own light and lens", () => {
    expect(lostSet(1)).toBeNull();
    expect(lostSet(lostBeats.crack)).toBe("inside");
    expect(lostSet(lostBeats.blast)).toBe("outside");
    expect(lostSet(lostBeats.lands)).toBe("hands");
    const at = (s: number): PlayState =>
      inLair(3, {}, { moment: lostMoment, momentAt: 0, tick: s * 30 });
    expect(lostAir(at(1), 0, 0)).toBeNull();
    expect(lostAir({ ...at(20), moment: 0 }, 0, 0)).toBeNull();
    const skies = [10, 20, 36].map((s) => lostAir(at(s), 0, 0)?.sky);
    expect(new Set(skies).size).toBe(3);
    for (let s = lostBeats.inside; s < lostBeats.end; s += 0.25) {
      const lens = lostShot(s, s);
      expect(lens).toBeGreaterThan(20);
      expect(lens).toBeLessThan(60);
      const { dark, white } = lostVeil(s);
      expect(Math.min(dark, white)).toBeGreaterThanOrEqual(0);
      expect(Math.max(dark, white)).toBeLessThanOrEqual(1);
    }
    expect(lostVeil(lostBeats.end).dark).toBe(1);
    // The rocket ends far off in the face of the sun; Glitchy is not there until it comes, and is all there as it holds them.
    const spot = new Vector3();
    const way = new Vector3();
    rocketAt(1, spot, way);
    expect(spot.z).toBeLessThan(-1_100);
    expect(way.length()).toBeCloseTo(1);
    expect(glitchyAt(lostBeats.crack, 0).here).toBe(0);
    expect(glitchyAt(lostBeats.held, 0).here).toBe(1);
  });
});

describe("Glitchy", () => {
  it("holds every pose it has, and any two mixed, on its own bones", async () => {
    const glitchy = createGlitchy();
    glitchy.pose(limp(0, 1), 0);
    expect(glitchy.ready()).toBe(false);
    glitchy.prepare();
    glitchy.prepare();
    await settle();
    expect(glitchy.ready()).toBe(true);
    const ear = new Vector3();
    const high = [holding(1, 0), limp(1, 1), sleeping(1)].map((pose) => {
      glitchy.pose(pose, 1);
      return glitchy.at("earL", ear, new Vector3(0.2, 0, 0)).y;
    });
    // Up as it holds them; hanging once it is out cold.
    expect(high[0]).toBeGreaterThan((high[1] ?? 9) + 0.02);
    glitchy.pose(mixed(flying(1, 1), shielding(1), 0.5), 1);
    expect(mixed(flying(1, 1), shielding(1), 0).lids).toBeLessThan(0.1);
    expect(mixed(flying(1, 1), shielding(1), 1).lids).toBe(1);
    expect(glitchy.at("nothing", ear)).toEqual(glitchy.group.position);
  });
});

describe("the flute, played for the way up", () => {
  it("is sat up for, breathed into with its eyes shut, and stopped at the first shudder", () => {
    const start = startRun(3);
    const at = (s: number): PlayState => ({
      ...start,
      moment: vaultMoment,
      momentAt: 100,
      tick: 100 + Math.round(s * 30),
      vault: true,
    });
    expect(pipingAt(start)).toBeNull();
    expect(pipingAt(at(2))).toBeCloseTo(2);
    expect(pipingAt(at(pipeTicks / 30 + 0.1))).toBeNull();
    expect(blowing(0.5)).toBe(0);
    expect(blowing(3)).toBeGreaterThan(0.5);
    expect(blowing(pipeBeats.hears + 0.1)).toBe(0);
    const stood = neutral();
    piped(stood, null, 0);
    expect(stood).toEqual(neutral());
    const playing = neutral();
    piped(playing, 3.5, 0);
    expect(playing.rear).toBeGreaterThan(0.8);
    expect(playing.paws[pawFL].free).toBe(1);
    expect(playing.lids).toBeGreaterThan(0.9);
    const startled = neutral();
    piped(startled, 6.6, 0);
    expect(startled.lids).toBeLessThan(0);
    expect(startled.ears).toBeGreaterThan(0.9);
  });

  it("floats and swings before its lips, close up, with notes going up, and then the ceiling comes down", async () => {
    vi.stubGlobal("WebGL2RenderingContext", FakeContext);
    const view = createDepthView(canvas, 1);
    if (view === null) throw new Error("the view was not made");
    const start: PlayState = {
      ...startRun(3),
      moment: vaultMoment,
      momentAt: 500,
      shards: 0x3f_ffff,
      tick: 500,
      vault: true,
      z: -19_000,
    };
    let previous = start;
    const long = momentTicks[vaultMoment] ?? 0;
    expect(long).toBeGreaterThan(pipeTicks + 200);
    const shown: boolean[] = [];
    for (let t = 0; t < long; t += 5) {
      const state = { ...start, tick: 500 + t, world: 500 };
      view.show({
        alpha: 1,
        previous,
        running: true,
        state,
        time: 5_000 + t * 33,
      });
      previous = state;
      if (t % 100 === 0) await settle();
      shown.push(part("piper")?.visible === true);
    }
    expect(shown.filter(Boolean).length).toBeGreaterThan(30);
    expect(shown.at(-1)).toBe(false);
    view.dispose();
  }, 240_000);
});
