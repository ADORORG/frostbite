// @vitest-environment jsdom
import { revealMs } from "@frostbite/game-sdk/badges";
import { emblems } from "@frostbite/game-sdk/emblems";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { milestones } from "../src/rules/milestones.ts";
import { markNames } from "../src/ui/badge-marks.ts";
import { createEarned } from "../src/ui/earned.ts";
import { byId, loadPage } from "./support/dom.ts";

beforeEach(() => {
  loadPage();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

const made = () =>
  createEarned({
    list: byId("earned", HTMLUListElement),
    spot: byId("badge-spot", HTMLDivElement),
    tray: byId("readouts", HTMLParagraphElement),
  });
const tray = () => document.querySelector("#readouts > .badge-tray");

describe("the badges, as a run earns them", () => {
  it("strike every milestone, and no other, as a medallion of its own", () => {
    expect(Object.keys(markNames).sort()).toEqual(
      milestones.map(({ id }) => id).sort(),
    );
  });

  it("count in a gold tray at the end of the readouts, from what the player has already", () => {
    const earned = made();
    expect(tray()?.textContent).toBe(`0/${String(milestones.length)}`);
    earned.recount(["first-egg", "first-key"]);
    expect(tray()?.querySelector(".badge-count")?.textContent).toBe("2");
    expect(tray()?.getAttribute("aria-label")).toBe(
      `Badges collected: 2 of ${String(milestones.length)}`,
    );
    // Another player: their badges in place of those counted.
    earned.recount(["first-egg"]);
    expect(tray()?.querySelector(".badge-count")?.textContent).toBe("1");
  });

  it("land one big over the sky, struck in its metal, then fly into the tray, which counts it", () => {
    const earned = made();
    earned.earn("first-crystal", "First spark");
    const reveal = document.querySelector(".badge-reveal");
    expect(reveal?.querySelector(".badge-title")?.textContent).toBe(
      "First spark",
    );
    expect(reveal?.querySelector(".badge-kicker")?.textContent).toBe(
      "New badge",
    );
    expect(
      reveal
        ?.querySelector(".badge-medal.badge-metal-silver path")
        ?.getAttribute("d"),
    ).toBe(emblems.diamond.d);
    expect(tray()?.querySelector(".badge-count")?.textContent).toBe("0");
    expect(
      [...byId("earned", HTMLUListElement).children].map((item) =>
        item.getAttribute("data-milestone"),
      ),
    ).toEqual(["first-crystal"]);
    vi.advanceTimersByTime(revealMs);
    expect(document.querySelector(".badge-reveal")).toBeNull();
    expect(tray()?.querySelector(".badge-count")?.textContent).toBe("1");
    expect(earned.titles()).toEqual(["First spark"]);
  });

  it("land small while a run goes, clear of the play, and big once it is over", () => {
    const earned = made();
    const reveal = () => document.querySelector(".badge-reveal");
    earned.playing(true);
    earned.earn("floe-clear", "Floe swept");
    expect(reveal()?.classList).toContain("badge-small");
    vi.advanceTimersByTime(revealMs);
    earned.playing(false);
    earned.earn("swift-floe", "Swift floe");
    expect(reveal()?.classList).not.toContain("badge-small");
    vi.advanceTimersByTime(revealMs);
  });

  it("reveal badges earned together one after another, and start a new run with none earned in it", () => {
    const earned = made();
    earned.earn("floe-clear", "Floe swept");
    earned.earn("swift-floe", "Swift floe");
    expect(document.querySelectorAll(".badge-reveal")).toHaveLength(1);
    expect(
      document.querySelector(".badge-reveal .badge-medal")?.classList,
    ).toContain("badge-metal-gold");
    vi.advanceTimersByTime(revealMs);
    expect(document.querySelector(".badge-title")?.textContent).toBe(
      "Swift floe",
    );
    vi.advanceTimersByTime(revealMs);
    expect(tray()?.querySelector(".badge-count")?.textContent).toBe("2");
    earned.reset();
    expect(earned.titles()).toEqual([]);
    expect(byId("earned", HTMLUListElement).children).toHaveLength(0);
  });
});
