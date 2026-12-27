// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { EffectName } from "../src/audio.ts";
import { createExaminer, type Examiner, stashMs } from "../src/page/examine.ts";
import { findsIn, newFinds } from "../src/page/finds.ts";
import { createPack } from "../src/page/pack.ts";
import { shakeMoment } from "../src/rules/moments.ts";
import { startLair } from "../src/rules/quests.ts";
import { relicNames } from "../src/rules/relics.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { type Find, findWords } from "../src/script/finds.ts";
import { closeLooks } from "../src/view/close-up/subjects.ts";
import { byId, loadPage, pointer, recorder } from "./support/dom.ts";

// Holding a find up close: what counts as one, when it is held up, turning it with a finger, a mouse and the keys, looking closer, putting
// it in the backpack and taking it out again.
beforeEach(() => {
  loadPage();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => recorder().context as never,
  );
});
const start: PlayState = { ...startRun(4), tick: 100 };
const everything = Object.keys(closeLooks) as Find[];
const press = (code: string, name = "", type = "keydown"): boolean =>
  window.dispatchEvent(
    new KeyboardEvent(type, { cancelable: true, code, key: name }),
  );
const made: Examiner[] = [];
afterEach(() => {
  // Each listens to the one window; what a test left held up is put down.
  for (const examiner of made) examiner.frame(start, 1e9, false);
  made.length = 0;
});
const looking = () => {
  const heard: EffectName[] = [];
  const examiner = createExaminer((effect) => heard.push(effect));
  made.push(examiner);
  examiner.frame(start, 0, true);
  return { examiner, heard };
};

describe("the finds", () => {
  it("each have words and a look of their own", () => {
    const lair = startLair(1);
    if (lair.lair === null) throw new Error("no Lair");
    const all: PlayState = {
      ...start,
      eggs: 0b11,
      gifts: 0b1111111,
      lair: { ...lair.lair, keys: 0b111 },
      relics: 2 ** relicNames.length - 1,
      satchel: true,
      shards: 1,
    };
    expect([...findsIn(all)].sort()).toEqual([...everything].sort());
    expect(newFinds(start, all)).not.toContain("potion");
    expect(newFinds(start, { ...all, found: 1 })).toContain("potion");
    expect(newFinds(all, { ...all, found: 0b11, shards: 0b111 })).toEqual([
      "potion",
    ]);
    expect(newFinds(all, start)).toEqual([]);
    expect(newFinds({ ...all, tick: 900 }, all)).toEqual([]);
    const looks = everything.map((find) => findWords(find).look);
    expect(new Set(looks).size).toBe(everything.length);
    expect(findWords("lens").name).toBe("Glyph Lens");
  });
});

