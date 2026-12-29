// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { interludeTicks } from "../src/rules/constants.ts";
import type { RunState } from "../src/rules/types.ts";
import { cardWords } from "../src/script/cards.ts";
import { checkPicture } from "../src/ui/check.ts";
import { createDeal } from "../src/ui/deal.ts";
import { createLiving } from "../src/ui/living.ts";
import { halves } from "../src/ui/milestone-card.ts";
import { hasShapes, stepMenu } from "../src/ui/pad.ts";
import { edgeOf, offerOf, threatsOf } from "../src/ui/signs.ts";
import { playBot, strong } from "./support/bot.ts";
import { recorder } from "./support/canvas.ts";
import { byId, click, loadPage } from "./support/dom.ts";
import { start, step } from "./support/rules.ts";
import { frames } from "./support/view.ts";

const pen = recorder();
beforeEach(() => {
  loadPage();
  vi.stubGlobal("Path2D", class {});
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    pen.context as never,
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
    "data:image/png;base64,AAAA",
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) =>
    done(new Blob(["x"])),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const entry = {
  at: 5,
  card: "first-crystal",
  crystals: 1,
  device: "computer",
  eggs: 0,
  keys: 0,
  lead: 0,
  round: 0,
  run: 9,
  score: 100,
} as const;
const setDeal = () => {
  const panel = byId("deal", HTMLElement);
  const part = (name: string) =>
    panel.querySelector<HTMLElement>(`[data-part="${name}"]`);
  const portrait = document.createElement("canvas");
  const deal = createDeal(panel, () => portrait, vi.fn());
  return { deal, panel, part };
};
const flush = () => new Promise((done) => setTimeout(done, 0));

describe("the cards", () => {
  it("come up one at a time with the next on offer, and end when the last has been seen", () => {
    const { deal, panel, part } = setDeal();
    const done = vi.fn();
    deal.open(done);
    expect(done).toHaveBeenCalledOnce();
    deal.win({ entry, title: "First spark" });
    deal.win({ entry: { ...entry, card: "win-as-nib" }, title: "Nib wins" });
    deal.open(done);
    expect(deal.isOpen()).toBe(true);
    expect(panel.parentElement?.classList).toContain("dealing");
    expect(part("next")?.textContent).toBe(cardWords.more(1));
    expect(part("card")?.getAttribute("alt")).toBe("First spark");
    expect(pen.texts().some((text) => text.includes("COPY 1"))).toBe(true);
    click(part("next"));
    expect(part("card")?.getAttribute("alt")).toBe("Nib wins");
    expect(part("later")?.hidden).toBe(true);
    click(part("next"));
    expect(deal.isOpen()).toBe(false);
    expect(done).toHaveBeenCalledTimes(2);
  });

  it("keep until later when the player would sooner play on, and none is lost", () => {
    const { deal, part } = setDeal();
    for (const title of ["One", "Two", "Three"]) deal.win({ entry, title });
    deal.open(vi.fn());
    click(part("later"));
    expect(deal.isOpen()).toBe(false);
    expect(deal.waiting()).toBe(2);
    deal.open(vi.fn());
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape" }));
    expect(deal.waiting()).toBe(1);
    deal.reset();
    expect(deal.waiting()).toBe(0);
  });

  it("can be switched off, and let no key through to the game while one is up", () => {
    const { deal, part } = setDeal();
    const heard = vi.fn();
    window.addEventListener("keydown", heard);
    deal.win({ entry, title: "One" });
    deal.win({ entry, title: "Two" });
    deal.open(vi.fn());
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
    expect(heard).not.toHaveBeenCalled();
    const wanted = part("wanted");
    if (wanted instanceof HTMLInputElement) wanted.checked = false;
    click(part("next"));
    expect(deal.isOpen()).toBe(false);
    deal.win({ entry, title: "Three" });
    const done = vi.fn();
    deal.open(done);
    expect(done).toHaveBeenCalledOnce();
    expect(deal.isOpen()).toBe(false);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
    expect(heard).toHaveBeenCalledOnce();
    window.removeEventListener("keydown", heard);
  });

  it("are saved and shared where the browser lets them, and say what to do where it does not", async () => {
    const { deal, part } = setDeal();
    deal.win({ entry, title: "One" });
    click(part("save"));
    click(part("share"));
    deal.open(vi.fn());
    click(part("save"));
    expect(part("hint")?.textContent).toBe(cardWords.saved);
    click(part("share"));
    expect(part("hint")?.textContent).toBe(cardWords.unshared);
    const share = vi.fn<(data: ShareData) => Promise<void>>();
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: share,
    });
    share.mockResolvedValueOnce();
    click(part("share"));
    await flush();
    expect(share.mock.lastCall?.[0].files).toHaveLength(1);
    // The one that went is a copy of its own: the next has another number.
    expect(pen.texts().some((text) => text.includes("COPY 2"))).toBe(true);
    share.mockRejectedValueOnce(new DOMException("left", "AbortError"));
    click(part("share"));
    await flush();
    expect(part("hint")?.textContent).toBe(cardWords.hint);
    share.mockRejectedValueOnce(new Error("no"));
    click(part("share"));
    await flush();
    expect(part("hint")?.textContent).toBe(cardWords.unshared);
    Reflect.deleteProperty(navigator, "share");
  });

  it("are checked from a saved picture, which says so when there is no seal on it", async () => {
    const { deal, part } = setDeal();
    deal.win({ entry, title: "One" });
    deal.open(vi.fn());
    click(part("ask"));
    const file = part("file");
    if (file === null) throw new Error("no file box");
    file.dispatchEvent(new Event("change"));
    Object.defineProperty(file, "files", { value: [new File(["x"], "a.png")] });
    file.dispatchEvent(new Event("change"));
    expect(part("hint")?.textContent).toBe(cardWords.looking);
    await flush();
    expect(part("hint")?.textContent).toBe(cardWords.none);
    vi.stubGlobal("createImageBitmap", async () => ({ close: vi.fn() }));
    Object.assign(pen.context, {
      getImageData: () => ({
        data: new Uint8ClampedArray(1000 * 1400 * 4),
        width: 1000,
      }),
    });
    expect(await checkPicture(new Blob(["x"]))).toBeNull();
  });

  it("break a long boast in two halves", () => {
    expect(halves("Short", 20)).toEqual(["Short"]);
    expect(halves("One two three four", 10)).toEqual(["One two", "three four"]);
    expect(halves("Unbreakableword", 5)).toHaveLength(1);
  });
});

