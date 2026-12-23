// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createBadges, flyMs, revealMs } from "../src/badges.ts";
import { emblems, marksOf, plainMark } from "../src/emblems.ts";

// A picture the page shows 400x225 at (10, 20), and a line of readouts above it.
function setUp() {
  document.body.innerHTML =
    '<main><p id="readouts"></p><div id="stage"></div></main>';
  const stage = document.querySelector<HTMLElement>("#stage");
  const readouts = document.querySelector<HTMLElement>("#readouts");
  if (stage === null || readouts === null) throw new Error("no page");
  stage.getBoundingClientRect = () =>
    ({ height: 225, left: 10, top: 20, width: 400 }) as DOMRect;
  return { readouts, stage };
}
const shown = () => document.querySelector<HTMLElement>(".badge-reveal");
const text = (name: string) =>
  document.querySelector(`.badge-reveal .${name}`)?.textContent;
const counted = () => document.querySelector(".badge-count")?.textContent;

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("a game's badges", () => {
  it("counts those collected in a tray in the picture's corner, or in the line of readouts the game gives it", () => {
    const { readouts, stage } = setUp();
    const badges = createBadges(stage, { total: 40 });
    const tray = stage.querySelector(".badge-tray");
    expect(stage.classList.contains("badge-stage")).toBe(true);
    expect(tray?.classList.contains("badge-corner")).toBe(true);
    expect(counted()).toBe("0");
    expect(tray?.textContent).toBe("0/40");
    badges.collect(["a", "b", "a"]);
    expect(counted()).toBe("2");
    expect(tray?.getAttribute("aria-label")).toBe("Badges collected: 2 of 40");
    const again = setUp();
    createBadges(again.stage, { total: 9, tray: again.readouts });
    expect(again.readouts.querySelector(".badge-tray")).not.toBeNull();
    expect(again.stage.classList.contains("badge-stage")).toBe(false);
    expect(readouts.querySelector(".badge-tray")).toBeNull();
  });

  it("reveals one earned over the picture, struck with its emblem and metal, then flies it to the tray and counts it", () => {
    const { readouts, stage } = setUp();
    const badges = createBadges(stage, {
      markOf: marksOf({ "first-egg": ["egg", "ice"] }),
      total: 40,
      tray: readouts,
    });
    badges.earn("first-egg", "First egg");
    const reveal = shown();
    expect(reveal?.parentElement).toBe(document.body);
    expect(reveal?.getAttribute("role")).toBe("status");
    expect(reveal?.style.getPropertyValue("--left")).toBe("10px");
    expect(reveal?.style.getPropertyValue("--top")).toBe("20px");
    expect(reveal?.style.getPropertyValue("--width")).toBe("400px");
    expect(reveal?.style.getPropertyValue("--height")).toBe("225px");
    const medal = reveal?.querySelector<HTMLElement>(".badge-medal");
    expect(medal?.classList.contains("badge-metal-ice")).toBe(true);
    expect(medal?.querySelectorAll(".badge-rim")).toHaveLength(8);
    expect(medal?.querySelectorAll(".badge-glint")).toHaveLength(14);
    expect(reveal?.querySelectorAll(".badge-confetto")).toHaveLength(64);
    expect(medal?.querySelector(".badge-front path")?.getAttribute("d")).toBe(
      emblems.egg.d,
    );
    expect(text("badge-kicker")).toBe("New badge");
    expect(text("badge-title")).toBe("First egg");
    expect(text("badge-number")).toBe("1 of 40 collected");
    expect(counted()).toBe("0");
    const tray = readouts.querySelector<HTMLElement>(".badge-tray");
    if (medal === null || medal === undefined || tray === null)
      throw new Error("no medallion or tray");
    medal.getBoundingClientRect = () =>
      ({ height: 100, left: 160, top: 60, width: 100 }) as DOMRect;
    tray.getBoundingClientRect = () =>
      ({ height: 20, left: 300, top: 0, width: 60 }) as DOMRect;
    vi.advanceTimersByTime(flyMs);
    expect(reveal?.classList.contains("badge-fly")).toBe(true);
    expect(reveal?.style.getPropertyValue("--fly-x")).toBe("120px");
    expect(reveal?.style.getPropertyValue("--fly-y")).toBe("-100px");
    vi.advanceTimersByTime(revealMs - flyMs);
    expect(shown()).toBeNull();
    expect(counted()).toBe("1");
    expect(tray.classList.contains("badge-bump")).toBe(true);
    vi.advanceTimersByTime(700);
    expect(tray.classList.contains("badge-bump")).toBe(false);
  });

  it("keeps the reveal to twice the height of a picture far wider than tall, in its middle, and to the window when it is hidden", () => {
    const { stage } = setUp();
    stage.getBoundingClientRect = () =>
      ({ height: 300, left: 0, top: 100, width: 1000 }) as DOMRect;
    const badges = createBadges(stage, { total: 3 });
    badges.earn("wide", "Wide");
    expect(shown()?.style.getPropertyValue("--left")).toBe("200px");
    expect(shown()?.style.getPropertyValue("--top")).toBe("100px");
    expect(shown()?.style.getPropertyValue("--width")).toBe("600px");
    expect(shown()?.style.getPropertyValue("--height")).toBe("300px");
    vi.advanceTimersByTime(revealMs);
    stage.getBoundingClientRect = () =>
      ({ height: 0, left: 0, top: 0, width: 0 }) as DOMRect;
    badges.earn("hidden", "Hidden");
    expect(text("badge-title")).toBe("Hidden");
    expect(shown()?.style.getPropertyValue("--width")).toBe("");
    expect(shown()?.style.getPropertyValue("--left")).toBe("");
  });

  it("shows badges earned together one after another, and none that is already collected", () => {
    const { stage } = setUp();
    const badges = createBadges(stage, { total: 5 });
    badges.collect(["old"]);
    badges.earn("old", "Old friend");
    expect(shown()).toBeNull();
    badges.earn("new", "New friend");
    badges.earn("new", "New friend");
    badges.earn("next", "Next friend");
    expect(document.querySelectorAll(".badge-reveal")).toHaveLength(1);
    expect(text("badge-title")).toBe("New friend");
    expect(text("badge-number")).toBe("2 of 5 collected");
    vi.advanceTimersByTime(revealMs);
    expect(counted()).toBe("2");
    expect(text("badge-title")).toBe("Next friend");
    expect(text("badge-number")).toBe("3 of 5 collected");
    badges.collect(["x", "y"]);
    expect(counted()).toBe("2");
    vi.advanceTimersByTime(revealMs);
    expect(shown()).toBeNull();
    expect(counted()).toBe("5");
    badges.earn("new", "New friend");
    expect(shown()).toBeNull();
  });

  it("counts each of the badges earned together as its medallion lands", () => {
    const { stage } = setUp();
    const badges = createBadges(stage, { total: 5 });
    badges.earn("a", "First");
    badges.earn("b", "Second");
    expect(counted()).toBe("0");
    vi.advanceTimersByTime(revealMs);
    expect(counted()).toBe("1");
    expect(text("badge-title")).toBe("Second");
    vi.advanceTimersByTime(revealMs);
    expect(counted()).toBe("2");
    expect(shown()).toBeNull();
  });

  it("starts over for another player: counts theirs alone, and reveals one that only the last player had", () => {
    const { stage } = setUp();
    const badges = createBadges(stage, { total: 5 });
    badges.collect(["a", "b"]);
    badges.reset(["c"]);
    expect(counted()).toBe("1");
    badges.earn("c", "Theirs already");
    expect(shown()).toBeNull();
    badges.earn("a", "New to them");
    expect(text("badge-title")).toBe("New to them");
    expect(text("badge-number")).toBe("2 of 5 collected");
    vi.advanceTimersByTime(revealMs);
    expect(counted()).toBe("2");
  });

  it("drops the badges still waiting their turn at a change of player, unless the new one has them", () => {
    const { stage } = setUp();
    const badges = createBadges(stage, { total: 5 });
    badges.collect(["old-one", "old-two"]);
    badges.earn("up", "On show");
    badges.earn("theirs-not", "Dropped");
    badges.earn("theirs", "Kept");
    badges.reset(["theirs"]);
    expect(text("badge-title")).toBe("On show");
    vi.advanceTimersByTime(revealMs);
    // The one on show lands without leaving the last player's count in the tray.
    expect(counted()).toBe("0");
    expect(text("badge-title")).toBe("Kept");
    expect(text("badge-number")).toBe("1 of 5 collected");
    vi.advanceTimersByTime(revealMs);
    expect(shown()).toBeNull();
    expect(counted()).toBe("1");
  });

  it("strikes a gold star for a badge with no mark, and draws an emblem made of lines as lines", () => {
    const { stage } = setUp();
    createBadges(stage, { total: 2 }).earn("plain", "Plain");
    const medal = document.querySelector(".badge-medal");
    expect(medal?.classList.contains("badge-metal-gold")).toBe(true);
    expect(medal?.querySelector("path")?.getAttribute("d")).toBe(
      emblems.star.d,
    );
    expect(plainMark).toEqual([emblems.star, "gold"]);
    vi.advanceTimersByTime(revealMs);
    const again = setUp();
    createBadges(again.stage, {
      markOf: marksOf({ cold: ["snowflake", "ice"] }),
      total: 2,
    }).earn("cold", "Cold");
    const path = document.querySelector(".badge-front path");
    expect(path?.getAttribute("fill")).toBe("none");
    expect(path?.getAttribute("stroke")).toBe("currentColor");
    expect(marksOf({})("unknown")).toBe(plainMark);
  });
});
