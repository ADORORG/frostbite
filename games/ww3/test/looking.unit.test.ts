// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { createLook } from "../src/app-look.ts";
import { createLooking } from "../src/looking.ts";
import { facing, createWalker, arrive } from "../src/world/walker.ts";

// Looking about: a drag over the picture or a controller's right stick turns the camera round the player and tips it; the page's own
// buttons are left alone; and a view the player has turned stays as they put it for a while.

const drag = (
  on: EventTarget,
  type: string,
  x: number,
  y: number,
  id = 1,
): void => {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
  Object.defineProperty(event, "pointerId", { value: id });
  on.dispatchEvent(event);
};
const stick = (...right: number[]) => ({ axes: [0, 0, ...right] });

describe("looking about", () => {
  it("turns by a drag, followed off the picture and let go of anywhere, one finger at a time", () => {
    const stage = document.createElement("div");
    const button = document.createElement("button");
    stage.append(button);
    document.body.replaceChildren(stage);
    const looking = createLooking(stage);
    expect(looking.take()).toEqual([0, 0]);
    drag(window, "pointermove", 50, 50);
    expect(looking.take()).toEqual([0, 0]);
    drag(stage, "pointerdown", 100, 100);
    drag(stage, "pointerdown", 10, 10, 2);
    drag(window, "pointermove", 200, 60);
    drag(window, "pointermove", 900, 900, 2);
    const [across, up] = looking.take();
    expect(across).toBeGreaterThan(0.3);
    expect(up).toBeGreaterThan(0.1);
    // Asked again, nothing more.
    expect(looking.take()).toEqual([0, 0]);
    drag(window, "pointerup", 0, 0, 2);
    drag(window, "pointermove", 210, 60);
    expect(looking.take()[0]).toBeGreaterThan(0);
    drag(window, "pointerup", 0, 0);
    drag(window, "pointermove", 400, 60);
    expect(looking.take()).toEqual([0, 0]);
    // A press on a button is the button's.
    drag(button, "pointerdown", 0, 0);
    drag(window, "pointermove", 90, 0);
    expect(looking.take()).toEqual([0, 0]);
    // The window left mid-drag lets go.
    drag(stage, "pointerdown", 0, 0);
    window.dispatchEvent(new Event("blur"));
    drag(window, "pointermove", 90, 0);
    expect(looking.take()).toEqual([0, 0]);
  });

  it("turns by a controller's right stick, and takes no notice of one at rest or with none", () => {
    const looking = createLooking(document.createElement("div"));
    looking.poll([null, stick(), stick(0.05, -0.1)]);
    expect(looking.take()).toEqual([0, 0]);
    looking.poll([stick(1, -1)]);
    const [across, up] = looking.take();
    expect(across).toBeGreaterThan(0);
    expect(up).toBeGreaterThan(0);
  });

  it("keeps the view as the player turned it for a while, then comes back behind them; tipped only so far", () => {
    const walker = createWalker();
    arrive(walker, "town", 0, 19, 0);
    const view = createLook();
    view.follow(walker, 0.1);
    const behind = facing(walker.yaw);
    view.follow(walker, 0.1, [1, 0.3]);
    expect(view.now()).toBeCloseTo(behind + 1);
    walker.moving = true;
    for (let at = 0; at < 20; at += 1) view.follow(walker, 0.1);
    expect(view.now()).toBeCloseTo(behind + 1);
    for (let at = 0; at < 80; at += 1) view.follow(walker, 0.1);
    expect(Math.abs(view.now() - behind)).toBeLessThan(0.05);
    view.follow(walker, 0.1, [0, -99]);
    const down = view.tilt();
    view.follow(walker, 0.1, [0, 99]);
    expect(down).toBeGreaterThan(0.9);
    expect(view.tilt()).toBeLessThan(0);
    expect(view.tilt()).toBeGreaterThan(-0.5);
    // Walking back toward the camera hardly turns it.
    for (let at = 0; at < 40; at += 1) view.follow(walker, 0.1);
    walker.yaw += Math.PI;
    const was = view.now();
    view.follow(walker, 0.1);
    expect(Math.abs(view.now() - was)).toBeLessThan(0.2);
  });
});
