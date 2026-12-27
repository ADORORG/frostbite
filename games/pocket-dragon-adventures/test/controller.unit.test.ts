// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { inHand, takeInHand } from "../src/in-hand.ts";
import { createController } from "../src/page/controller.ts";
import { attachKeyboard } from "../src/page/controls.ts";
import { createPicker } from "../src/page/picker.ts";
import { kindOf, namesOf, type PadLike } from "../src/page/pads.ts";
import { loadPage } from "./support/dom.ts";
import { hands } from "./support/hands.ts";
import { joystick, pad } from "./support/pads.ts";

let going = true;
let playing = true;
let after = false;
let heard: string[] = [];
const hear = (event: KeyboardEvent): void => {
  heard.push(
    `${event.type === "keydown" ? (event.repeat ? "again" : "down") : "up"} ${event.code}`,
  );
};
const set = () => {
  const { calls, made } = hands();
  const read = createController({
    after: () => after,
    picker: createPicker(() => playing),
    hands: { ...made, running: () => going },
    playing: () => playing,
  });
  return { calls, made, read };
};
beforeEach(() => {
  loadPage();
  [going, playing, after, heard] = [true, true, false, []];
  window.addEventListener("keydown", hear);
  window.addEventListener("keyup", hear);
});
afterEach(() => {
  window.removeEventListener("keydown", hear);
  window.removeEventListener("keyup", hear);
  takeInHand(null);
  vi.unstubAllGlobals();
});

describe("a controller in a run", () => {
  it("steers with the stick, only when it has turned somewhere else, and stands still in the middle", () => {
    const { calls, read } = set();
    read([pad([], [0.1, 0.12])], 0);
    expect(calls).toEqual([]);
    read([pad([], [0, -1])], 16);
    read([pad([], [0.05, -0.97])], 32);
    read([pad([], [1, 0])], 48);
    read([pad([4], [1, 0])], 64);
    read([pad([], [0, 0])], 80);
    expect(calls).toEqual(["steer 0,1", "steer 1,0", "steer 1,0 fast", "stop"]);
  });

  it("steers with the cross as well", () => {
    const { calls, read } = set();
    read([pad([12])], 0);
    read([pad([12, 15])], 16);
    read([pad([13])], 32);
    read([pad([14])], 48);
    expect(calls).toEqual([
      "steer 0,1",
      "steer 1,1",
      "steer 0,-1",
      "steer -1,0",
    ]);
  });

  it("holds and lets go of the key that each button is", () => {
    const { made } = set();
    const detach = attachKeyboard(made);
    const { read } = set();
    for (const place of [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11]) {
      read([pad([place])], 0);
      read([pad([place])], 16);
      read([pad()], 32);
    }
    detach();
    expect(heard).toEqual(
      [
        "Space",
        "KeyC",
        "KeyE",
        "KeyV",
        "KeyX",
        "KeyB",
        "KeyF",
        "KeyQ",
        "KeyP",
        "KeyI",
        "KeyZ",
      ].flatMap((code) => [`down ${code}`, `up ${code}`]),
    );
  });

  it("takes a trigger pulled part of the way", () => {
    const { read } = set();
    const half = pad();
    const pulled = half.buttons.map((button, k) =>
      k === 7 ? { pressed: false, value: 0.5 } : button,
    );
    read([{ ...half, buttons: pulled }], 0);
    expect(heard).toEqual(["down KeyF"]);
  });

  it("lets go of everything when it is unplugged, and says no more of its buttons", () => {
    const { calls, read } = set();
    read([null, pad([7], [0, -1])], 0);
    expect(inHand()?.F).toBe("RT");
    read([null, null], 16);
    read([], 32);
    expect(calls).toEqual(["steer 0,1", "stop"]);
    expect(heard).toEqual(["down KeyF", "up KeyF"]);
    expect(inHand()).toBeNull();
  });

  it("goes over to another one as soon as that is touched", () => {
    const { calls, read } = set();
    const other = (down: readonly number[]): PadLike =>
      pad(down, [0, 0], { id: "DualSense Wireless Controller" });
    read([pad([], [0, -1]), other([])], 0);
    read([pad([]), other([0])], 16);
    expect(calls).toEqual(["steer 0,1", "stop"]);
    expect(inHand()?.Space).toBe("✕");
  });
});

