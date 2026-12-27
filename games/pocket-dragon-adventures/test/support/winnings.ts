import { type Mock, vi } from "vitest";

import { createKeeping, type Keeping } from "../../src/page/keeping.ts";
import { createWinnings, type Winnings } from "../../src/page/winnings.ts";
import { startRun } from "../../src/rules/state.ts";
import type { PlayState } from "../../src/rules/types.ts";
import { loadPage, recorder } from "./dom.ts";

// The part of the page that gives the player what they win, on its own: for `beforeEach` and `afterEach`, and to set one up.
export function openPage(): void {
  loadPage();
  vi.stubGlobal("Path2D", class {});
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => recorder().context as never,
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
    "data:image/png;base64,AA==",
  );
}

export const press = (code: string): void =>
  void window.dispatchEvent(
    new KeyboardEvent("keydown", { cancelable: true, code }),
  );
const made: Winnings[] = [];
export const settle = async (): Promise<void> => {
  for (let k = 0; k < 12; k += 1) await Promise.resolve();
};
export const start: PlayState = { ...startRun(3), tick: 100, world: 100 };
interface SetUp {
  readonly badges: { readonly earn: Mock };
  readonly ids: () => readonly string[];
  readonly keeping: Keeping;
  readonly pause: { readonly paused: () => boolean };
  readonly save: Mock;
  readonly winnings: Winnings;
}
export const setUp = (state: PlayState = start): SetUp => {
  const save = vi.fn(() => Promise.resolve());
  let paused = false;
  const pause = {
    paused: () => paused,
    set: vi.fn((on: boolean) => {
      paused = on;
    }),
    subscribe: () => () => undefined,
    toggle: () => {
      paused = !paused;
    },
  };
  const keeping = createKeeping(
    { progress: { save } } as never,
    pause as never,
  );
  const badges = { earn: vi.fn() };
  const winnings = createWinnings({
    badges,
    choice: () => ({ dragon: "tiger", outfit: "street" }),
    figure: () => Promise.resolve(null),
    keeping,
    pause,
    running: () => true,
    seed: () => 3,
    sfx: vi.fn(),
    state: () => state,
    titles: () => new Map([["first-shard", "First shard"]]),
  });
  made.push(winnings);
  const ids = () => winnings.cards.list().map((card) => card.id);
  return { badges, ids, keeping, pause, save, winnings };
};

// What a test left open or held up listens to the one window: it is shut, and put down.
export function shutPage(): void {
  for (const { examiner } of made.splice(0)) examiner.frame(start, 1e9, false);
  for (let k = 0; k < 3; k += 1) press("Escape");
}
