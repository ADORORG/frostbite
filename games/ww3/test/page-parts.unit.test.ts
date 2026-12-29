// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import { effects, themeTrack, track } from "../src/audio.ts";
import { createHands } from "../src/controls.ts";
import { freshSave, plain, restoreSave, savedWith } from "../src/progress.ts";
import { roster } from "../src/roster/index.ts";
import { milestoneIds } from "../src/rules/road/flags.ts";
import { noStick } from "../src/rules/constants.ts";
import { createBadges, flyMs, revealMs } from "../src/ui/badges.ts";
import { markOf } from "../src/ui/emblems.ts";
import { finishShader } from "../src/view/finish.ts";
import {
  createLadder,
  isSoftware,
  qualityAt,
  startingQuality,
} from "../src/view/quality.ts";

// The page's smaller parts in jsdom: the hands (keys, the touch pad, a gamepad), the save read back field by field, the sound as data,
// the quality ladder, the flashy badges, the $DUN receipts and the world feed.

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe("the hands", () => {
  const key = (type: "keydown" | "keyup", code: string, repeat = false) =>
    window.dispatchEvent(new KeyboardEvent(type, { code, repeat }));

  it("turn held keys into a direction, buttons and the menu's keys", () => {
    const pressed: number[] = [];
    const menu: string[] = [];
    const hands = createHands(window, {
      menu: (name) => menu.push(name),
      press: (button) => pressed.push(button),
    });
    expect(hands.stick()).toBe(noStick);
    key("keydown", "ArrowRight");
    expect(hands.stick()).toBe(0);
    key("keydown", "KeyW");
    expect(hands.stick()).toBe(1);
    key("keyup", "ArrowRight");
    expect(hands.stick()).toBe(2);
    window.dispatchEvent(new Event("blur"));
    expect(hands.stick()).toBe(noStick);
    key("keydown", "KeyA");
    key("keydown", "ArrowDown");
    expect(hands.stick()).toBe(5);
    key("keyup", "KeyJ");
    key("keyup", "KeyA");
    key("keyup", "ArrowDown");
    expect(hands.stick()).toBe(noStick);
    for (const code of [
      "KeyJ",
      "KeyK",
      "KeyL",
      "Space",
      "Enter",
      "Escape",
      "KeyP",
    ])
      key("keydown", code);
    key("keydown", "KeyJ", true);
    expect(pressed).toEqual([0, 1, 2, 0]);
    expect(menu).toEqual(["right", "down", "enter", "back", "pause"]);
  });

  it("read a thumb on the touch pad and its three buttons", () => {
    const pressed: number[] = [];
    const hands = createHands(window, {
      menu: () => undefined,
      press: (button) => pressed.push(button),
    });
    const box = document.createElement("div");
    hands.pad(box);
    const area = box.querySelector<HTMLElement>(".pad-stick");
    if (area === null) throw new Error("no pad");
    area.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
    let captured = false;
    area.setPointerCapture = () => {
      captured = true;
    };
    area.hasPointerCapture = () => captured;
    const at = (type: string, clientX: number, clientY: number) =>
      area.dispatchEvent(new MouseEvent(type, { clientX, clientY }));
    at("pointerdown", 100, 50);
    expect(hands.stick()).toBe(0);
    at("pointermove", 50, 0);
    expect(hands.stick()).toBe(2);
    at("pointerup", 50, 0);
    expect(hands.stick()).toBe(noStick);
    captured = false;
    at("pointermove", 0, 50);
    expect(hands.stick()).toBe(noStick);
    at("pointercancel", 0, 50);
    for (const made of box.querySelectorAll("button"))
      made.dispatchEvent(new MouseEvent("pointerdown"));
    expect(pressed).toEqual([0, 1, 2]);
  });

  it("poll a gamepad's stick, pad and buttons, each press once", () => {
    const pressed: number[] = [];
    const menu: string[] = [];
    const hands = createHands(window, {
      menu: (name) => menu.push(name),
      press: (button) => pressed.push(button),
    });
    const button = (on: boolean) => ({
      pressed: on,
      touched: on,
      value: on ? 1 : 0,
    });
    const pad = (down: readonly number[], axes: readonly number[]) => ({
      axes,
      buttons: Array.from({ length: 16 }, (_, at) => button(down.includes(at))),
    });
    let pads: unknown[] = [null, pad([0, 3, 9, 12], [0, 0])];
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => pads,
    });
    hands.poll();
    hands.poll();
    expect(hands.stick()).toBe(2);
    expect(pressed).toEqual([0, 2]);
    expect(menu).toEqual(["pause"]);
    pads = [pad([], [-1, 0])];
    hands.poll();
    expect(hands.stick()).toBe(4);
    pads = [pad([13, 15], [])];
    hands.poll();
    expect(hands.stick()).toBe(7);
    pads = [pad([14], [])];
    hands.poll();
    expect(hands.stick()).toBe(4);
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: undefined,
    });
    hands.poll();
  });
});