describe("a controller out of a run", () => {
  it("is the arrows: pressed once, and again and again while the stick is held over", () => {
    playing = false;
    const { calls, read } = set();
    for (const time of [0, 100, 460, 500, 640])
      read([pad([], [0.9, 0.1])], time);
    read([pad([], [0, 0.8])], 700);
    read([pad([], [-0.8, 0])], 716);
    read([pad([], [0, -0.8])], 732);
    read([pad()], 748);
    expect(heard).toEqual([
      "down ArrowRight",
      "again ArrowRight",
      "again ArrowRight",
      "up ArrowRight",
      "down ArrowDown",
      "up ArrowDown",
      "down ArrowLeft",
      "up ArrowLeft",
      "down ArrowUp",
      "up ArrowUp",
    ]);
    expect(calls).toEqual([]);
  });

  it("goes on with the bottom button or Start, and back with the right one", () => {
    [going, playing] = [false, false];
    const { read } = set();
    for (const place of [0, 9, 1]) {
      read([pad([place])], 0);
      read([pad()], 16);
    }
    expect(heard.filter((one) => one.startsWith("down"))).toEqual([
      "down Enter",
      "down Enter",
      "down Escape",
    ]);
  });

  it("puts a card away with the hopping button in a run, which is not heard by accident", () => {
    playing = false;
    const { read } = set();
    read([pad([0])], 0);
    expect(heard).toEqual(["down Space"]);
  });

  it("leaves the credits with Start", () => {
    after = true;
    const { read } = set();
    read([pad([9])], 0);
    expect(heard).toEqual(["down Enter"]);
  });

  it("walks on after a card, if the stick is still held", () => {
    const { calls, read } = set();
    read([pad([], [0, -1])], 0);
    playing = false;
    read([pad([], [0, -1])], 16);
    playing = true;
    read([pad([], [0, -1])], 32);
    expect(calls).toEqual(["steer 0,1", "stop", "steer 0,1"]);
    expect(heard).toEqual(["down ArrowUp", "up ArrowUp"]);
  });
});

describe("a joystick", () => {
  it("fires with its trigger and does the rest with its numbered buttons", () => {
    const { calls, read } = set();
    read([joystick([0], [0, -0.9])], 0);
    read([joystick([1, 8], [0, -0.9])], 16);
    read([joystick([2, 3], [0, 0])], 32);
    expect(calls).toEqual(["steer 0,0.9", "steer 0,0.9 fast", "stop"]);
    expect(heard).toEqual([
      "down KeyF",
      "down Space",
      "up KeyF",
      "up Space",
      "down KeyC",
      "down KeyE",
    ]);
    expect(inHand()?.F).toBe("button 1");
  });

  it("steers with its hat, once that has moved from where it rests", () => {
    const { calls, read } = set();
    const hat = (at: number): PadLike =>
      joystick([], [0, 0, 0, 0, 0, 0, 0, 0, 0, at]);
    read([hat(0)], 0);
    expect(calls).toEqual([]);
    read([hat(-1)], 16);
    read([hat(-3 / 7)], 32);
    read([hat(1.2857)], 48);
    expect(calls).toHaveLength(3);
    expect(calls[0]).toBe("steer 0,1");
    expect(calls[1]).toMatch(/^steer 1,/u);
    expect(calls[2]).toBe("stop");
  });

  it("with too few buttons for running, runs when pushed right over", () => {
    const { calls, read } = set();
    read([joystick([], [0.7, 0], 4)], 0);
    read([joystick([], [1, 0], 4)], 16);
    expect(calls).toEqual(["steer 0.7,0", "steer 1,0 fast"]);
    expect(namesOf(joystick([], [], 4)).Shift).toBe("the stick right over");
    expect(namesOf(joystick([], [], 4)).P).toBe("?");
  });

  it("is told from an older gamepad, whose round buttons are in another order", () => {
    const old = pad([1], [0, 0], {
      count: 12,
      id: "0810-0001-USB Gamepad",
      mapping: "",
    });
    expect(kindOf(old)).toBe("old");
    const { read } = set();
    read([old], 0);
    expect(heard).toEqual(["down Space"]);
    expect(inHand()?.Space).toBe("button 2");
  });
});
