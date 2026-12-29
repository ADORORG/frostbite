// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { EffectName } from "../src/audio.ts";
import { flightFor, type Scene } from "../src/encore.ts";
import {
  createLeaving,
  flightSounds,
  titleStays,
} from "../src/page/leaving.ts";
import { seated } from "../src/riding.ts";
import { finaleWords, flightLines } from "../src/script/finale.ts";
import { byId, loadPage } from "./support/dom.ts";

// The last flight as the page has it: its sounds and what is said, each at its moment; the title over the morning; and the way back.
let now = 0;
beforeEach(() => {
  loadPage();
  now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
});
const at = (more: Partial<Scene>): Scene => ({
  behind: false,
  blowing: false,
  got: 0,
  gotAt: -999,
  mood: "fly",
  said: 0,
  since: 0,
  stead: seated,
  ticks: 0,
  ...more,
});
const press = (code: string): void =>
  void window.dispatchEvent(new KeyboardEvent("keydown", { code }));

describe("the last flight", () => {
  it("is heard and spoken of all the way, each thing once, and ends on the title", () => {
    const heard: EffectName[] = [];
    const choose = vi.fn();
    const leaving = createLeaving((effect) => heard.push(effect), choose);
    leaving.begin(1_234, true);
    expect(byId("finale-score").textContent).toBe(`${finaleWords.best}: 1234`);
    expect(leaving.show(at({ mood: "ride" }), null)).toBeNull();
    const said: unknown[] = [];
    let before = at({ mood: "ride" });
    for (let ticks = 0; ticks < flightFor; ticks += 1) {
      const scene = at({ ticks });
      const line = leaving.show(scene, before);
      if (line !== null) said.push(line);
      before = scene;
    }
    expect(said).toEqual(flightLines.map(([, line]) => line));
    expect(heard).toEqual(flightSounds.map(([, effect]) => effect));
    expect(byId("finale").hidden).toBe(true);
    const title = at({ mood: "title", since: flightFor, ticks: flightFor });
    expect(leaving.show(title, before)).toBeNull();
    expect(byId("finale").hidden).toBe(false);
    expect(byId("finale-on").textContent).not.toBe("");
    expect(heard.at(-1)).toBe("thunder");
    // A press counts once it has been seen; and it goes by itself in the end.
    press("Space");
    expect(choose).not.toHaveBeenCalled();
    now = 2_000;
    press("KeyQ");
    expect(choose).not.toHaveBeenCalled();
    press("Space");
    byId("finale").click();
    expect(choose).toHaveBeenCalledTimes(2);
    leaving.show({ ...title, ticks: title.ticks + titleStays }, title);
    expect(choose).toHaveBeenCalledTimes(3);
    leaving.end();
    expect(byId("finale").hidden).toBe(true);
    press("Space");
    expect(choose).toHaveBeenCalledTimes(3);
  });

  it("cut short, goes to its song and its title, without all it would have been heard to do", () => {
    const heard: EffectName[] = [];
    const leaving = createLeaving((effect) => heard.push(effect), vi.fn());
    leaving.begin(9, false);
    expect(byId("finale-score").textContent).toBe(`${finaleWords.score}: 9`);
    const early = at({ ticks: 60 });
    leaving.show(at({ mood: "title", since: 61, ticks: 61 }), early);
    expect(heard).toEqual(["homeSong", "thunder"]);
    // Down again (another run): the title goes.
    leaving.show(at({ mood: "rest" }), null);
    expect(byId("finale").hidden).toBe(true);
  });
});
