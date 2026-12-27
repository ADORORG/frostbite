// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { revealMs } from "@frostbite/game-sdk/badges";

import { createEarning } from "../src/page/earning.ts";
import { type Finishing, playOut } from "../src/page/finishing.ts";
import { handsOn, type Holding, tapping } from "../src/page/hands.ts";
import type { Play } from "../src/page/run.ts";
import { homeAlready } from "../src/view/farewell.ts";
import { byId, loadPage } from "./support/dom.ts";
import { led } from "./support/states.ts";
import { beginMoment } from "../src/rules/moment.ts";

beforeEach(loadPage);

describe("the end of a run, played out", () => {
  const page = (deep: boolean, plays: boolean) => {
    const order: string[] = [];
    const say =
      (name: string) =>
      (...told: unknown[]): void => {
        order.push(`${name} ${told.map(String).join(" ")}`.trim());
      };
    const parts: Finishing = {
      aside: {
        settled: () => {
          order.push("film");
          return Promise.resolve();
        },
      },
      cards: {
        hear: (_, __, now) => {
          order.push(`cards ${String(now)}`);
        },
      },
      deep: () => deep,
      ending: {
        begin: (cause, already = 0) => {
          order.push(`ending ${String(cause)} ${String(already)}`);
          return plays;
        },
      },
      lead: () => "ali",
      now: () => 50_000,
      phase: say("phase"),
      show: { begin: say("show") },
    };
    return { order, parts };
  };

  it("shows the ancestors coming home first, and goes on with the farewell from there", async () => {
    const { order, parts } = page(true, true);
    const lit = led({
      cause: "lit",
      ended: true,
      news: { detail: "", kind: "lit", tick: 9 },
    });
    await playOut(lit, parts);
    const already = homeAlready * 1_000;
    expect(already).toBeGreaterThan(1_000);
    expect(order).toEqual([
      "phase ending",
      "film",
      `cards ${String(50_000 - already)}`,
      `ending lit ${String(already)}`,
      "phase ending",
      `show kai ${String(already)}`,
    ]);
  });

  it("has no film over the flat map, nor for a run that ended another way", async () => {
    const flat = page(false, true);
    await playOut(led({ cause: "lit", ended: true }), flat.parts);
    expect(flat.order).toEqual(["ending lit 0", "phase ending", "show kai 0"]);
    const ended = page(true, false);
    await playOut(led({ cause: "grey", ended: true, lead: null }), ended.parts);
    expect(ended.order).toEqual(["ending grey 0", "phase over", "show ali 0"]);
  });
});

describe("what a run has earned", () => {
  it("is named at once, and shown a coin at a time whenever nothing is over the run", () => {
    let over = false;
    const spun: string[] = [];
    const sfx = vi.fn();
    const earning = createEarning({
      badges: { earn: (id, title) => spun.push(`${id} ${title}`) },
      sfx,
      still: () => over,
      titles: () => new Map([["sparky", "Sparky is found"]]),
    });
    earning.frame(0);
    earning.earn("sparky");
    earning.earn("curious");
    expect(sfx).toHaveBeenCalledTimes(2);
    expect(byId("earned").textContent).toBe("Sparky is foundcurious");
    over = true;
    earning.frame(100);
    expect(spun).toEqual([]);
    over = false;
    earning.frame(200);
    earning.frame(300);
    expect(spun).toEqual(["sparky Sparky is found"]);
    // A coin has the air to itself until it has landed.
    expect(earning.flying(300)).toBe(true);
    expect(earning.flying(300 + revealMs + 200)).toBe(false);
    earning.frame(300 + revealMs + 200);
    expect(spun.at(-1)).toBe("curious curious");
    earning.clear();
    expect(byId("earned").textContent).toBe("");
    earning.frame(99_999);
    expect(spun).toHaveLength(2);
  });
});

