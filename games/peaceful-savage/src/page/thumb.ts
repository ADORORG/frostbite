import { attachTouchButtons } from "@frostbite/game-sdk/touch-buttons";

import { type Hands, leaper } from "./controls.ts";
import { element } from "./elements.ts";
import { createPad } from "./pad.ts";

// The player's hands on a touch screen (what each move does is told in `controls.ts`): a thumb on the picture walks, with a ring drawn under
// it, and the buttons in the corner do the rest.

// How far a finger must travel to be a drag or a swipe, and how long a still finger takes to be a hold, not a tap.
export const dragPixels = 14;
// A finger dragged this far from where it went down runs.
export const runPixels = 70;
export const swipePixels = 40;
export const holdMs = 400;

// The finger is listened for on the whole stage and followed on the window, and not on one of the canvases that lie on each other there:
// which of them is on top is not the same in every browser. On an iPhone the three-dimensional picture is above the screen that comes after
// it, so a screen that listened for itself never felt a finger, and nobody could be walked.
export function attachTouch(
  main: HTMLElement,
  hands: Hands,
  now: () => number = () => performance.now(),
  // Whether a finger that has just gone down is for looking round with: then it never walks, and only a tap of it acts.
  elsewhere: (event: PointerEvent) => boolean = () => false,
): () => void {
  const stage = element("stage", "div");
  const pad = createPad(document.querySelector<HTMLElement>("#thumb-pad"));
  // The picture itself, whichever canvas of it was touched, and not a button or a panel over it.
  const onPicture = ({ target }: Event): boolean =>
    target === stage ||
    (target instanceof HTMLCanvasElement && target.parentElement === stage);
  let finger: number | null = null;
  let fromX = 0;
  let fromY = 0;
  let since = 0;
  let dragging = false;
  let holding = false;
  let looker: { id: number; since: number; x: number; y: number } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const settle = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  // A finger gone without a word only lets go: it neither acts nor starts a run.
  const letGo = (): void => {
    settle();
    finger = null;
    pad.hide();
    if (holding) hands.act(false);
    if (dragging) hands.steer(null, false);
    holding = dragging = false;
  };
  const down = (event: PointerEvent): void => {
    if (event.pointerType === "mouse" || !onPicture(event)) return;
    if (hands.running() && !hands.inMoment() && elsewhere(event)) {
      const { clientX: x, clientY: y, pointerId: id } = event;
      looker = { id, since: now(), x, y };
      return;
    }
    // The first finger down (`isPrimary`) says there is no other: one still thought to be down was lifted where the page did not see it.
    if (finger !== null) {
      if (!event.isPrimary) return;
      letGo();
    }
    finger = event.pointerId;
    fromX = event.clientX;
    fromY = event.clientY;
    since = now();
    dragging = false;
    holding = false;
    if (!hands.running()) return;
    // In a moment the lead stands still, so a finger down is the act key down, on time for a beat.
    if (hands.inMoment()) {
      holding = true;
      hands.act(true);
      return;
    }
    pad.show(fromX, fromY);
    timer = setTimeout(() => {
      holding = true;
      hands.act(true);
    }, holdMs);
  };
  const move = (event: PointerEvent): void => {
    if (event.pointerId !== finger || !hands.running()) return;
    const x = event.clientX - fromX;
    const y = fromY - event.clientY;
    // (In a moment a finger down is the act key, and has to be dragged clear away to walk out of it.)
    const least = hands.inMoment() ? swipePixels : dragPixels;
    if (!dragging && Math.hypot(x, y) < least) return;
    // A thumb that rested a while before it was pushed walks all the same.
    if (holding) hands.act(false);
    holding = false;
    dragging = true;
    settle();
    const fast = Math.hypot(x, y) >= runPixels;
    pad.move(x, -y, fast);
    hands.steer({ x, y }, fast);
  };
  const up = (event: PointerEvent): void => {
    if (looker !== null && event.pointerId === looker.id) {
      const { since: from, x, y } = looker;
      looker = null;
      const still =
        Math.hypot(event.clientX - x, event.clientY - y) < dragPixels;
      if (!still || now() - from >= holdMs || !hands.running()) return;
      hands.act(true);
      hands.act(false);
      return;
    }
    if (event.pointerId !== finger) return;
    finger = null;
    settle();
    pad.hide();
    const x = event.clientX - fromX;
    const y = event.clientY - fromY;
    if (!hands.running()) {
      if (Math.abs(x) >= swipePixels && Math.abs(x) > Math.abs(y))
        hands.turn(x < 0 ? 1 : -1);
      else if (Math.hypot(x, y) < dragPixels) hands.start();
      return;
    }
    if (holding) hands.act(false);
    else if (dragging) hands.steer(null, false);
    else if (now() - since < holdMs) {
      hands.act(true);
      hands.act(false);
    }
  };
  const cancel = (event: PointerEvent): void => {
    if (looker !== null && event.pointerId === looker.id) looker = null;
    else if (event.pointerId === finger) letGo();
  };
  // A finger on the picture never scrolls or zooms the page round it (on a phone that would take the finger away mid-drag).
  const keep = (event: TouchEvent): void => {
    if (event.cancelable && onPicture(event)) event.preventDefault();
  };
  stage.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", cancel);
  stage.addEventListener("touchstart", keep, { passive: false });
  stage.addEventListener("touchmove", keep, { passive: false });
  const leap = leaper(hands);
  const buttons = attachTouchButtons(main, [
    {
      label: "Jump",
      press: () => {
        leap(true);
      },
      release: () => {
        leap(false);
      },
    },
    {
      label: "Vision",
      press: () => {
        hands.vision();
      },
      release: () => undefined,
    },
    {
      label: "Practise",
      press: () => {
        hands.practise(-1);
      },
      release: () => undefined,
    },
    {
      label: "Pack",
      press: () => {
        hands.pack();
      },
      release: () => undefined,
    },
  ]);
  return () => {
    settle();
    buttons();
    stage.removeEventListener("pointerdown", down);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    stage.removeEventListener("touchstart", keep);
    stage.removeEventListener("touchmove", keep);
  };
}
