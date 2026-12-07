// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { revealMs } from "@frostbite/game-sdk/badges";
import { emblems } from "@frostbite/game-sdk/emblems";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { markNames, pocketMarks } from "../src/page/badge-marks.ts";
import { createView } from "../src/page/view.ts";
import { milestoneIds } from "../src/rules/milestones.ts";
import { surface } from "./support/canvas.ts";

const page = readFileSync(join(import.meta.dirname, "../index.html"), "utf8");
beforeEach(() => {
  document.body.innerHTML = /<body>([\s\S]*)<\/body>/u.exec(page)?.[1] ?? "";
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    surface().context,
  );
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the badges", () => {
  it("strike every milestone the rules decide with an emblem and metal of its own", () => {
    expect(Object.keys(markNames).sort()).toEqual([...milestoneIds].sort());
    expect(pocketMarks("first-egg")).toEqual([emblems.egg, "silver"]);
    expect(pocketMarks("woods-defused")).toEqual([emblems.rocket, "gold"]);
  });

  it("are counted in a gold counter in the line of counts, and each one earned flashes up as a medallion and flies into it", () => {
    const view = createView();
    const readouts = document.querySelector("#readouts");
    const tray = readouts?.querySelector(".badge-tray");
    expect(tray?.textContent).toBe(`0/${String(milestoneIds.length)}`);
    view.collect(["first-egg", "eggs-60"]);
    expect(tray?.querySelector(".badge-count")?.textContent).toBe("2");
    view.badge("fire-breath", "First flame");
    const reveal = document.querySelector(".badge-reveal");
    expect(reveal?.querySelector(".badge-title")?.textContent).toBe(
      "First flame",
    );
    expect(
      reveal
        ?.querySelector(".badge-medal")
        ?.classList.contains("badge-metal-gold"),
    ).toBe(true);
    expect(reveal?.querySelector(".badge-front path")?.getAttribute("d")).toBe(
      emblems.flame.d,
    );
    vi.advanceTimersByTime(revealMs);
    expect(document.querySelector(".badge-reveal")).toBeNull();
    expect(tray?.querySelector(".badge-count")?.textContent).toBe("3");
  });

  it("are counted afresh for another player", () => {
    const view = createView();
    view.collect(["first-egg", "eggs-60"]);
    view.reset(["fire-breath"]);
    expect(document.querySelector(".badge-count")?.textContent).toBe("1");
  });

  it("are shown small while a run is going, clear of the play, and big between runs", () => {
    const view = createView();
    const small = () =>
      document
        .querySelector(".badge-reveal")
        ?.classList.contains("badge-small");
    view.running(true);
    view.badge("first-egg", "First egg");
    expect(small()).toBe(true);
    view.running(false);
    expect(small()).toBe(false);
  });
});
