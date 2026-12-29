// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { attachButtons } from "../src/page/buttons.ts";
import type { Hands } from "../src/page/controls.ts";
import { attachTouch } from "../src/page/thumb.ts";
import { byId, loadPage } from "./support/dom.ts";

beforeEach(loadPage);

const hands: Hands = {
  act: vi.fn(),
  cards: vi.fn(),
  choose: vi.fn(),
  choosing: () => false,
  hug: vi.fn(),
  end: vi.fn(),
  inMoment: () => false,
  jump: vi.fn(),
  pack: vi.fn(),
  pause: vi.fn(),
  practise: vi.fn(),
  running: () => false,
  start: vi.fn(),
  steer: vi.fn(),
  turn: vi.fn(),
  vision: vi.fn(),
};
const styles = readFileSync(join(import.meta.dirname, "../styles.css"), "utf8")
  .replace(/\s+/g, " ")
  .replace(/\/\*.*?\*\//g, "");
const coarse = styles.slice(styles.lastIndexOf("@media (pointer: coarse)"));

describe("a touch screen's thumb buttons", () => {
  it("come with a run, and the backpack stays between runs while there are share cards", () => {
    const main = byId("main");
    const detach = attachTouch(main, hands);
    const buttons = attachButtons(hands);
    const thumbs = [...main.querySelectorAll(".touch-buttons button")].map(
      (button) => button.textContent,
    );
    // The backpack is last, so it is the one that stays when the others go.
    expect(thumbs).toEqual(["Jump", "Vision", "Practise", "Pack"]);
    buttons.show("ready");
    buttons.offerCards(false);
    expect(main.classList.contains("running")).toBe(false);
    expect(main.classList.contains("cards")).toBe(false);
    buttons.show("running");
    expect(main.classList.contains("running")).toBe(true);
    buttons.offerCards(true);
    buttons.show("over");
    expect(main.classList.contains("running")).toBe(false);
    expect(main.classList.contains("cards")).toBe(true);
    detach();
  });

  it("are out of sight on a touch screen until then (keeping their places), and so is pause with no run to pause", () => {
    expect(coarse).toContain(
      ":root body main #pause:disabled { visibility: hidden; }",
    );
    expect(coarse).toContain(
      ":root body main:not(.running) > .touch-buttons button:not(:last-child) { visibility: hidden; }",
    );
    expect(coarse).toContain(
      ":root body main:not(.running):not(.cards) > .touch-buttons { visibility: hidden; }",
    );
  });
});
