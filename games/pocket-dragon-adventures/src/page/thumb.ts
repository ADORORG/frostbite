import { attachTouchButtons } from "@frostbite/game-sdk/touch-buttons";

import type { Hands } from "./controls.ts";
import { element } from "./elements.ts";
import { createPad } from "./pad.ts";

// The player's hands on a touch screen (what each move does is told in `controls.ts`): a thumb on the picture walks, and the buttons and
// readouts over it do the rest.

// How far a finger must travel to be a drag, and how far dragged it runs. Wherever the thumb lands, the thumb pad appears under it.
export const dragPixels = 14;
export const runPixels = 70;
// How far from where the thumb landed the pad's ring stays before it trails after the thumb.
export const trailPixels = 110;

// The thumb is listened for on the whole stage and followed on the window, and not on one of the canvases that lie on each other there:
// which of them is on top is not the same in every browser. On an iPhone the three-dimensional picture is above the screen that comes after
// it, so a screen that listened for itself never felt a finger, and the dragon could not be walked.
export function attachTouch(main: HTMLElement, hands: Hands): () => void {
  const stage = element("stage", "div");
  // The picture itself, whichever canvas of it was touched, and not a button or a panel over it.
  const onPicture = ({ target }: Event): boolean =>
    target === stage ||
    (target instanceof HTMLCanvasElement && target.parentElement === stage);
  let finger: number | null = null;
  let fromX = 0;
  let fromY = 0;
  let dragging = false;
  const pad = createPad(main.querySelector<HTMLElement>("#thumb-pad"));
  // A finger gone without a word only lets go: it neither reaches nor starts a run.
  const letGo = (): void => {
    finger = null;
    pad.hide();
    if (dragging) hands.steer(null, false);
    dragging = false;
  };
  const down = (event: PointerEvent): void => {
    if (event.pointerType === "mouse" || !onPicture(event)) return;
    // The first finger down (`isPrimary`) says there is no other: one still thought to be down was lifted where the page did not see it.
    if (finger !== null) {
      if (!event.isPrimary) return;
      letGo();
    }
    finger = event.pointerId;
    fromX = event.clientX;
    fromY = event.clientY;
    dragging = false;
    if (hands.running()) pad.show(fromX, fromY);
  };
  const move = (event: PointerEvent): void => {
    if (event.pointerId !== finger || !hands.running()) return;
    let x = event.clientX - fromX;
    let y = fromY - event.clientY;
    // Dragged past the ring, the ring follows the thumb.
    const far = Math.hypot(x, y);
    if (far > trailPixels) {
      const k = (far - trailPixels) / far;
      fromX += x * k;
      fromY -= y * k;
      x -= x * k;
      y -= y * k;
      pad.show(fromX, fromY);
    }
    if (!dragging && Math.hypot(x, y) < dragPixels) return;
    dragging = true;
    const fast = Math.hypot(x, y) >= runPixels;
    pad.move(x, -y, fast);
    hands.steer({ x, y }, fast);
  };
  const up = (event: PointerEvent): void => {
    if (event.pointerId !== finger) return;
    finger = null;
    pad.hide();
    if (!hands.running()) {
      // A tap, and not a swipe: with how far across the screen it was (0 to 1).
      const { left, width } = stage.getBoundingClientRect();
      const moved = Math.hypot(event.clientX - fromX, event.clientY - fromY);
      if (moved < dragPixels)
        hands.start(width > 0 ? (event.clientX - left) / width : 0.5);
      return;
    }
    if (dragging) hands.steer(null, false);
    else hands.act();
    dragging = false;
  };
  const cancel = (event: PointerEvent): void => {
    if (event.pointerId === finger) letGo();
  };
  // A finger on the screen never scrolls or zooms the page round it (on a phone that would take the finger away mid-drag).
  const hold = (event: TouchEvent): void => {
    if (event.cancelable && onPicture(event)) event.preventDefault();
  };
  stage.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", cancel);
  stage.addEventListener("touchstart", hold, { passive: false });
  stage.addEventListener("touchmove", hold, { passive: false });
  const buttons = attachTouchButtons(main, [
    {
      label: "Fire",
      press: () => hands.fire(true),
      release: () => hands.fire(false),
    },
    {
      label: "Hop",
      press: () => {
        hands.hop();
        hands.fly(true);
      },
      release: () => hands.fly(false),
    },
    { label: "Roll", press: hands.roll, release: () => undefined },
    {
      label: "Blast",
      press: () => hands.blast(true),
      release: () => hands.blast(false),
    },
  ]);
  // A tap on the flask drinks, on the nova's charge unleashes it, on the eye opens dragon vision, and on the flute plays it.
  const taps = (
    [
      [".potion", hands.drink],
      ["#plasma-meter", hands.nova],
      ["#vision-eye", hands.vision],
      ["#flute", hands.call],
    ] as const
  ).map(([where, then]) => {
    const target = main.querySelector(where);
    const tap = (event: Event): void => {
      event.preventDefault();
      then();
    };
    target?.addEventListener("pointerdown", tap);
    return () => target?.removeEventListener("pointerdown", tap);
  });
  return () => {
    buttons();
    for (const untap of taps) untap();
    stage.removeEventListener("pointerdown", down);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    stage.removeEventListener("touchstart", hold);
    stage.removeEventListener("touchmove", hold);
  };
}
