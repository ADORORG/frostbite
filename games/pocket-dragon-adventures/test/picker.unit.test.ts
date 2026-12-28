// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { takeInHand } from "../src/in-hand.ts";
import { createController } from "../src/page/controller.ts";
import { namesOf } from "../src/page/pads.ts";
import { createPicker } from "../src/page/picker.ts";
import { byId, loadPage } from "./support/dom.ts";
import { hands } from "./support/hands.ts";
import { joystick, pad } from "./support/pads.ts";

let playing = false;
let time = 0;
const picked = (): string | undefined =>
  document.querySelector('[data-picked="true"]')?.id;
const pressed: string[] = [];
const note = (event: Event): void => {
  if (event.target instanceof HTMLElement) pressed.push(event.target.id);
};
const join = () => {
  const { calls, made } = hands();
  const read = createController({
    after: () => false,
    hands: { ...made, running: () => true },
    picker: createPicker(() => playing),
    playing: () => playing,
  });
  // A button down and up again.
  const tap = (...places: number[]): void => {
    for (const place of places) {
      read([pad([place])], (time += 16));
      read([pad()], (time += 16));
    }
  };
  return { calls, read, tap };
};
const [cross, square] = [0, 2];
const [back, on] = [4, 5];

beforeEach(() => {
  loadPage();
  [playing, time] = [false, 0];
  pressed.length = 0;
  document.body.addEventListener("click", note);
});
afterEach(() => {
  document.body.removeEventListener("click", note);
  takeInHand(null);
});

describe("a card held up, with a controller", () => {
  beforeEach(() => {
    byId("examine").hidden = false;
    for (const id of ["examine-share", "examine-save"]) byId(id).hidden = false;
  });

  it("can be shared and saved: the shoulders go from button to button, and the bottom button presses", () => {
    const { tap } = join();
    tap(on);
    expect(picked()).toBe("examine-share");
    tap(on, cross);
    expect(picked()).toBe("examine-save");
    expect(pressed).toEqual(["examine-save"]);
    // Round again from either end, and never two at once.
    tap(back, back);
    expect(picked()).toBe("examine-auto");
    tap(on);
    expect(picked()).toBe("examine-share");
    expect(document.querySelectorAll("[data-picked]")).toHaveLength(1);
  });

  it("is put away as before while nothing is picked", () => {
    const { tap } = join();
    const keys: string[] = [];
    const hear = (event: KeyboardEvent): void => void keys.push(event.code);
    window.addEventListener("keydown", hear);
    tap(cross, square);
    window.removeEventListener("keydown", hear);
    expect(keys).toEqual(["Space", "KeyE"]);
    expect(pressed).toEqual([]);
  });

  it("keeps the highlight within it, and leaves it with the card", () => {
    const { tap } = join();
    for (let k = 0; k < 9; k += 1) {
      tap(on);
      expect(picked()).toMatch(/^examine-/u);
    }
    byId("examine").hidden = true;
    tap(cross);
    expect(pressed).toEqual([]);
  });

  it("keeps the highlight while the stick turns the card, and leaves it when the stick chooses a dragon", () => {
    const { read, tap } = join();
    const turn = (): void => {
      read([pad([], [1, 0])], (time += 16));
      read([pad()], (time += 16));
    };
    tap(on);
    turn();
    expect(picked()).toBe("examine-share");
    byId("examine").hidden = true;
    tap(on);
    expect(picked()).toBeDefined();
    turn();
    expect(picked()).toBeUndefined();
  });

  it("loses the highlight when the player goes over to the keys", () => {
    const { tap } = join();
    tap(on);
    takeInHand(null);
    expect(picked()).toBeUndefined();
  });
});

describe("the page, with a controller", () => {
  it("never comes to anything a player cannot see: least of all the quests for machines", () => {
    byId("lobby").hidden = false;
    for (const one of document.querySelectorAll("button")) one.disabled = false;
    const { tap } = join();
    const met = new Set<Element>();
    for (let k = 0; k < 80; k += 1) {
      tap(on);
      for (const one of document.querySelectorAll("[data-picked]"))
        met.add(one);
    }
    expect(met.size).toBeGreaterThan(5);
    expect(met).not.toContain(byId("agent-claim"));
    for (const one of met)
      expect(one.closest('[hidden], [aria-hidden="true"]')).toBeNull();
  });
});

describe("the backpack in a run, with a controller", () => {
  beforeEach(() => {
    playing = true;
    byId("pack").dataset.open = "true";
    byId("pack-panel").hidden = false;
    byId("pack-relics").innerHTML =
      '<li><button id="one">One</button></li><li><button id="two">Two</button></li>';
  });

  it("is looked through with the cross while the stick still walks", () => {
    const { calls, read, tap } = join();
    const looked: string[] = [];
    byId("pack-panel").addEventListener("picked", () => looked.push("look"));
    tap(15, 13);
    expect(picked()).toBe("two");
    tap(14, cross);
    expect(picked()).toBe("one");
    expect(pressed).toEqual(["one"]);
    // (Each look keeps it open.)
    expect(looked).toHaveLength(3);
    read([pad([], [0, -1])], (time += 16));
    expect(calls).toEqual(["steer 0,1"]);
  });

  it("is looked through with a joystick's hat", () => {
    const { read } = join();
    const hat = (at: number) => joystick([], [0, 0, 0, 0, 0, 0, 0, 0, 0, at]);
    read([hat(0)], 0);
    read([hat(-3 / 7)], 16);
    expect(picked()).toBe("one");
    read([hat(1.2857)], 32);
    read([hat(1 / 7)], 48);
    expect(picked()).toBe("two");
  });

  it("shut again, the cross walks and the bottom button hops, whatever was picked", () => {
    const { calls, tap } = join();
    tap(15);
    byId("pack").dataset.open = "false";
    tap(12, cross);
    expect(calls).toEqual(["steer 0,1", "stop"]);
    expect(pressed).toEqual([]);
    expect(picked()).toBeUndefined();
  });
});

it("says which buttons pick, by the names on them", () => {
  const names = namesOf(pad());
  expect([names.Shift, names.X, names.Space]).toEqual(["LB", "RB", "A"]);
});
