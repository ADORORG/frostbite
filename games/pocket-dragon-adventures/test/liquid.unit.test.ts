// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";

import { attachLiquid, placeOn } from "../src/page/liquid.ts";
import { createPack, foldMs } from "../src/page/pack.ts";
import { startRun } from "../src/rules/state.ts";
import { byId, loadPage, pointer } from "./support/dom.ts";

// The buttons answering the hand, and the backpack folding itself away.
beforeEach(loadPage);

describe("the liquid buttons", () => {
  it("lean and shine toward the pointer, give when pressed, ring, and settle", () => {
    attachLiquid(document);
    const drop = byId("pack-toggle");
    drop.getBoundingClientRect = () =>
      ({ height: 40, left: 100, top: 200, width: 80 }) as DOMRect;
    expect(placeOn(drop, 120, 230)).toEqual({ across: 0.25, down: 0.75 });
    expect(placeOn(drop, 0, 999)).toEqual({ across: 0, down: 1 });
    pointer(drop, "pointermove", { x: 160, y: 210 });
    expect(drop.style.getPropertyValue("--at-x")).toBe("75.0%");
    expect(drop.style.getPropertyValue("--lean-x")).toBe("0.500");
    pointer(drop, "pointerdown", { x: 100, y: 200 });
    expect(drop.classList.contains("pressed")).toBe(true);
    expect(drop.classList.contains("rippling")).toBe(true);
    pointer(drop, "pointerup");
    expect(drop.classList.contains("pressed")).toBe(false);
    expect(drop.style.getPropertyValue("--lean-x")).toBe("0");
    // From the keyboard, from its middle; a held key does not ring again; and nothing happens off the buttons.
    drop.classList.remove("rippling");
    drop.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "Enter" }),
    );
    expect(drop.classList.contains("rippling")).toBe(true);
    drop.classList.remove("rippling");
    for (const event of [
      new KeyboardEvent("keydown", {
        bubbles: true,
        key: "Enter",
        repeat: true,
      }),
      new KeyboardEvent("keydown", { bubbles: true, key: "x" }),
    ])
      drop.dispatchEvent(event);
    pointer(byId("main"), "pointerdown");
    pointer(byId("main"), "pointermove");
    expect(drop.classList.contains("rippling")).toBe(false);
    drop.getBoundingClientRect = () =>
      ({ height: 0, left: 0, top: 0, width: 0 }) as DOMRect;
    expect(placeOn(drop, 5, 5)).toEqual({ across: 0.5, down: 0.5 });
  });
});

describe("the backpack", () => {
  it("folds itself away after six seconds alone, and stays while it is looked through", () => {
    const pack = createPack();
    const box = byId("pack");
    const state = startRun(1);
    pack.show(state, 0);
    if (box.dataset.open !== "true") pack.toggle();
    pack.show(state, 1_000);
    expect(box.dataset.open).toBe("true");
    pack.show(state, 1_000 + foldMs - 1);
    expect(box.dataset.open).toBe("true");
    pointer(byId("pack-panel"), "pointermove");
    pack.show(state, 1_000 + foldMs);
    expect(box.dataset.open).toBe("true");
    pack.show(state, 1_000 + foldMs * 2);
    expect(box.dataset.open).toBe("false");
    expect(box.dataset.slim).toBe("true");
    // Something new going in brings its name back beside its icon for a while.
    pack.show({ ...state, eggs: 1, tick: 5 }, 20_000);
    expect(box.dataset.slim).toBe("false");
    pack.show({ ...state, eggs: 1, tick: 6 }, 20_020);
    pack.show({ ...state, eggs: 1, tick: 7 }, 20_020 + foldMs);
    expect(box.dataset.slim).toBe("true");
  });
});
