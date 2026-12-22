// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { EffectName } from "../src/audio.ts";
import { createSpeech, sayingOf } from "../src/page/speech.ts";
import { aftershock } from "../src/quakes.ts";
import { actAt } from "../src/page/opening.ts";
import { braziers, exitLine, runeStones } from "../src/rules/level.ts";
import { momentTicks, readMoment, shakeMoment } from "../src/rules/moments.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { hints, mutters, shouts, warnings } from "../src/script/speech.ts";
import { beats } from "../src/view/opening/blinky.ts";
import { byId, loadPage, recorder } from "./support/dom.ts";

// The dragon speaking: a warning at each shock, worse each time; a word about each thing it meets, once; a mutter at each aftershock; and
// its shouts in the escape, typed out in its own voice.
beforeEach(() => {
  loadPage();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => recorder().context as never,
  );
});

const start = startRun(3);
const far: PlayState = { ...start, tick: 100, x: 0, z: 9_000 };
const none = new Set<string>();

describe("what the dragon says", () => {
  it("warns as each egg shakes the Depths, more frightened every time", () => {
    const texts = [0, 1].map((k) => {
      const shaking: PlayState = {
        ...far,
        eggs: k === 0 ? 0b01 : 0b11,
        moment: shakeMoment + k,
        momentAt: 100,
      };
      const said = sayingOf(far, shaking, none);
      expect(said?.breaksIn).toBe(true);
      return said?.line;
    });
    expect(texts).toEqual([warnings[0], warnings[1]]);
    expect(texts.map((line) => line?.mood)).toEqual(["worried", "urgent"]);
    const falling: PlayState = { ...far, escapeAt: 101, phase: "escape" };
    expect(sayingOf(far, falling, none)?.line).toBe(warnings[2]);
  });

  it("says what a thing is for the first time it comes near it, and never again", () => {
    const cold = braziers[0] ?? { x: 0, z: 0 };
    const there: PlayState = { ...far, x: cold.x + 900, z: cold.z };
    const said = new Set(["begin", "trap", "wall", "egg", "rune", "vine"]);
    expect(sayingOf(there, there, said)?.line).toBe(hints.brazier);
    said.add("brazier");
    expect(sayingOf(there, there, said)).toBeNull();
    const stone = runeStones[0] ?? { x: 0, z: 0 };
    const by: PlayState = { ...far, x: stone.x, z: stone.z + 1_000 };
    expect(sayingOf(by, by, new Set(["begin"]))?.key).toBe("rune");
    expect(sayingOf(far, far, none)?.key).toBe("begin");
  });

  it("mutters at the aftershocks, which come only once an egg is lifted, and oftener with two", () => {
    const at = (tick: number, eggs: number): PlayState => ({
      ...far,
      eggs,
      tick,
    });
    expect(aftershock(at(749, 0), at(750, 0))).toBeNull();
    expect(aftershock(at(749, 1), at(750, 1))).toBe(1);
    expect(aftershock(at(839, 3), at(840, 3))).toBe(2);
    expect(aftershock(at(750, 1), at(751, 1))).toBeNull();
    expect(aftershock(at(749, 0), at(750, 1))).toBeNull();
    const one = sayingOf(at(749, 1), at(750, 1), none);
    expect(one?.breaksIn).toBe(false);
    expect(mutters[1]).toContain(one?.line);
    expect(mutters[2]).toContain(sayingOf(at(839, 3), at(840, 3), none)?.line);
  });

  it("shouts in the escape, and breathes out once it is through", () => {
    const run: PlayState = {
      ...far,
      escapeAt: 0,
      front: 0,
      phase: "escape",
      tick: 900,
      x: -20_000,
    };
    expect(sayingOf(run, { ...run, front: -18_000 }, none)?.line).toBe(
      shouts.behind,
    );
    const half = { ...run, x: exitLine / 2 - 4_000 };
    expect(sayingOf(half, half, new Set(["behind"]))?.line).toBe(shouts.half);
    expect(sayingOf(run, run, none)).toBeNull();
    const out: PlayState = { ...run, phase: "out" };
    expect(sayingOf(run, out, none)?.line).toBe(shouts.out);
    expect(sayingOf(out, out, new Set(["out"]))).toBeNull();
    expect(sayingOf(out, { ...out, phase: "hatching" }, none)).toBeNull();
  });

  it("types it out in its own voice, then falls silent", () => {
    const voice = vi.fn<(effect: EffectName) => void>();
    const speech = createSpeech(voice);
    speech.speaker("Pinky");
    expect(byId("speech-name").textContent).toBe("Pinky");
    speech.show(far, 0);
    expect(byId("speech").hidden).toBe(false);
    expect(byId("speech-heard").textContent).toBe(hints.begin.text);
    speech.show({ ...far, tick: 130 }, 1_000);
    const typed = byId("speech-words").textContent ?? "";
    expect(typed.length).toBeGreaterThan(20);
    expect(hints.begin.text.startsWith(typed)).toBe(true);
    expect(voice).toHaveBeenCalled();
    speech.show({ ...far, tick: 400 }, 9_000);
    expect(byId("speech").hidden).toBe(true);
    // A shock breaks in on anything, with a roar if it is a bad one.
    voice.mockClear();
    speech.show(
      { ...far, eggs: 3, moment: shakeMoment + 1, momentAt: 401, tick: 401 },
      9_100,
    );
    expect(byId("speech").dataset.mood).toBe("urgent");
    expect(voice).toHaveBeenCalledWith("roar");
    speech.show({ ...far, ended: true, tick: 402 }, 9_200);
    expect(byId("speech").hidden).toBe(true);
    // A fresh run has it all to say again.
    speech.show({ ...far, tick: 1 }, 9_300);
    speech.show(far, 9_400);
    expect(byId("speech-heard").textContent).toBe(hints.begin.text);
  });

  it("only murmurs while it reads, a syllable for each word", () => {
    const voice = vi.fn<(effect: EffectName) => void>();
    const speech = createSpeech(voice);
    for (let k = 0; k < (momentTicks[readMoment] ?? 0); k += 1)
      speech.show(
        { ...far, moment: readMoment, momentAt: 200, tick: 200 + k },
        k * 33,
      );
    expect(voice.mock.calls.length).toBeGreaterThan(5);
    expect(byId("speech").hidden).toBe(true);
  });
});

describe("Blinky and the title", () => {
  it("rocks it at each swat, then has it make room", () => {
    expect(actAt(1)).toBe("");
    expect(actAt(beats.swats[0] + 0.01)).toBe("swat-1");
    expect(actAt(beats.swats[1] + 0.01)).toBe("swat-2");
    expect(actAt(beats.trot + 0.01)).toBe("glass");
  });
});