describe("the player's hands, on the page", () => {
  const make = () => {
    const at = {
      active: true,
      cards: 0,
      open: false,
      paused: false,
      still: false,
    };
    const run = {
      act: vi.fn(),
      choose: vi.fn(),
      end: vi.fn(),
      practise: vi.fn(),
      steer: vi.fn(),
      vision: vi.fn(),
    };
    const state = { now: led(), running: true };
    const page = {
      aside: {
        clear: vi.fn(),
        pack: { toggle: vi.fn() },
        still: () => at.still,
      },
      cardPanel: { isOpen: () => at.open, open: vi.fn() },
      cards: { cards: () => Array.from({ length: at.cards }) },
      current: () => run as unknown as Play,
      finish: vi.fn(),
      loop: { active: () => at.active, running: () => true, stop: vi.fn() },
      pause: {
        paused: () => at.paused,
        set: vi.fn(),
        toggle: vi.fn(),
      },
      running: () => state.running,
      screen: {
        forward: () => ({ x: 0, z: 1 }),
        hug: vi.fn(() => true),
        jump: vi.fn(() => true),
      },
      sfx: vi.fn(),
      start: vi.fn(),
      state: () => state.now,
      turn: vi.fn(),
    };
    return { at, hands: handsOn(page as unknown as Holding), page, run, state };
  };

  it("reach the run, but not while anything is over it", () => {
    const { at, hands, page, run } = make();
    const all = (): void => {
      hands.act(true);
      hands.choose(1);
      hands.practise(2);
      hands.vision();
      hands.jump();
    };
    all();
    expect(run.act).toHaveBeenCalledWith(true);
    expect(run.choose).toHaveBeenCalledWith(1);
    expect(run.practise).toHaveBeenCalledWith(2);
    expect(run.vision).toHaveBeenCalledOnce();
    expect(page.sfx).toHaveBeenCalledWith("jump");
    // A film or a thing held up; the cards; a pause of the loop.
    for (const over of [{ still: true }, { open: true }, { active: false }]) {
      Object.assign(at, { active: true, open: false, still: false }, over);
      all();
    }
    Object.assign(at, {
      active: true,
      open: false,
      paused: true,
      still: false,
    });
    hands.jump();
    expect(run.act).toHaveBeenCalledOnce();
    expect(run.vision).toHaveBeenCalledOnce();
    expect(page.screen.jump).toHaveBeenCalledOnce();
    hands.steer({ x: 1, y: 0 }, true);
    expect(run.steer).toHaveBeenCalledWith(
      { x: 1, y: 0 },
      { x: 0, z: 1 },
      true,
    );
  });

  it("ask for a hug: with its key, or acting with nothing in reach, and only of somebody", () => {
    const { at, hands, page, run, state } = make();
    // Out on the grass, with nothing to act on.
    const out = { x: 2_000, z: -20_000 };
    state.now = led({ ...out, party: [] });
    hands.hug();
    hands.act(true);
    expect(page.screen.hug).not.toHaveBeenCalled();
    state.now = led({ ...out, party: ["zora"] });
    hands.hug();
    expect(page.screen.hug).toHaveBeenCalledTimes(1);
    hands.act(true);
    hands.act(false);
    expect(page.screen.hug).toHaveBeenCalledTimes(2);
    // The run hears the act key all the same.
    expect(run.act).toHaveBeenCalledWith(true);
    // Not beside something to use, nor in a moment, nor while it is paused.
    state.now = led({ party: ["zora"], x: -8_000, z: 1_400 });
    hands.act(true);
    state.now = beginMoment(led({ ...out, party: ["zora"] }), "forge");
    hands.hug();
    state.now = led({ ...out, party: ["zora"] });
    at.paused = true;
    hands.hug();
    expect(page.screen.hug).toHaveBeenCalledTimes(2);
  });

  it("open the cards over a run stood still, the backpack, and end the run as it stands", () => {
    const { at, hands, page, run, state } = make();
    hands.cards();
    expect(page.cardPanel.open).not.toHaveBeenCalled();
    at.cards = 2;
    hands.cards();
    // Nothing has to be resumed after: the run stands still behind them by itself.
    expect(page.pause.set).not.toHaveBeenCalled();
    expect(page.cardPanel.open).toHaveBeenCalledOnce();
    hands.pack();
    expect(page.aside.pack.toggle).toHaveBeenCalledOnce();
    hands.pause();
    expect(page.pause.toggle).toHaveBeenCalledOnce();
    expect(hands.inMoment()).toBe(false);
    expect(hands.choosing()).toBe(false);
    state.now = beginMoment(led(), "forge");
    expect(hands.inMoment()).toBe(true);
    hands.end();
    expect(page.aside.clear).toHaveBeenCalledOnce();
    expect(run.end).toHaveBeenCalledOnce();
    expect(page.loop.stop).toHaveBeenCalledOnce();
    expect(page.finish).toHaveBeenCalledWith(run);
    state.running = false;
    hands.end();
    hands.steer(null, false);
    expect(run.end).toHaveBeenCalledOnce();
    expect(run.steer).not.toHaveBeenCalled();
  });

  it("begin a run by a tap only once it has been on offer a moment", () => {
    const { hands, page } = make();
    let ready = false;
    const taps = tapping(hands, () => ready);
    taps.start();
    expect(page.start).not.toHaveBeenCalled();
    ready = true;
    taps.start();
    expect(page.start).toHaveBeenCalledOnce();
  });
});
