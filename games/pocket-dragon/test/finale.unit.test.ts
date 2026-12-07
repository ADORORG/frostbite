import { describe, expect, it } from "vitest";

import { woodsSounds } from "../src/feedback.ts";
import { playScene, sceneTicks } from "../src/rules/woods/scenes.ts";
import type { WoodsState } from "../src/rules/woods/types.ts";
import {
  backLift,
  burnAt,
  confettiShare,
  fireBlob,
  fireFrom,
  getawayAt,
  giantAt,
} from "../src/screen/finale-end.ts";
import {
  between,
  crackShare,
  defuSpot,
  eggAt,
  finaleShare,
  giantSpot,
  hatching,
  hatchlingAt,
  hatchlingColour,
  hatchlingCount,
  hopShare,
  landing,
  mergeGlow,
  rocketSpot,
  shellAt,
  spilled,
} from "../src/screen/finale.ts";
import { inLair } from "./support/woods-outside.ts";

// The finale's choreography, which both views draw: eight beats, from the rocket's eggs spilling out to DeFu fleeing.
const every = Array.from({ length: hatchlingCount }, (_, at) => at);
const onFloor = (place: { readonly x: number; readonly y: number }): boolean =>
  place.x >= 1.6 && place.x <= 26.4 && place.y >= 3.2 && place.y <= 9.5;
const defused = (tick: number, scene: WoodsState["scene"]): WoodsState =>
  inLair({}, { finishTick: 100, outcome: "defused", scene, tick });

