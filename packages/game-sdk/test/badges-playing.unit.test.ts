// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createBadges, flyMs, revealMs } from "../src/badges.ts";

// While a run is going a badge is shown small, clear of the play (`badges-small.css` draws it so); between runs, big.
const small = () =>
  document.querySelector(".badge-reveal")?.classList.contains("badge-small");
function badgesOnStage() {
  document.body.innerHTML = '<div id="stage"></div>';
  const stage = document.querySelector<HTMLElement>("#stage");
  if (stage === null) throw new Error("no page");
  return createBadges(stage, { total: 9 });
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("a badge earned while a run is going", () => {
  it("is shown big until a run is said to be going, then small, each as its turn comes", () => {
    const badges = badgesOnStage();
    badges.earn("a", "Before any run");
    expect(small()).toBe(false);
    vi.advanceTimersByTime(revealMs);
    badges.playing(true);
    badges.earn("b", "In the run");
    expect(small()).toBe(true);
    badges.earn("c", "Waiting its turn");
    vi.advanceTimersByTime(revealMs);
    expect(small()).toBe(true);
    vi.advanceTimersByTime(revealMs);
    badges.playing(false);
    badges.earn("d", "After the run");
    expect(small()).toBe(false);
  });

  it("changes with the run while it is up: big when the run ends, small when one starts", () => {
    const badges = badgesOnStage();
    badges.playing(true);
    badges.earn("a", "The last egg");
    badges.playing(false);
    expect(small()).toBe(false);
    badges.playing(true);
    expect(small()).toBe(true);
  });

  it("keeps its size once it is flying to the counter", () => {
    const badges = badgesOnStage();
    badges.playing(true);
    badges.earn("a", "Flying");
    vi.advanceTimersByTime(flyMs);
    badges.playing(false);
    expect(small()).toBe(true);
    vi.advanceTimersByTime(revealMs - flyMs);
    badges.playing(true);
    badges.earn("b", "Next");
    expect(small()).toBe(true);
  });
});
