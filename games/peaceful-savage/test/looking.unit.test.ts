// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";

import type { Hands } from "../src/page/controls.ts";
import { attachLooking, keepsMs } from "../src/page/looking.ts";
import { attachTouch } from "../src/page/thumb.ts";
import { byId, loadPage, pointer } from "./support/dom.ts";

afterEach(() => {
  document.body.innerHTML = "";
});

const press = (type: string, code: string) =>
  window.dispatchEvent(new KeyboardEvent(type, { code }));

describe("the camera in the player's hand", () => {
  it("swings round and up with a drag, stays where it is put, and comes round again only after walking on a while", () => {
    loadPage();
    const screen = byId("screen");
    let active = true;
    const looking = attachLooking(screen, () => active);
    expect(looking.frame(0, false)).toEqual({
      held: false,
      near: 1,
      over: 0,
      round: 0,
    });
    pointer(screen, "pointerdown", { kind: "mouse", x: 100, y: 100 });
    expect(screen.dataset.looking).toBe("true");
    pointer(window, "pointermove", { kind: "mouse", x: 200, y: 150 });
    const turned = looking.frame(16, false);
    expect(turned.held).toBe(true);
    expect(turned.round).toBeCloseTo(-0.62);
    expect(turned.over).toBeGreaterThan(0.1);
    pointer(window, "pointerup", { kind: "mouse", x: 200, y: 150 });
    expect(screen.dataset.looking).toBeUndefined();
    // Standing still, it is left alone however long.
    for (let t = 1; t < 200; t += 1) looking.frame(16 + t * 100, false);
    expect(looking.frame(20_100, false).round).toBeCloseTo(-0.62);
    // Walking, it drifts back.
    for (let t = 1; t < 80; t += 1) looking.frame(20_100 + t * 100, true);
    expect(Math.abs(looking.frame(28_200, true).round)).toBeLessThan(0.02);
    // Right up, but never over the top; and another finger does not take it over.
    pointer(screen, "pointerdown", { kind: "mouse", x: 0, y: 0 });
    pointer(screen, "pointerdown", { id: 9, x: 5_000, y: 0 });
    pointer(window, "pointermove", { id: 9, x: 0, y: 0 });
    pointer(window, "pointermove", { kind: "mouse", x: 0, y: 9_000 });
    expect(looking.frame(28_300, true).over).toBeLessThan(0.9);
    expect(looking.frame(28_300 + keepsMs, true).held).toBe(true);
    // Not in a run, nothing is turned.
    active = false;
    expect(looking.frame(40_000, false)).toMatchObject({ over: 0, round: 0 });
  });

  it("comes nearer with the wheel, and turns with Z and C", () => {
    loadPage();
    const screen = byId("screen");
    const looking = attachLooking(screen, () => true);
    looking.frame(0, false);
    screen.dispatchEvent(new WheelEvent("wheel", { deltaY: -400 }));
    expect(looking.frame(10, false).near).toBeLessThan(0.7);
    screen.dispatchEvent(new WheelEvent("wheel", { deltaY: 9_000 }));
    expect(looking.frame(20, false).near).toBeCloseTo(1.9);
    press("keydown", "KeyZ");
    expect(looking.frame(70, false).round).toBeGreaterThan(0.05);
    press("keyup", "KeyZ");
    press("keydown", "KeyC");
    looking.frame(170, false);
    expect(looking.frame(270, false).round).toBeLessThan(0);
    window.dispatchEvent(new Event("blur"));
    expect(looking.frame(280, false).held).toBe(false);
  });

  it("on a touch screen takes the finger on the right, which still taps to act, and leaves the left one to walk", () => {
    loadPage();
    const screen = byId("screen");
    screen.getBoundingClientRect = () => new DOMRect(0, 0, 400, 700);
    const looking = attachLooking(screen, () => true);
    const done: string[] = [];
    let clock = 0;
    const hands = new Proxy(
      {},
      {
        get: (_, name) =>
          name === "running"
            ? () => true
            : name === "inMoment"
              ? () => false
              : (...args: unknown[]) =>
                  done.push(`${String(name)} ${JSON.stringify(args[0])}`),
      },
    ) as Hands;
    attachTouch(byId("main"), hands, () => clock, looking.grabs);
    pointer(screen, "pointerdown", { id: 1, x: 300, y: 300 });
    pointer(screen, "pointermove", { id: 1, x: 250, y: 300 });
    pointer(window, "pointermove", { id: 1, x: 250, y: 300 });
    // The other thumb walks at the same time.
    pointer(screen, "pointerdown", { id: 2, x: 80, y: 500 });
    pointer(screen, "pointermove", { id: 2, x: 80, y: 400 });
    expect(looking.frame(16, true).round).toBeGreaterThan(0.2);
    expect(done).toEqual(['steer {"x":0,"y":100}']);
    pointer(screen, "pointerup", { id: 2, x: 80, y: 400 });
    pointer(screen, "pointerup", { id: 1, x: 250, y: 300 });
    done.length = 0;
    pointer(screen, "pointerdown", { id: 3, x: 390, y: 300 });
    clock = 80;
    pointer(screen, "pointerup", { id: 3, x: 391, y: 300 });
    expect(done).toEqual(["act true", "act false"]);
    // Held there, it was not a tap.
    pointer(screen, "pointerdown", { id: 4, x: 390, y: 300 });
    clock = 900;
    pointer(screen, "pointerup", { id: 4, x: 391, y: 300 });
    expect(done).toHaveLength(2);
  });
});