describe("the finale's choreography", () => {
  it("plays while the defused rocket's scene does, and stays at its end once that is over; it never plays for a launch", () => {
    const peace = { id: "peace", start: 100 } as const;
    expect(finaleShare(inLair())).toBeNull();
    expect(finaleShare(defused(100, peace))).toBe(0);
    expect(finaleShare(defused(100 + sceneTicks.peace / 2, peace))).toBe(0.5);
    expect(finaleShare(defused(100 + sceneTicks.peace * 2, peace))).toBe(1);
    expect(finaleShare(defused(5_000, null))).toBe(1);
    expect(
      finaleShare(
        inLair(
          {},
          { outcome: "launched", scene: { id: "launch", start: 0 }, tick: 10 },
        ),
      ),
    ).toBeNull();
    expect(between(0.5, 0, 1)).toBe(0.5);
    expect(between(-1, 0, 1)).toBe(0);
    expect(between(2, 0, 1)).toBe(1);
  });

  it("cracks the rocket open, pours every egg out of it in turn, and lays them all over the hall's floor", () => {
    expect(crackShare).toBeLessThan(0.05);
    expect(spilled(0)).toBe(0);
    expect(spilled(0.22)).toBe(1);
    expect(every.map((at) => eggAt(at, 0.04))).toEqual(every.map(() => null));
    const first = eggAt(0, 0.06);
    expect(first?.lift).toBeGreaterThan(0.5);
    expect(eggAt(hatchlingCount - 1, 0.06)).toBeNull();
    const lying = every.map((at) => eggAt(at, 0.24));
    expect(lying.every((egg) => egg !== null)).toBe(true);
    for (const [at, egg] of lying.entries()) {
      expect(egg?.x).toBeCloseTo(landing(at).x);
      expect(egg?.lift).toBeCloseTo(landing(at).lift);
      expect(onFloor(landing(at))).toBe(true);
    }
    const spread = every.map((at) => landing(at).x);
    expect(Math.max(...spread) - Math.min(...spread)).toBeGreaterThan(15);
    expect(every.some((at) => landing(at).lift > 0)).toBe(true);
  });

  it("wobbles each egg harder until it hatches, flings its shell apart and lets out a hatchling where it lay", () => {
    for (const at of [0, 17, 71]) {
      const hatch = hatching(at);
      expect(hatch).toBeGreaterThanOrEqual(0.27);
      expect(hatch).toBeLessThan(0.37);
      expect(eggAt(at, hatch - 0.05)?.crack).toBe(0);
      expect(eggAt(at, hatch - 0.01)?.crack).toBeGreaterThan(0.5);
      expect(eggAt(at, hatch)).toBeNull();
      expect(shellAt(at, hatch - 0.001)).toBeNull();
      expect(shellAt(at, hatch + 0.01)?.open).toBeGreaterThan(0);
      expect(shellAt(at, hatch + 0.03)).toBeNull();
      const born = hatchlingAt(at, hatch);
      expect(born?.x).toBeCloseTo(landing(at).x);
      expect(born?.size).toBe(0.5);
      expect(hatchlingAt(at, hatch + 0.02)?.size).toBe(1);
    }
    expect(hatchlingAt(5, hatching(5) - 0.001)).toBeNull();
    expect(hatchlingColour(0)[0]).not.toBe(hatchlingColour(1)[0]);
  });

  it("runs the hatchlings round the hall, then spirals them into the giant's spot, where they shrink away", () => {
    const now = every.map((at) => hatchlingAt(at, 0.42));
    expect(now.every((one) => one !== null && onFloor(one))).toBe(true);
    const later = every.map((at) => hatchlingAt(at, 0.45));
    const moved = later.filter(
      (one, at) => Math.abs((one?.x ?? 0) - (now[at]?.x ?? 0)) > 0.05,
    );
    expect(moved.length).toBeGreaterThan(hatchlingCount / 2);
    expect(
      new Set(now.map((one) => Math.round(one?.facing ?? 0))).size,
    ).toBeGreaterThan(2);
    const near = (at: number, share: number): number => {
      const one = hatchlingAt(at, share);
      return one === null
        ? 0
        : Math.hypot(one.x - giantSpot.x, one.y - giantSpot.y);
    };
    expect(near(3, 0.57)).toBeLessThan(near(3, 0.5));
    expect(every.map((at) => hatchlingAt(at, 0.62))).toEqual(
      every.map(() => null),
    );
    expect(mergeGlow(0.45)).toBe(0);
    expect(mergeGlow(0.58)).toBe(1);
    expect(mergeGlow(0.7)).toBe(0);
  });

  it("grows the giant facing the camera, turns it to breathe fire on the rocket, to watch DeFu go, and back to the camera", () => {
    expect(giantAt(0.52)).toBeNull();
    expect(giantAt(0.6)?.facing).toBe(0);
    expect(giantAt(0.63)?.grown).toBe(1);
    const breathing = giantAt(0.7);
    expect(breathing?.breath).toBe(1);
    const toRocket = Math.atan2(
      rocketSpot.x - giantSpot.x,
      rocketSpot.y - giantSpot.y,
    );
    expect(breathing?.facing).toBeCloseTo(toRocket);
    expect(giantAt(fireFrom - 0.001)?.breath).toBe(0);
    expect(giantAt(0.76)?.breath).toBe(0);
    const toDefu = Math.atan2(
      defuSpot.x - giantSpot.x,
      defuSpot.y - giantSpot.y,
    );
    expect(giantAt(0.88)?.facing).toBeCloseTo(toDefu);
    expect(giantAt(1)?.facing).toBe(0);
    const mouth = { lift: 2, x: 17, y: 7 };
    const blobs = Array.from({ length: 40 }, (_, at) =>
      fireBlob(mouth, at, 40, 0.7),
    );
    const nearest = blobs.reduce((best, blob) =>
      blob.size < best.size ? blob : best,
    );
    const farthest = blobs.reduce((best, blob) =>
      blob.size > best.size ? blob : best,
    );
    expect(Math.hypot(nearest.x - mouth.x, nearest.y - mouth.y)).toBeLessThan(
      0.5,
    );
    expect(
      Math.hypot(farthest.x - rocketSpot.x, farthest.y - rocketSpot.y),
    ).toBeLessThan(0.6);
  });

  it("chars the rocket, sets it aflame and topples it, then lets the flames die and the smoke clear", () => {
    expect(burnAt(0.6)).toEqual({ char: 0, fall: 0, flames: 0, smoke: 0 });
    const blazing = burnAt(0.7);
    expect(blazing.flames).toBe(1);
    expect(blazing.char).toBeGreaterThan(0);
    expect(blazing.fall).toBe(0);
    expect(burnAt(0.77).fall).toBe(1);
    expect(burnAt(1)).toEqual({ char: 1, fall: 1, flames: 0, smoke: 0 });
  });

  it("brings DeFu's tiger dragon down beside her, puts her on its back and flies them both off into the sky", () => {
    expect(getawayAt(0.7)).toEqual({
      defu: { ...defuSpot, riding: false },
      tiger: null,
    });
    const coming = getawayAt(0.76).tiger;
    expect(coming?.flying).toBe(true);
    expect(coming?.lift).toBeGreaterThan(3);
    const perched = getawayAt(0.82);
    expect(perched.tiger).toMatchObject({ flying: false, lift: 0 });
    expect(perched.defu?.riding).toBe(false);
    expect(getawayAt(hopShare - 0.001).defu).toEqual({
      ...defuSpot,
      riding: false,
    });
    const riding = getawayAt(0.86);
    expect(riding.defu?.riding).toBe(true);
    expect(riding.defu?.lift).toBeCloseTo((riding.tiger?.lift ?? 0) + backLift);
    const leaving = getawayAt(0.95);
    expect(leaving.tiger?.lift).toBeGreaterThan(5);
    expect(leaving.tiger?.y).toBeLessThan(defuSpot.y - 4);
    expect(leaving.defu?.x).toBeCloseTo(leaving.tiger?.x ?? 0);
    expect(getawayAt(0.98)).toEqual({ defu: null, tiger: null });
    expect(confettiShare(null)).toBeNull();
    expect(confettiShare(0.8)).toBeNull();
    expect(confettiShare(1)).toBe(1);
  });

  it("is heard: the fanfare as it begins, then the glass, the hatching, the merging, the fire, the fall and the tiger's swoops", () => {
    const out = inLair();
    const ending = playScene(out, "peace");
    expect(woodsSounds(out, ending)).toEqual(["finish"]);
    const at = (share: number): WoodsState => ({
      ...ending,
      tick: ending.tick + Math.round(share * sceneTicks.peace),
    });
    const heard = (from: number, to: number) => woodsSounds(at(from), at(to));
    expect(heard(0, crackShare + 0.005)).toEqual(["open"]);
    expect(heard(0.29, 0.31)).toEqual(["freed"]);
    expect(heard(0.51, 0.53)).toEqual(["grow"]);
    expect(heard(0.65, 0.66)).toEqual(["blaze"]);
    expect(heard(0.71, 0.73)).toEqual(["blast"]);
    expect(heard(0.75, 0.77)).toEqual(["whoosh"]);
    expect(heard(0.87, 0.89)).toEqual(["whoosh"]);
    expect(heard(0.4, 0.45)).toEqual([]);
  });
});