describe("the save", () => {
  it("reads back field by field, and falls back on anything malformed", () => {
    expect(restoreSave(null)).toBe(freshSave);
    expect(restoreSave([1])).toBe(freshSave);
    const back = restoreSave({
      best: 120,
      bling: { "3": 4, "7": 0, "300": 2, x: 1, "9": 9 },
      legends: true,
      sound: { music: true },
    });
    expect(back).toEqual({
      best: 120,
      bling: { 3: 4 },
      legends: true,
      sound: { music: true },
    });
    expect(
      restoreSave({ best: -1, bling: [], legends: "yes", sound: () => 1 }),
    ).toEqual({ ...freshSave, sound: null });
    expect(savedWith({ ...back, bling: { 3: 4, 5: 0 } })).toEqual({
      best: 120,
      bling: { "3": 4 },
      legends: true,
      sound: { music: true },
    });
    expect(plain(Symbol("x"))).toBeNull();
  });
});

describe("the sound", () => {
  it("gives every wrestler a theme in time and in tune", () => {
    for (const wrestler of roster) {
      const theme = themeTrack(wrestler.fighter.id, wrestler.theme);
      expect(theme.tempo).toBeGreaterThanOrEqual(70);
      expect(theme.voices.length).toBe(2);
    }
    expect(track.voices.length).toBeGreaterThan(0);
    expect(Object.keys(effects)).toContain("coinIn");
  });
});

describe("the quality ladder", () => {
  it("starts by the machine, steps down on slow frames and up on quick ones", () => {
    expect(startingQuality(false, true)).toBe(0);
    expect(startingQuality(true, false)).toBe(1);
    expect(startingQuality(false, false)).toBe(2);
    const ladder = createLadder(2);
    for (let frame = 0; frame < 200; frame += 1) ladder.frame(60);
    expect(ladder.step()).toBeLessThan(2);
    expect(ladder.step()).toBe(0);
    // It does not climb back to a step it fell from; one that never fell goes to the top.
    for (let frame = 0; frame < 4_000; frame += 1) ladder.frame(8);
    expect(ladder.step()).toBe(0);
    const quick = createLadder(2);
    for (let frame = 0; frame < 4_000; frame += 1) quick.frame(8);
    expect(quick.step()).toBe(3);
    expect(qualityAt(99)).toEqual(qualityAt(3));
    // Crisp at every step: never fewer pixels than the screen's, smooth edges above the bottom step, and a finish with no brush or grain.
    for (let step = 0; step < 4; step += 1)
      expect(qualityAt(step).pixels).toBeGreaterThanOrEqual(1);
    expect(qualityAt(2).samples).toBe(4);
    expect(Object.keys(finishShader.uniforms).sort()).toEqual([
      "flash",
      "flashColour",
      "tDiffuse",
    ]);
  });

  it("tells software drawing from hardware by what the context says it runs on", () => {
    const context = (name: string | null) => ({
      getExtension: () =>
        name === null ? null : { UNMASKED_RENDERER_WEBGL: 7 },
      getParameter: () => name,
    });
    expect(isSoftware(context("Google SwiftShader"))).toBe(true);
    expect(isSoftware(context("ANGLE (Apple M2)"))).toBe(false);
    expect(isSoftware(context(null))).toBe(false);
    expect(
      isSoftware({
        getExtension: () => {
          throw new Error("lost");
        },
        getParameter: () => null,
      }),
    ).toBe(false);
  });
});

describe("the flashy badges", () => {
  it("start over for another player, whatever was still being revealed for the last", () => {
    vi.useFakeTimers();
    const stage = document.createElement("div");
    document.body.append(stage);
    const badges = createBadges(stage, milestoneIds.length);
    const count = () => stage.querySelector(".badges-count")?.textContent;
    badges.collect(["golden-invite", "kick-out"]);
    badges.earn("moon-shot", "Moon Shot");
    badges.earn("picks-right", "Picks Right");
    badges.collect(["kick-out"]);
    expect(count()).toBe("1");
    vi.advanceTimersByTime(revealMs + 800);
    expect(count()).toBe("1");
    expect(stage.querySelector(".reveal")).toBeNull();
  });

  it("count the collected, reveal each new one as a coin with confetti, then fly it to the tray one after another", () => {
    vi.useFakeTimers();
    const stage = document.createElement("div");
    document.body.append(stage);
    const badges = createBadges(stage, milestoneIds.length);
    badges.collect(["golden-invite", "kick-out"]);
    expect(stage.querySelector(".badges-count")?.textContent).toBe("2");
    badges.earn("moon-shot", "Moon Shot");
    badges.earn("kick-out", "Kick Out");
    expect(stage.querySelector(".reveal-title")?.textContent).toBe("Moon Shot");
    expect(stage.querySelectorAll(".confetto").length).toBeGreaterThan(30);
    expect(stage.querySelector(".badges-count")?.textContent).toBe("2");
    vi.advanceTimersByTime(flyMs);
    expect(stage.querySelector(".reveal")?.classList.contains("fly")).toBe(
      true,
    );
    vi.advanceTimersByTime(revealMs - flyMs);
    expect(stage.querySelector(".reveal-kicker")?.textContent).toBe(
      "Milestone earned",
    );
    vi.advanceTimersByTime(revealMs + 800);
    expect(stage.querySelector(".reveal")).toBeNull();
    expect(stage.querySelector(".badges")?.classList.contains("bump")).toBe(
      false,
    );
    for (const id of milestoneIds)
      expect(markOf(id)[0].d.length).toBeGreaterThan(5);
    expect(markOf("not-a-milestone")[1]).toBe("gold");
  });
});
