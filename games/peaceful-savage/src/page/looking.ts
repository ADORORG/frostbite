import type { Turned } from "../view/camera.ts";

// The camera in the player's hand: a drag with the mouse (or a finger on the right of a touch screen) swings it round whoever they play and
// up and down, the wheel or a pinch brings it nearer, and Z and C turn it from the keyboard. It stays where it is put. Only once they have let
// go and walked on for a while does it drift round behind them again. It changes what is seen, never what happens.
export interface Looking {
  // Whether a pointer that has just gone down is for looking round with.
  readonly grabs: (event: PointerEvent) => boolean;
  // Where the camera has been turned to, a frame later; `walking` is whether the lead walks.
  readonly frame: (time: number, walking: boolean) => Turned;
}

const perPixel = 0.0062;
const [lowest, highest] = [-0.32, 0.85];
const [nearest, farthest] = [0.5, 1.9];
// The share of a touch screen, from the right, that looks round; the rest walks.
export const lookingSide = 0.42;
// How long after the hand is taken off, walking, the camera starts to come round again (milliseconds).
export const keepsMs = 2_500;

const between = (value: number, least: number, most: number): number =>
  Math.max(least, Math.min(most, value));

export function attachLooking(
  screen: HTMLElement,
  active: () => boolean,
): Looking {
  let pointer: number | null = null;
  let x = 0;
  let y = 0;
  let round = 0;
  let over = 0;
  let near = 1;
  let moved = Number.NEGATIVE_INFINITY;
  let last = 0;
  const keys = new Set<string>();
  const grabs = (event: PointerEvent): boolean => {
    if (event.pointerType === "mouse") return true;
    const box = screen.getBoundingClientRect();
    return event.clientX > box.right - box.width * lookingSide;
  };
  screen.addEventListener("pointerdown", (event) => {
    if (!active() || pointer !== null || !grabs(event)) return;
    pointer = event.pointerId;
    x = event.clientX;
    y = event.clientY;
    screen.dataset.looking = "true";
  });
  // On the window, so a drag that leaves the picture goes on turning it.
  window.addEventListener("pointermove", (event) => {
    if (event.pointerId !== pointer) return;
    round -= (event.clientX - x) * perPixel;
    over = between(
      over + (event.clientY - y) * perPixel * 0.7,
      lowest,
      highest,
    );
    x = event.clientX;
    y = event.clientY;
    moved = last;
  });
  const letGo = (event: PointerEvent): void => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    delete screen.dataset.looking;
  };
  window.addEventListener("pointerup", letGo);
  window.addEventListener("pointercancel", letGo);
  screen.addEventListener(
    "wheel",
    (event) => {
      if (!active()) return;
      event.preventDefault();
      near = between(near * Math.exp(event.deltaY * 0.0012), nearest, farthest);
    },
    { passive: false },
  );
  window.addEventListener("keydown", (event) => {
    if (active() && (event.code === "KeyZ" || event.code === "KeyC"))
      keys.add(event.code);
  });
  window.addEventListener("keyup", (event) => {
    keys.delete(event.code);
  });
  window.addEventListener("blur", () => {
    keys.clear();
    pointer = null;
  });
  return {
    frame(time, walking) {
      const dt = between((time - last) / 1_000, 0, 0.1);
      last = time;
      if (!active()) {
        round = 0;
        over = 0;
        keys.clear();
      }
      if (keys.size > 0) {
        round +=
          ((keys.has("KeyZ") ? 1 : 0) - (keys.has("KeyC") ? 1 : 0)) * dt * 2.2;
        moved = time;
      }
      const held = pointer !== null || keys.size > 0;
      if (held) moved = Math.max(moved, time - 200);
      if (walking && !held && time - moved > keepsMs) {
        // The short way round.
        round = Math.atan2(Math.sin(round), Math.cos(round));
        const left = Math.exp(-1.3 * dt);
        round *= left;
        over *= left;
      }
      return { held, near, over, round };
    },
    grabs,
  };
}
