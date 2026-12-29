import type { GameWindow } from "./page.ts";

// Has a page in a test live faster than the clock on the wall: each of its frames is a twentieth of a second on from the last (the most the
// page takes one for), however soon it comes. A walk across town then takes a third of the time to wait for.
export function quicken(window: GameWindow): void {
  const next = window.requestAnimationFrame.bind(window);
  let now = window.performance.now();
  window.requestAnimationFrame = (frame) =>
    next(() => {
      now += 50;
      frame(now);
    });
}