describe("holding one up", () => {
  it("happens as it is picked up, and Stash puts it away and lets the run go on", () => {
    const { examiner, heard } = looking();
    const picked = { ...start, relics: 0b1, tick: 110 };
    const held = examiner.frame(picked, 100, true);
    expect(held).toMatchObject({ find: "mouthpiece", near: 1, stashed: 0 });
    expect(examiner.opened()).toBe(true);
    expect(byId("examine").hidden).toBe(false);
    expect(byId("examine-name").textContent).toBe("Flute Mouthpiece");
    expect(byId("examine-stash").textContent).toContain("Stash");
    byId("examine-stash").click();
    byId("examine-stash").click();
    expect(
      examiner.frame(picked, 100 + stashMs / 2, true)?.stashed,
    ).toBeCloseTo(0.5);
    expect(examiner.frame(picked, 101 + stashMs, true)).toBeNull();
    expect(examiner.opened()).toBe(false);
    expect(byId("examine").hidden).toBe(true);
    expect(heard).toEqual(["examine", "stash"]);
  });

  it("waits for a scene to be over, never comes in the escape, and can be turned off", () => {
    const { examiner } = looking();
    const shaking: PlayState = {
      ...start,
      eggs: 0b1,
      moment: shakeMoment,
      momentAt: 110,
      tick: 110,
    };
    expect(examiner.frame(shaking, 100, true)).toBeNull();
    const calm = { ...shaking, moment: 0, tick: 900 };
    expect(examiner.frame(calm, 200, false)).toBeNull();
    expect(examiner.frame(calm, 300, true)?.find).toBe("egg0");
    press("Escape");
    examiner.frame(calm, 301 + stashMs, true);
    const running: PlayState = { ...calm, phase: "escape", relics: 1 };
    expect(examiner.frame(running, 900, true)).toBeNull();
    expect(
      examiner.frame({ ...running, phase: "out" }, 1_000, true),
    ).toBeNull();
    examiner.open("mouthpiece");
    byId("examine-auto").click();
    press("Escape");
    examiner.frame(running, 1_050, true);
    examiner.frame(running, 1_051 + stashMs, true);
    const more: PlayState = { ...running, phase: "out", relics: 0b11 };
    expect(examiner.frame(more, 1_600, true)).toBeNull();
    // A run that stops, or a new one, puts it down.
    examiner.open("lens");
    expect(examiner.opened()).toBe(true);
    examiner.open("shell");
    expect(examiner.frame(more, 1_700, true)?.find).toBe("lens");
    expect(examiner.frame(more, 1_800, false)).toBeNull();
    expect(examiner.opened()).toBe(false);
  });

  it("is turned by a drag, goes on turning a little, and is brought nearer by a pinch, a scroll or a key", () => {
    const { examiner } = looking();
    const box = byId("examine");
    const picked = { ...start, relics: 0b10000, tick: 110 };
    let time = 100;
    const frame = () => {
      time += 50;
      const now = examiner.frame(picked, time, true);
      if (now === null) throw new Error("it was put down");
      return now;
    };
    const first = frame();
    // Untouched, it turns slowly by itself.
    expect(frame().round).toBeGreaterThan(first.round);
    pointer(box, "pointerdown", { x: 100, y: 100 });
    pointer(box, "pointermove", { x: 200, y: 160 });
    const turned = frame();
    expect(turned.round).toBeGreaterThan(first.round + 1);
    expect(turned.over).toBeGreaterThan(first.over + 0.4);
    pointer(box, "pointermove", { x: 200, y: 9_000 });
    expect(frame().over).toBeLessThanOrEqual(1.45);
    // A second finger pinches.
    pointer(box, "pointerdown", { id: 2, x: 300, y: 9_000 });
    pointer(box, "pointermove", { id: 2, x: 320, y: 9_000 });
    pointer(box, "pointermove", { id: 2, x: 400, y: 9_000 });
    expect(frame().near).toBeGreaterThan(1.2);
    pointer(box, "pointerup", { id: 1 });
    pointer(box, "pointerup", { id: 2 });
    pointer(box, "pointermove", { x: 0, y: 0 });
    const let_ = frame();
    box.dispatchEvent(new WheelEvent("wheel", { deltaY: 9_000 }));
    expect(frame().near).toBe(0.75);
    press("Equal", "+");
    press("Minus", "-");
    press("Equal", "=");
    expect(frame().near).toBeGreaterThan(0.75);
    press("ArrowLeft");
    const left = frame();
    frame();
    expect(frame().round).toBeLessThan(left.round);
    press("ArrowLeft", "", "keyup");
    press("KeyS");
    expect(frame().over).toBeGreaterThanOrEqual(left.over);
    press("KeyS", "", "keyup");
    expect(let_.find).toBe("lens");
  });

  it("keeps the game's own keys from the run while it is up, and turns from one find to the next", () => {
    const { examiner } = looking();
    const heard = vi.fn();
    window.addEventListener("keydown", heard);
    press("KeyF");
    expect(heard).toHaveBeenCalledTimes(1);
    const picked = { ...start, relics: 0b11, tick: 110 };
    examiner.frame(picked, 100, true);
    press("KeyF");
    press("Tab");
    expect(heard).toHaveBeenCalledTimes(2);
    expect(byId("examine-next").hidden).toBe(false);
    byId("examine-next").click();
    const next = examiner.frame(picked, 150, true)?.find;
    expect(next).not.toBe("mouthpiece");
    byId("examine-previous").click();
    expect(examiner.frame(picked, 200, true)?.find).toBe("mouthpiece");
    // Enter on one of its other buttons presses that button, and does not stash.
    byId("examine-next").dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, code: "Enter" }),
    );
    expect(examiner.frame(picked, 250, true)?.stashed).toBe(0);
    press("Enter");
    expect(examiner.frame(picked, 300, true)?.stashed).toBeGreaterThan(0);
    pointer(byId("examine-stash"), "pointerdown", { x: 5, y: 5 });
    window.removeEventListener("keydown", heard);
  });
});

describe("the backpack", () => {
  it("holds its finds up again: a relic by its name, an egg, a shard or a potion by its slot", () => {
    const looked: Find[] = [];
    const pack = createPack((find) => looked.push(find));
    pack.show({ ...start, potions: 0 }, 0);
    byId("pack-eggs").parentElement?.click();
    expect(looked).toEqual([]);
    pack.show(
      { ...start, eggs: 0b1, potions: 1, relics: 0b10000, shards: 0b1 },
      50,
    );
    byId("pack-relics").querySelector<HTMLButtonElement>("button")?.click();
    for (const slot of ["eggs", "shards", "potions"])
      byId(`pack-${slot}`).parentElement?.click();
    expect(looked).toEqual(["lens", "egg0", "shard", "potion"]);
  });
});
