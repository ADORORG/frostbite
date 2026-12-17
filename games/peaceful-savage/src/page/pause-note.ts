import { pauseCopy, type Pause } from "@frostbite/game-sdk/pause";

// Keeps the pause button's words and the note under the screen in step with the pause: "Resume" and the pause note while paused, and the
// note the page would show anyway (`resting`) after.
export function followPause(
  pause: Pause,
  button: HTMLElement,
  note: HTMLElement,
  resting: () => string,
): void {
  pause.subscribe((paused) => {
    button.textContent = paused ? pauseCopy.resume : pauseCopy.pause;
    note.textContent = paused ? pauseCopy.paused : resting();
  });
}