describe("the signs over the picture", () => {
  const state = step(start(3), "lead", 0);
  const at = (more: Partial<RunState>): RunState => ({ ...state, ...more });
  const { player } = state;

  it("offer the move that would do something to the nearest thing in reach", () => {
    expect(offerOf(state)).toBeNull();
    const near = { brokenAt: -1, x: player.x + 900, y: player.y };
    expect(offerOf(at({ crates: [near as never], round: 1 }))?.move).toBe(
      "shoot",
    );
    const last = { round: 2, tick: 9000 };
    expect(offerOf(at({ ...last, cages: [near as never] }))?.move).toBe("grow");
    const ghost = { ghost: true, takenAt: -1, x: player.x, y: player.y + 500 };
    expect(offerOf(at({ ...last, items: [ghost as never] }))?.move).toBe(
      "vision",
    );
    expect(offerOf(at({ phase: "over" }))).toBeNull();
  });

  it("warn of a snowball that will pass close, and of no other", () => {
    const ball = { r: 500, vx: -80, vy: 0, x: player.x + 4000, y: player.y };
    const balls = [
      ball,
      { ...ball, vx: 80 },
      { ...ball, y: player.y + 9000 },
      { ...ball, vx: 0 },
    ];
    expect(threatsOf(at({ snowballs: balls as never }))).toHaveLength(1);
  });

  it("stand on the edge the way a thing lies, and nowhere when it is in sight", () => {
    expect(edgeOf({ ahead: true, x: 0.5, y: 0.5 })).toBeNull();
    const right = edgeOf({ ahead: true, x: 3, y: 0.5 });
    expect(right?.x).toBeGreaterThan(0.8);
    expect(right?.turn).toBeCloseTo(90);
    // Behind the camera: it points down, at the player's back.
    expect(edgeOf({ ahead: false, x: 0.5, y: 0.2 })?.y).toBeGreaterThan(0.8);
  });
});

describe("the company the page keeps", () => {
  it("watches a whole run: it speaks, marks, chimes for a full lantern, and holds the run while cards are up", () => {
    const { deal, part } = setDeal();
    const sfx = vi.fn();
    const signs = byId("signs", HTMLElement);
    const living = createLiving({
      deal,
      device: "computer",
      hand: () => "keys",
      sfx,
      signs,
      speech: byId("speech", HTMLElement),
    });
    const { inputs } = playBot(1000, 0, strong);
    living.begin(0, 1000, document.createElement("canvas"));
    let held = 0;
    let marks = 0;
    let seen = false;
    for (const [, now] of frames(1000, inputs)) {
      if (!seen && now.tallies[0]?.crystal === 1) {
        seen = true;
        living.earn("first-crystal", "First spark", now);
      }
      if (living.holds(now)) {
        held += 1;
        expect(now.tick - now.phaseTick).toBeGreaterThan(interludeTicks - 10);
        expect(living.frame(now, 1 / 60, () => null)).toBe(0);
        click(part("next"));
        expect(living.holds(now)).toBe(false);
      }
      living.frame(now, 1 / 60, (x, _y, z) => ({
        ahead: true,
        x: 0.5 + x / 9,
        y: 0.5 + z / 9,
      }));
      marks += signs.querySelectorAll(":scope > :not([hidden])").length;
    }
    expect(held).toBe(1);
    expect(marks).toBeGreaterThan(10);
    const sounds = sfx.mock.calls.map(([name]) => String(name));
    expect(sounds).toContain("lantern");
    expect(sounds.some((name) => name.startsWith("volt"))).toBe(true);
    living.end();
    expect(byId("speech", HTMLElement).hidden).toBe(true);
    expect(signs.querySelectorAll(":scope > :not([hidden])")).toHaveLength(0);
  }, 60_000);
});

describe("a controller in a menu", () => {
  it("carries its highlight from button to button and presses the one it is on", () => {
    expect(stepMenu(null, 1)).toBe(false);
    const panel = byId("result", HTMLElement);
    panel.hidden = false;
    const pressed = vi.fn();
    panel
      .querySelector('[data-part="share"]')
      ?.addEventListener("click", pressed);
    stepMenu(panel, 1);
    stepMenu(panel, 1);
    stepMenu(panel, 0);
    expect(pressed).toHaveBeenCalledOnce();
    stepMenu(panel, -1);
    expect(document.activeElement?.getAttribute("data-part")).toBe("again");
    expect(hasShapes("Sony DualSense (054c)")).toBe(true);
    expect(hasShapes("Xbox 360 Controller")).toBe(false);
  });
});
