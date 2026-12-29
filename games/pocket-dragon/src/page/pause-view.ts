import { pauseCopy, type Pause } from "@frostbite/game-sdk/pause";

// Shows a pause on the page: the button says what it does next, and the note says the game is paused, then says again what it said before.
export function showPause(
  pause: Pick<Pause, "subscribe">,
  button: HTMLButtonElement,
  note: HTMLElement,
): void {
  let held = "";
  pause.subscribe((paused) => {
    button.textContent = paused ? pauseCopy.resume : pauseCopy.pause;
    button.dataset.paused = String(paused);
    if (paused) {
      held = note.textContent;
      note.textContent = pauseCopy.paused;
    } else note.textContent = held;
  });
}
