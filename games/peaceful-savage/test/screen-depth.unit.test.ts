// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { guide } from "../src/guide.ts";
import { createCardMaker, hugMs, posed } from "../src/page/cards.ts";
import { createHud } from "../src/page/hud.ts";
import { createMomentPanel } from "../src/page/moment.ts";
import { createOverlay } from "../src/page/overlay.ts";
import { createScreen, jumpMs, type ScreenFrame } from "../src/page/screen.ts";
import { createSelect } from "../src/page/select.ts";
import { byId, loadPage } from "./support/dom.ts";
import { drawing } from "./support/pen.ts";
import { led } from "./support/states.ts";

type Shown = Readonly<
  Partial<Record<"hugged" | "jumped" | "part", number | null>>
>;
// A stand-in for the three-dimensional view: it notes what it is shown and who it films.
const view = vi.hoisted(() => ({
  // Whose face alone was filmed, for the box they talk in.
  faces: [] as string[],
  filmed: [] as string[],
  // How the making of it goes: over at once, unless a test holds it back or stops it.
  ready: Promise.resolve(),
  // Whether it lets frames go by, as it does where one takes long to draw.
  rests: false,
  shown: [] as Shown[],
  sounds: [] as string[],
}));
vi.mock("../src/view/view.ts", () => ({
  createDepthView: () => ({
    forward: () => ({ x: 1, z: 0 }),
    portrait: (hero: string, close?: boolean) => {
      (close === true ? view.faces : view.filmed).push(hero);
      return document.createElement("canvas");
    },
    picture: () => document.createElement("canvas"),
    ready: view.ready,
    show: (frame: Shown) => {
      view.shown.push(frame);
      return !view.rests;
    },
    sounds: () => view.sounds.splice(0),
    spot: () => ({ x: 0.5, y: 0.4 }),
  }),
}));

beforeEach(() => {
  loadPage();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const made = (): ReturnType<typeof createScreen> =>
  createScreen({
    cards: createCardMaker(),
    hud: createHud(() => undefined),
    moment: createMomentPanel(() => undefined),
    onCard: () => undefined,
    overlay: createOverlay(() => "E"),
    select: createSelect(),
    sfx: () => undefined,
  });

describe("the making of the world", () => {
  afterEach(() => {
    view.ready = Promise.resolve();
  });

  it("answers only once all of it is there, and is neither deep nor flat until then", async () => {
    drawing();
    let over = (): void => undefined;
    view.ready = new Promise((settle) => {
      over = settle;
    });
    const screen = made();
    let answered: boolean | null = null;
    const building = screen.build().then((deep) => (answered = deep));
    await vi.advanceTimersByTimeAsync(5_000);
    expect(answered).toBeNull();
    expect([screen.deep(), screen.flat()]).toEqual([false, false]);
    over();
    await building;
    expect(answered).toBe(true);
    expect([screen.deep(), screen.flat()]).toEqual([true, false]);
  });

  it("leaves the map to play on when something stops it", async () => {
    drawing();
    view.ready = Promise.reject(new Error("the graphics card gave up"));
    const screen = made();
    expect(await screen.build()).toBe(false);
    expect([screen.deep(), screen.flat()]).toEqual([false, true]);
    expect(byId("world").hidden).toBe(true);
  });
});

describe("the screen, where the world can be drawn", () => {
  it("shows the world, films whoever a card is of, and jumps once at a time", async () => {
    drawing();
    const cards = createCardMaker();
    const heard: string[] = [];
    let offered = 0;
    const screen = createScreen({
      cards,
      hud: createHud(() => undefined),
      moment: createMomentPanel(() => undefined),
      onCard: () => (offered += 1),
      overlay: createOverlay(() => "E"),
      select: createSelect(),
      sfx: (effect) => heard.push(effect),
    });
    expect(await screen.build()).toBe(true);
    expect(byId("world").hidden).toBe(false);
    expect(screen.forward()).toEqual({ x: 1, z: 0 });
    let tick = 10;
    const draw = (time: number, more: Partial<ScreenFrame> = {}): void => {
      tick += 1;
      const state = led({ tick });
      screen.draw({
        alpha: 1,
        best: 0,
        card: null,
        ...more,
        previous: state,
        running: true,
        state,
        time,
      });
    };
    view.sounds.push("clackA");
    draw(0);
    expect(view.shown.at(-1)?.jumped).toBeNull();
    // What is heard in the world is played, once.
    expect(heard).toContain("clackA");
    expect(view.sounds).toEqual([]);
    expect(screen.jump(100)).toBe(true);
    expect(screen.jump(100 + jumpMs - 1)).toBe(false);
    draw(600);
    expect(view.shown.at(-1)?.jumped).toBeCloseTo(0.5);
    draw(1_600);
    draw(1_700);
    expect(heard.filter((one) => one === "land")).toHaveLength(1);
    expect(screen.jump(100 + jumpMs)).toBe(true);
    // A hug is asked for the same way, one at a time.
    expect(screen.hug(1_700)).toBe(true);
    expect(screen.hug(1_900)).toBe(false);
    draw(1_800);
    expect(view.shown.at(-1)?.hugged).toBeCloseTo(0.1);
    // Two cards one after the other, but none from a frame the view let go by, nor of a thing held up close.
    cards.hear({ detail: "zora", kind: "found", tick: 1 }, led(), 2_000);
    cards.hear({ detail: "ali", kind: "found", tick: 1 }, led(), 2_100);
    view.rests = true;
    draw(3_300);
    view.rests = false;
    draw(3_310, { still: true });
    expect(offered).toBe(0);
    draw(3_320);
    draw(3_400);
    expect(view.filmed).toEqual(["zora", "ali"]);
    expect(view.faces).toContain("kai");
    expect(offered).toBe(2);
    // One the player has gone past the scene of: the scene is shown for it, though another card is up.
    cards.hear({ detail: "", kind: "lit", tick: 1 }, led(), 3_400);
    expect(view.shown.at(-1)?.part).toBeNull();
    cards.hurry();
    for (let k = 0; k < posed; k += 1) draw(3_500 + k, { still: true });
    expect(view.shown.at(-1)?.part).toBe(hugMs / 1_000);
    expect(offered).toBe(3);
    cards.clear();
    // The card after a run waits behind the backpack while that is open, so no words lie over others.
    const layer = document.querySelector<HTMLElement>(
      "#screen + canvas[aria-hidden=true]",
    );
    draw(9_000, { card: guide });
    expect(layer?.style.display).not.toBe("none");
    draw(9_100, { card: guide, still: true });
    expect(layer?.style.display).toBe("none");
  });
});
