// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { attachKeyboard, type Hands } from "../src/page/controls.ts";
import { loadPage } from "./support/dom.ts";

let running = false;
let choosing = false;
let inMoment = false;
const hands = (): Hands => ({
  act: vi.fn(),
  cards: vi.fn(),
  choose: vi.fn(),
  choosing: () => choosing,
  hug: vi.fn(),
  end: vi.fn(),
  inMoment: () => inMoment,
  jump: vi.fn(),
  pack: vi.fn(),
  pause: vi.fn(),
  practise: vi.fn(),
  running: () => running,
  start: vi.fn(),
  steer: vi.fn(),
  turn: vi.fn(),
  vision: vi.fn(),
});

const key = (type: "keydown" | "keyup", code: string): void => {
  window.dispatchEvent(new KeyboardEvent(type, { bubbles: true, code }));
};
const press = (code: string): void => {
  key("keydown", code);
  key("keyup", code);
};

let detach: (() => void) | null = null;
beforeEach(() => {
  loadPage();
  running = false;
  choosing = false;
  inMoment = false;
});
afterEach(() => {
  detach?.();
  detach = null;
  vi.useRealTimers();
});

describe("the keys", () => {
  it("are all let go of when another window is looked at, so nobody walks on alone", () => {
    const held = hands();
    detach = attachKeyboard(held);
    // Before a run there is nothing to let go of.
    window.dispatchEvent(new Event("blur"));
    expect(held.steer).not.toHaveBeenCalled();
    running = true;
    key("keydown", "ArrowUp");
    key("keydown", "ShiftLeft");
    key("keydown", "KeyE");
    expect(held.steer).toHaveBeenLastCalledWith({ x: 0, y: 1 }, true);
    window.dispatchEvent(new Event("blur"));
    expect(held.steer).toHaveBeenLastCalledWith(null, false);
    expect(held.act).toHaveBeenLastCalledWith(false);
    detach();
    detach = null;
    const times = vi.mocked(held.steer).mock.calls.length;
    window.dispatchEvent(new Event("blur"));
    expect(held.steer).toHaveBeenCalledTimes(times);
  });

  it("turn to who leads before a run, and start it on Enter", () => {
    const held = hands();
    detach = attachKeyboard(held);
    press("ArrowLeft");
    press("KeyD");
    press("ArrowUp");
    press("KeyE");
    press("Enter");
    expect(held.turn).toHaveBeenNthCalledWith(1, -1);
    expect(held.turn).toHaveBeenNthCalledWith(2, 1);
    expect(held.turn).toHaveBeenCalledTimes(2);
    expect(held.steer).not.toHaveBeenCalled();
    expect(held.act).not.toHaveBeenCalled();
    expect(held.start).toHaveBeenCalledOnce();
  });

  it("walk with the arrows or WASD, act on E (held, it breathes in), jump on Space (in a moment it acts), and open vision, pause and practise", () => {
    running = true;
    const held = hands();
    detach = attachKeyboard(held);
    key("keydown", "ArrowUp");
    key("keydown", "KeyD");
    key("keyup", "ArrowUp");
    key("keyup", "KeyD");
    expect(held.steer).toHaveBeenNthCalledWith(1, { x: 0, y: 1 }, false);
    expect(held.steer).toHaveBeenNthCalledWith(2, { x: 1, y: 1 }, false);
    expect(held.steer).toHaveBeenNthCalledWith(3, { x: 1, y: 0 }, false);
    expect(held.steer).toHaveBeenLastCalledWith(null, false);
    // Shift held runs, and let go, walks again.
    key("keydown", "KeyW");
    key("keydown", "ShiftLeft");
    expect(held.steer).toHaveBeenLastCalledWith({ x: 0, y: 1 }, true);
    key("keyup", "ShiftLeft");
    expect(held.steer).toHaveBeenLastCalledWith({ x: 0, y: 1 }, false);
    key("keyup", "KeyW");
    // Walking about, Space jumps and acts on nothing; in a moment it is the act key, down and up.
    key("keydown", "Space");
    key("keyup", "Space");
    expect(held.jump).toHaveBeenCalledOnce();
    expect(held.act).not.toHaveBeenCalled();
    inMoment = true;
    key("keydown", "Space");
    key("keyup", "Space");
    inMoment = false;
    expect(held.act).toHaveBeenNthCalledWith(1, true);
    expect(held.act).toHaveBeenNthCalledWith(2, false);
    expect(held.jump).toHaveBeenCalledOnce();
    key("keydown", "KeyE");
    key("keyup", "KeyE");
    expect(held.act).toHaveBeenNthCalledWith(3, true);
    expect(held.act).toHaveBeenNthCalledWith(4, false);
    press("KeyQ");
    press("KeyP");
    press("Digit3");
    expect(held.vision).toHaveBeenCalledOnce();
    expect(held.pause).toHaveBeenCalledOnce();
    expect(held.practise).toHaveBeenCalledWith(2);
    choosing = true;
    press("Digit2");
    press("Digit5");
    expect(held.choose).toHaveBeenCalledWith(1);
    expect(held.practise).toHaveBeenLastCalledWith(4);
  });
});
