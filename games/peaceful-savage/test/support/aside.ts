import { afterEach, beforeEach, vi } from "vitest";

import type { EffectName } from "../../src/audio.ts";
import { createAside } from "../../src/page/aside/aside.ts";
import type { Card } from "../../src/page/cards.ts";
import type { News, PlayState } from "../../src/rules/types.ts";
import type { Find } from "../../src/script/finds.ts";
import type { Apart } from "../../src/view/apart.ts";
import { byId, loadPage } from "./dom.ts";
import { drawing } from "./pen.ts";
import { led } from "./states.ts";

// What the tests of the films, the close-ups and the backpack share: the page's own aside, on a clock of the test's.
export const news = (kind: News["kind"], detail = ""): News => ({
  detail,
  kind,
  tick: 1,
});
export const press = (
  code: string,
  over: KeyboardEventInit = {},
): KeyboardEvent => {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    code,
    ...over,
  });
  (document.activeElement ?? document.body).dispatchEvent(event);
  window.dispatchEvent(new KeyboardEvent("keyup", { code }));
  return event;
};

// The page's own, on a clock of the test's.
export function standing(deep = true) {
  let time = 1_000;
  const heard: EffectName[] = [];
  const opened: number[] = [];
  let carded = false;
  const pictured: Find[] = [];
  const aside = createAside({
    cardPanel: {
      isOpen: () => carded,
      open: (_, index = -1) => opened.push(index),
    },
    deep: () => deep,
    sfx: (effect) => heard.push(effect),
  });
  let cards: readonly Card[] = [];
  let state = led();
  const on = (ms = 16, free = true): Apart | null => {
    time += ms;
    return aside.frame({
      cards,
      free,
      picture: (find) => {
        pictured.push(find);
        return document.createElement("canvas");
      },
      running: true,
      state,
      time,
    });
  };
  // On until whatever is shown is over.
  const through = (): void => {
    for (let k = 0; k < 400 && on(100) !== null; k += 1);
  };
  return {
    aside,
    cover: (over: boolean) => {
      carded = over;
    },
    deal: (given: readonly Card[]) => {
      cards = given;
    },
    heard,
    now: () => time,
    on,
    opened,
    pictured,
    run: (next: PlayState) => {
      state = next;
    },
    through,
  };
}

export const title = (): string | null => byId("examine-name").textContent;
export const hidden = (id: string): boolean => byId(id).hidden;

// Each test has a page of its own, so what the last one's listens for on the window goes with it.
export function freshPages(): void {
  let listening: Parameters<typeof window.addEventListener>[] = [];
  beforeEach(() => {
    loadPage();
    drawing();
    listening = [];
    const listen = window.addEventListener.bind(window);
    vi.spyOn(window, "addEventListener").mockImplementation(
      (...on: Parameters<typeof window.addEventListener>) => {
        listening.push(on);
        listen(...on);
      },
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    for (const on of listening) window.removeEventListener(...on);
  });
}
