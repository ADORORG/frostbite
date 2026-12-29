import { describe, expect, it } from "vitest";

import { countdownTicks } from "../src/rules/woods/constants.ts";
import { sceneTicks } from "../src/rules/woods/scenes.ts";
import type { WoodsState } from "../src/rules/woods/types.ts";
import { colour } from "../src/screen/palette.ts";
import {
  burnShare,
  chuteAt,
  eggPips,
  eggsSeen,
  flatRocket,
  launchShare,
  loading,
  packedShare,
  pipCount,
  rocketBox,
  rocketFill,
  rocketOnBase,
} from "../src/screen/rocket.ts";
import { drawBase } from "../src/screen/woods-base.ts";
import { liftOff } from "../src/screen/woods-launch.ts";
import { drawWoods } from "../src/screen/woods-screen.ts";
import { surface } from "./support/canvas.ts";
import { drawnWith } from "./support/drawn.ts";
import { baseOf, inLair, outside } from "./support/woods-outside.ts";

const fillOf = (state: WoodsState): number => rocketFill(state, baseOf(state));
const half = countdownTicks / 2;
// DeFu's rocket leaving `share` of the way through its scene, which began halfway through her countdown.
const leaving = (share: number, more: Partial<WoodsState> = {}): WoodsState =>
  inLair(
    {},
    {
      outcome: "launched",
      scene: { id: "launch", start: half },
      tick: half + Math.round(share * sceneTicks.launch),
      ...more,
    },
  );
const creams = (draw: (context: CanvasRenderingContext2D) => void): number => {
  const screen = surface();
  draw(screen.context);
  return screen.drawn.filter((block) => block.fill === colour.cream).length;
};

