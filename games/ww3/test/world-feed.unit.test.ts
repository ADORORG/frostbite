// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { createWorldFeed } from "../src/ui/world.ts";

// The live feed: one line streaming across the top of the picture, made up as it goes from the roster.

describe("the world feed", () => {
  it("streams one line of what the world is up to, a new item every few seconds, at most twelve, and hides over a match", () => {
    const root = document.createElement("div");
    let roll = 0;
    const feed = createWorldFeed(root, () => {
      roll = (roll + 0.37) % 1;
      return roll;
    });
    for (let tenth = 0; tenth < 900; tenth += 1) feed.update(tenth / 10, true);
    expect(root.querySelectorAll(".world-strip")).toHaveLength(1);
    expect(root.querySelectorAll(".world-item")).toHaveLength(12);
    expect(
      root.querySelector<HTMLElement>(".world-strip")?.style.transform,
    ).toMatch(/translateX\(-\d/);
    feed.update(91, false);
    expect(root.hidden).toBe(true);
  });

  it("holds the newest item still when motion is reduced", () => {
    const root = document.createElement("div");
    const was = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes("reduce"),
    })) as typeof window.matchMedia;
    const feed = createWorldFeed(root, () => 0.5);
    for (let second = 0; second < 30; second += 1) feed.update(second, true);
    window.matchMedia = was;
    expect(root.querySelectorAll(".world-item")).toHaveLength(1);
    expect(
      root.querySelector<HTMLElement>(".world-strip")?.style.transform,
    ).toBe("");
  });
});

describe("the feed's line moving on", () => {
  it("lets an item go once it has streamed past the left edge, and closes the line up behind it", () => {
    const root = document.createElement("div");
    const wide = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "offsetWidth",
    );
    const track = Object.getOwnPropertyDescriptor(
      Element.prototype,
      "clientWidth",
    );
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
      configurable: true,
      get: () => 60,
    });
    Object.defineProperty(Element.prototype, "clientWidth", {
      configurable: true,
      get: () => 100,
    });
    const feed = createWorldFeed(root, () => 0.25);
    feed.update(0, true);
    const first = root.querySelector(".world-item");
    for (let tenth = 1; tenth < 60; tenth += 1) feed.update(tenth / 10, true);
    if (wide !== undefined)
      Object.defineProperty(HTMLElement.prototype, "offsetWidth", wide);
    if (track !== undefined)
      Object.defineProperty(Element.prototype, "clientWidth", track);
    expect(root.contains(first)).toBe(false);
    const moved = Number(
      /-([\d.]+)px/.exec(
        root.querySelector<HTMLElement>(".world-strip")?.style.transform ?? "",
      )?.[1],
    );
    expect(moved).toBeLessThan(160 + 60);
  });
});
