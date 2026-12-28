// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { byHand, inHand, takeInHand } from "../src/in-hand.ts";
import { attachHands } from "../src/page/attach.ts";
import { attachController, padsNow } from "../src/page/controller.ts";
import { createPicker } from "../src/page/picker.ts";
import { piecesOf } from "../src/page/keycaps.ts";
import { acts, namesOf } from "../src/page/pads.ts";
import { nearLines } from "../src/script/nearby.ts";
import { hints } from "../src/script/speech.ts";
import { byId, loadPage, pointer } from "./support/dom.ts";
import { hands } from "./support/hands.ts";
import { joystick, pad } from "./support/pads.ts";

let going = true;
let playing = true;
let after = false;
beforeEach(() => {
  loadPage();
  [going, playing, after] = [true, true, false];
});
afterEach(() => {
  takeInHand(null);
  vi.unstubAllGlobals();
});

describe("the words, with a controller in hand", () => {
  const says = (line: { text: string; touch?: string }): string =>
    piecesOf(byHand(line.text, line.touch ?? line.text))
      .map(({ cap, text }) => (cap ? `[${text}]` : text))
      .join("");

  it("name its own buttons, on every make", () => {
    takeInHand(namesOf(pad()));
    expect(says(nearLines.rune.first)).toBe(
      "Old writing! Press [X] and I'll read it to you.",
    );
    expect(says(nearLines.drop.first)).toBe(
      "That's a big drop! Hold [A] and [LB] to fly over.",
    );
    expect(says(hints.walk)).toBe(
      "Use the stick to walk. Hold [LB] and I'll run!",
    );
    takeInHand(namesOf(pad([], [], { id: "DUALSHOCK 4 Wireless Controller" })));
    expect(says(nearLines.brazier.first)).toBe(
      "Cold as stone. Hold [R2] and I'll light it!",
    );
    takeInHand(namesOf(pad([], [], { id: "Pro Controller (057e 2009)" })));
    expect(says(nearLines.gap.first)).toBe(
      "Mind the gap! Press [B] to hop it.",
    );
    takeInHand(namesOf(joystick([], [])));
    expect(says(nearLines.crack.again)).toBe(
      "More cracks! Hold [button 5] to blast them.",
    );
    expect(
      byHand("HOLD SPACE + SHIFT", "HOLD HOP").replaceAll("\u2060", ""),
    ).toBe("HOLD BUTTON 2 + BUTTON 9");
  });

  it("leave alone a line that names no key, and the arrows that show the way", () => {
    takeInHand(namesOf(pad()));
    const line = "Follow the arrows west! RUN!";
    expect(byHand(line, line)).toBe(line);
  });

  it("have a name for every button of every make", () => {
    for (const id of ["Xbox", "DualSense", "Nintendo Switch Pro Controller"]) {
      const names = Object.values(namesOf(pad([], [], { id })));
      expect(names).not.toContain("?");
      expect(new Set(names).size).toBe(acts.length - 1);
    }
  });
});

describe("the page, with a controller", () => {
  const join = () => {
    const { calls, made } = hands();
    const main = document.querySelector("main");
    if (main === null) throw new Error("the page has no main");
    const read = attachHands(
      main,
      { ...made, running: () => going },
      {
        after: () => after,
        chooser: { turn: () => false },
        offeredFor: () => 9_999,
        playing: () => playing,
      },
    );
    return { calls, main, read };
  };

  it("hears the buttons as it hears the keys, and knows what is in hand", () => {
    const { calls, main, read } = join();
    let pads = [pad([7], [0, -1])];
    vi.stubGlobal("navigator", { getGamepads: () => pads });
    read(0);
    expect(main.dataset.hand).toBe("controller");
    pads = [pad()];
    read(16);
    expect(calls).toEqual(["steer 0,1", "fire true", "stop", "fire false"]);
    // A finger on the glass, and its ring and buttons are back.
    pointer(byId("stage"), "pointerdown", { x: 100, y: 100 });
    expect(main.dataset.hand).toBe("");
    read(32);
    expect(main.dataset.hand).toBe("");
    // And a key of the keyboard's own puts it down too.
    pads = [pad([2])];
    read(48);
    expect(main.dataset.hand).toBe("controller");
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
    expect(inHand()).toBeNull();
  });

  it("goes back to the dragons with the button for back, once a run is over", () => {
    [going, playing] = [false, false];
    const { read } = join();
    const dragons = document.querySelector<HTMLButtonElement>("#dragons");
    const back = vi.fn();
    dragons?.addEventListener("click", back);
    let pads = [pad([1])];
    vi.stubGlobal("navigator", { getGamepads: () => pads });
    read(0);
    expect(back).not.toHaveBeenCalled();
    if (dragons !== null) dragons.disabled = false;
    pads = [pad()];
    read(16);
    pads = [pad([1])];
    read(32);
    expect(back).toHaveBeenCalledOnce();
  });

  it("plays on without one where the browser keeps them to itself", () => {
    vi.stubGlobal("navigator", {
      getGamepads: () => {
        throw new DOMException("not here", "SecurityError");
      },
    });
    expect(padsNow()).toEqual([]);
    const { made } = hands();
    const main = document.createElement("main");
    expect(() =>
      attachController(main, {
        after: () => false,
        hands: made,
        picker: createPicker(() => true),
        playing: () => true,
      })(0),
    ).not.toThrow();
  });
});