describe("DeFu's egg rocket", () => {
  it("fills with eggs as her countdown runs, stops filling once defused and empties as the finale spills its eggs, and packs in the rest as it leaves", () => {
    expect(fillOf(outside())).toBe(0);
    expect(fillOf(inLair({ lairStart: 400 }, { tick: 100 }))).toBe(0);
    expect(fillOf(inLair({}, { tick: half }))).toBe(0.5);
    expect(fillOf(inLair({}, { tick: countdownTicks }))).toBe(1);
    const defused = inLair(
      {},
      {
        finishTick: half / 2,
        outcome: "defused",
        scene: { id: "peace", start: half },
        tick: half,
      },
    );
    expect(fillOf(defused)).toBe(0.25);
    expect(fillOf({ ...defused, finishTick: null })).toBe(0.5);
    const spilling = (share: number): WoodsState => ({
      ...defused,
      tick: half + Math.round(share * sceneTicks.peace),
    });
    expect(fillOf(spilling(0.1))).toBeGreaterThan(0);
    expect(fillOf(spilling(0.1))).toBeLessThan(0.25);
    expect(fillOf(spilling(0.3))).toBe(0);
    expect(fillOf({ ...defused, scene: null })).toBe(0);
    expect(fillOf(leaving(0))).toBe(0.5);
    expect(fillOf(leaving(packedShare / 2))).toBeCloseTo(0.75);
    expect(fillOf(leaving(packedShare))).toBe(1);
    expect(fillOf(leaving(0.9))).toBe(1);
    expect(fillOf(leaving(0.9, { scene: null }))).toBe(1);
    expect(launchShare(leaving(0.5))).toBeCloseTo(0.5);
    expect(launchShare(inLair())).toBeNull();
  });

  it("loads only while the countdown runs, nothing has ended it, no scene plays and it is not yet full", () => {
    const loads = (state: WoodsState) => loading(state, baseOf(state));
    expect(loads(inLair({}, { tick: 100 }))).toBe(true);
    expect(loads(outside({}, { tick: 100 }))).toBe(false);
    expect(loads(inLair({ lairStart: 400 }, { tick: 100 }))).toBe(false);
    expect(
      loads(inLair({}, { scene: { id: "lair", start: 0 }, tick: 100 })),
    ).toBe(false);
    expect(loads(inLair({}, { outcome: "defused", tick: 100 }))).toBe(false);
    expect(loads(inLair({}, { tick: countdownTicks }))).toBe(false);
  });

  it("shows its eggs under the clock: a row filling in, the egg being loaded now blinking", () => {
    const pips = (fill: number, tick: number) =>
      creams((context) => eggPips(context, fill, tick, 128, 26));
    expect(pips(0.5, 15)).toBe(3 * (pipCount / 2));
    expect(pips(0.5, 0)).toBe(3 * (pipCount / 2 + 1));
    expect(pips(1, 15)).toBe(3 * pipCount);
    expect(pips(0, 15)).toBe(0);
  });

  it("stands flat on its tiles with its eggs in the glass, bursting out over the top once full, and shudders nearly full", () => {
    const eggs = (fill: number) =>
      creams((context) => flatRocket(context, 0, 0, fill, 0)) / 2;
    expect(eggs(0)).toBe(0);
    expect(eggs(0.5)).toBe(Math.round(eggsSeen / 2));
    expect(eggs(0.99)).toBe(eggsSeen);
    expect(eggs(1)).toBe(eggsSeen + 2);
    const body = (fill: number, tick: number) =>
      drawnWith(
        (context) => flatRocket(context, 0, 0, fill, tick),
        null,
      ).drawn.find((block) => block.fill === colour.white)?.x;
    expect(body(0.5, 0)).toBe(body(0.5, 4));
    expect(body(0.95, 0)).toBe((body(0.95, 4) ?? 0) + 1);
  });

  it("is loaded down a glass tube from the factory, which arcs up over the hall, with eggs rolling down it only while it loads", () => {
    const from = chuteAt(0);
    const to = chuteAt(1);
    expect(to.x).toBeGreaterThan(from.x);
    expect(to.x).toBeLessThan(rocketBox.x + 16);
    expect(chuteAt(0.5).y).toBeLessThan(Math.min(from.y, to.y));
    const camera = { x: 0, y: 0 };
    const onBase = (state: WoodsState) =>
      creams((context) => rocketOnBase(context, state, baseOf(state), camera));
    expect(onBase(inLair({}, { tick: 1 }))).toBe(3 * 3);
    expect(onBase(outside({}, { tick: 1 }))).toBe(0);
    expect(
      drawnWith(
        (context, state: WoodsState) => drawBase(context, state, baseOf(state)),
        inLair({ x: 14, y: 8 }, { tick: countdownTicks - 60 }),
      ).drawn.filter((block) => block.fill === colour.cream).length,
    ).toBeGreaterThan(2 * eggsSeen);
  });

  it("says why it leaves: DeFu's countdown run out, or Glitchy's hearts", () => {
    const said = (state: WoodsState) =>
      drawnWith(
        (context, shown: WoodsState) => drawWoods(context, shown),
        state,
      )
        .texts()
        .join(" ");
    expect(said(leaving(0.1))).toContain("TIME'S UP!");
    expect(said(leaving(0.1, { hearts: 0 }))).toContain("OUT OF HEARTS!");
    expect(said(leaving(0.3))).toContain("OFF TO THE SUN");
    expect(said(leaving(0.6))).toContain("BURNS UP IN A");
    const lair = inLair({}, { scene: { id: "lair", start: 0 }, tick: 150 });
    expect(said(lair)).toContain("THREE MINUTES");
  });

  it("flies into the sun, flat: standing full, then smaller on the way, until the sky flashes white and sparks fly out", () => {
    const flown = (share: number) =>
      drawnWith(
        (context, state: WoodsState) =>
          liftOff(context, state, baseOf(state), share),
        leaving(share),
      );
    // The rocket is drawn moved (the first transform) and sized (the second).
    const sized = (share: number) => flown(share).transforms[1];
    expect(sized(0.1)).toEqual([1, 1]);
    const [x, y] = sized(0.5) ?? [];
    expect(x).toBeLessThan(1);
    expect(x).toBe(y);
    expect(flown(burnShare + 0.01).transforms).toHaveLength(0);
    const flash = (share: number) =>
      flown(share).drawn.some(
        (block) => block.fill === "#fff4d6" && block.width === 256,
      );
    expect(flash(burnShare - 0.01)).toBe(false);
    expect(flash(burnShare + 0.01)).toBe(true);
    expect(flash(0.9)).toBe(false);
    expect(
      flown(burnShare + 0.01).drawn.some(
        (block) => block.fill === colour.white && block.width === 16,
      ),
    ).toBe(false);
    const sparks = (share: number) =>
      flown(share).drawn.filter(
        (block) =>
          block.width === 2 &&
          block.height === 2 &&
          (block.fill === colour.gold || block.fill === colour.fireHot),
      );
    expect(sparks(0.5)).toHaveLength(0);
    expect(sparks(0.9)).toHaveLength(16);
  });
});
