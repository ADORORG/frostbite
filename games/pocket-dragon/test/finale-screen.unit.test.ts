import { describe, expect, it } from "vitest";

import { sceneTicks } from "../src/rules/woods/scenes.ts";
import type { Base, WoodsState } from "../src/rules/woods/types.ts";
import {
  bigSprite,
  giantKey,
  tigerKey,
  tigerRows,
} from "../src/screen/finale-draw-end.ts";
import { finaleCamera } from "../src/screen/finale-draw.ts";
import { colour, friendColours } from "../src/screen/palette.ts";
import { drawBase } from "../src/screen/woods-base.ts";
import { drawScene } from "../src/screen/woods-scenes.ts";
import { surface } from "./support/canvas.ts";
import { baseOf, inLair } from "./support/woods-outside.ts";

// The finale drawn flat, beat by beat, with its words in the lower bar.
const start = 9_000;
const all = (count: number): boolean[] =>
  Array.from({ length: count }, () => true);
const at = (share: number): WoodsState =>
  inLair(
    {
      allies: all(3),
      broken: all(3),
      installed: all(3),
      lairStart: 1_000,
      pieces: all(5),
      x: 13,
      y: 8,
    },
    {
      finishTick: start,
      outcome: "defused",
      scene: { id: "peace", start },
      tick: start + Math.round(share * sceneTicks.peace),
    },
  );
function drawn(share: number) {
  const screen = surface();
  const state = at(share);
  drawScene(screen.context, state, baseOf(state), false);
  return screen;
}
const fills = (share: number): Set<string> =>
  new Set(drawn(share).drawn.map(({ fill }) => fill));
const count = (share: number, fill: string): number =>
  drawn(share).drawn.filter((block) => block.fill === fill).length;
const said = (share: number): string => drawn(share).texts().join(" ");
const defuHair = "#140c1c";
// The standing rocket's white body, sixteen pixels by twenty-one.
const standing = (share: number): boolean =>
  drawn(share).drawn.some(
    (block) =>
      block.fill === colour.white && block.width === 16 && block.height === 21,
  );

describe("the finale, drawn flat", () => {
  it("pours eggs over the hall, then hatches them into tiny dragons in many colours", () => {
    expect(count(0.24, colour.cream)).toBeGreaterThan(70 * 3);
    expect(said(0.18)).toContain("EGGS! EGGS EVERYWHERE!");
    const running = fills(0.42);
    for (const [body] of friendColours) expect(running.has(body)).toBe(true);
    expect(running.has(colour.pink)).toBe(true);
    expect(said(0.42)).toContain("SO MANY TINY DRAGONS!");
    expect(said(0.42)).toContain("GLITCHY");
    expect(said(0.3)).toContain("EVERY EGG IS HATCHING!");
  });

  it("swirls them into a glow where the giant dragon grows, which breathes fire on the charred rocket", () => {
    const merging = fills(0.58);
    expect(merging.has(colour.gold)).toBe(true);
    expect(merging.has("#7a5cff")).toBe(true);
    expect(said(0.6)).toContain("ONE GIANT DRAGON!");
    expect(fills(0.5).has("#7a5cff")).toBe(false);
    const fire = fills(0.7);
    expect(fire.has(colour.fireHot)).toBe(true);
    expect(fire.has("#1a1414")).toBe(true);
    expect(said(0.7)).toContain("ROCKET BURNS TO SCRAP!");
    expect(standing(0.7)).toBe(true);
  });

  it("draws the rocket toppled in its smoke instead of standing once it falls", () => {
    expect(standing(0.78)).toBe(false);
    expect(fills(0.78).has("#3a3048")).toBe(true);
    expect(fills(0.78).has(colour.cloud)).toBe(true);
    expect(fills(1).has(colour.cloud)).toBe(false);
  });

  it("brings the striped tiger dragon for DeFu, carries her off, and leaves her platform empty", () => {
    expect(fills(0.7).has(defuHair)).toBe(true);
    const tiger = fills(0.86);
    expect(tiger.has("#ff8c1a")).toBe(true);
    expect(tiger.has("#2a160a")).toBe(true);
    expect(tiger.has(defuHair)).toBe(true);
    expect(said(0.82)).toContain("AWAY, MY TIGER DRAGON!");
    expect(fills(0.99).has(defuHair)).toBe(false);
    expect(fills(0.99).has("#ff8c1a")).toBe(false);
    expect(said(0.95)).toContain("THE WOODS ARE FREE AT LAST!");
    expect(fills(0.95).has(colour.lavender)).toBe(true);
  });

  it("moves its camera up to DeFu's platform for her getaway and back down to the giant", () => {
    const hall = finaleCamera(0.5);
    expect(finaleCamera(0.85).y).toBeLessThan(hall.y);
    expect(finaleCamera(0.85).x).toBe(hall.x);
    expect(finaleCamera(1)).toEqual(hall);
  });

  it("stops DeFu's laser once the rocket is defused", () => {
    const burning: Partial<Base> = {
      lairStart: 0,
      laser: { horizontal: true, line: 5 },
    };
    const laid = (outcome: WoodsState["outcome"]) => {
      const screen = surface();
      const state = inLair(burning, { outcome, tick: 290 });
      drawBase(screen.context, state, baseOf(state));
      return screen.drawn.filter((block) => block.width === 26 * 16).length;
    };
    expect(laid(null)).toBe(1);
    expect(laid("defused")).toBe(0);
  });

  it("draws big pictures pixel by pixel, flipped when asked, and the tiger's coat striped", () => {
    const screen = surface();
    bigSprite(
      screen.context,
      ["ab"],
      { a: "#111111", b: "#222222" },
      { x: 10, y: 5 },
      3,
      true,
    );
    expect(screen.drawn).toEqual([
      { fill: "#222222", height: 3, width: 3, x: 10, y: 5 },
      { fill: "#111111", height: 3, width: 3, x: 13, y: 5 },
    ]);
    expect(tigerRows.join("")).toContain("s");
    expect(tigerKey.s).toBe("#2a160a");
    expect(giantKey.m).toBe("#7a5cff");
  });
});
