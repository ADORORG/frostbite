import { attachKeys } from "@frostbite/game-sdk/controls";
import { attachTouchButtons } from "@frostbite/game-sdk/touch-buttons";

import { attachLettingGo } from "./letting-go.ts";
import { createPad } from "./pad.ts";
import { type Held, pushOf } from "./steer.ts";

// The player's hands. On a keyboard: the arrows or WASD walk (the way the camera looks is up), Shift held runs on all fours, F or J held
// breathes fire, Space hops (held, flaps to fly), C or K rolls, X or L unleashes a plasma nova, B held charges the blast (let go to throw it), V is dragon
// vision, Z plays the Dragon Flute once it is whole, E reaches for what is near (an egg, a rune stone, the nest,
// the incubator), Q drinks a potion, Enter starts and P pauses. On a touch screen: a finger dragged on the screen walks (dragged further,
// it runs) and a tap reaches; four buttons in the corner breathe fire (held), hop, roll and charge the blast (held), a tap on the nova's charge unleashes it, a
// tap on the eye opens dragon vision, and a tap on the potion flask
// in the corner drinks one.
export interface Hands {
  readonly act: () => void;
  readonly drink: () => void;
  readonly end: () => void;
  readonly fire: (on: boolean) => void;
  readonly hop: () => void;
  // Holds (true) and lets go of (false) flapping to fly, after a hop.
  readonly fly: (on: boolean) => void;
  readonly pause: () => void;
  readonly roll: () => void;
  readonly running: () => boolean;
  readonly start: (across?: number) => void;
  readonly nova: () => void;
  // Holds (true) and lets go of (false) the charged blast; and dragon vision.
  readonly blast: (on: boolean) => void;
  readonly vision: () => void;
  // Plays the Dragon Flute, once it is whole.
  readonly call: () => void;
  // Where the player pushes (right and up), or null to stand still; and whether they run.
  readonly steer: (
    push: { readonly x: number; readonly y: number } | null,
    fast: boolean,
  ) => void;
}

type Action =
  | "act"
  | "blast"
  | "down"
  | "call"
  | "drink"
  | "fire"
  | "hop"
  | "left"
  | "nova"
  | "pause"
  | "right"
  | "roll"
  | "run"
  | "start"
  | "up"
  | "vision";

export const keys: Readonly<Record<string, Action>> = {
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  Enter: "start",
  KeyA: "left",
  KeyB: "blast",
  KeyC: "roll",
  KeyD: "right",
  KeyE: "act",
  KeyF: "fire",
  KeyJ: "fire",
  KeyK: "roll",
  KeyL: "nova",
  KeyP: "pause",
  KeyQ: "drink",
  KeyS: "down",
  KeyV: "vision",
  KeyW: "up",
  KeyX: "nova",
  KeyZ: "call",
  NumpadEnter: "start",
  ShiftLeft: "run",
  ShiftRight: "run",
  Space: "hop",
};

const ways = ["up", "down", "left", "right"] as const;

export function attachKeyboard(
  hands: Hands,
  real?: (event: KeyboardEvent) => boolean,
): () => void {
  const held: Record<(typeof ways)[number], boolean> = {
    down: false,
    left: false,
    right: false,
    up: false,
  };
  let fast = false;
  const steer = (): void => {
    const push = pushOf(held satisfies Held);
    hands.steer(push.x === 0 && push.y === 0 ? null : push, fast);
  };
  const again = (): void => {
    if (hands.running()) steer();
  };
  const letGo = attachLettingGo(
    {
      dropAll() {
        fast = false;
        for (const way of ways) held[way] = false;
        again();
        hands.fire(false);
        hands.blast(false);
        hands.fly(false);
      },
      dropShift() {
        fast = false;
        again();
      },
      shift: () => fast,
    },
    real,
  );
  // On the game's window: where a key pressed in the frame lands, and where the platform plays a key it forwards.
  const detach = attachKeys(window, keys, (action, phase) => {
    const down = phase === "down";
    if (action === "run") {
      fast = down;
      if (hands.running()) steer();
      return;
    }
    const way = ways.find((each) => each === action);
    if (way !== undefined) {
      held[way] = down;
      if (hands.running()) steer();
      return;
    }
    if (action === "fire" || action === "blast") {
      if (hands.running()) hands[action](down);
      return;
    }
    // Space hops, and held, flaps to fly.
    if (action === "hop") {
      if (!hands.running()) return;
      if (down) hands.hop();
      hands.fly(down);
      return;
    }
    if (!down) return;
    if (action === "start") hands.start();
    else if (action === "pause") hands.pause();
    else if (!hands.running()) return;
    else if (action === "act") hands.act();
    else if (action === "roll") hands.roll();
    else if (action === "nova") hands.nova();
    else if (action === "vision") hands.vision();
    else if (action === "call") hands.call();
    else hands.drink();
  });
  return () => {
    letGo();
    detach();
  };
}

// How far a finger must travel to be a drag, and how far dragged it runs. Wherever the thumb lands, the thumb pad appears under it.
export const dragPixels = 14;
export const runPixels = 70;
// How far from where the thumb landed the pad's ring stays before it trails after the thumb.
export const trailPixels = 110;

export function attachTouch(
  screen: HTMLElement,
  main: HTMLElement,
  hands: Hands,
): () => void {
  let finger: number | null = null;
  let fromX = 0;
  let fromY = 0;
  let dragging = false;
  const pad = createPad(main.querySelector<HTMLElement>("#thumb-pad"));
  const down = (event: PointerEvent): void => {
    if (event.pointerType === "mouse" || finger !== null) return;
    finger = event.pointerId;
    fromX = event.clientX;
    fromY = event.clientY;
    dragging = false;
    // The finger stays this screen's until it lifts, even over a button or off the edge.
    try {
      screen.setPointerCapture(event.pointerId);
    } catch {
      // A pointer the browser does not know (as in a test) cannot be captured; nothing is lost.
    }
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
      const { left, width } = screen.getBoundingClientRect();
      const moved = Math.hypot(event.clientX - fromX, event.clientY - fromY);
      if (moved < dragPixels)
        hands.start(width > 0 ? (event.clientX - left) / width : 0.5);
      return;
    }
    if (dragging) hands.steer(null, false);
    else hands.act();
    dragging = false;
  };
  // Taken away by the browser, a finger only lets go: it neither reaches nor starts a run.
  const cancel = (event: PointerEvent): void => {
    if (event.pointerId !== finger) return;
    finger = null;
    pad.hide();
    if (dragging) hands.steer(null, false);
    dragging = false;
  };
  // A finger on the screen never scrolls or zooms the page round it (on a phone that would take the finger away mid-drag).
  const hold = (event: TouchEvent): void => {
    if (event.cancelable) event.preventDefault();
  };
  screen.addEventListener("pointerdown", down);
  screen.addEventListener("pointermove", move);
  screen.addEventListener("pointerup", up);
  screen.addEventListener("pointercancel", cancel);
  screen.addEventListener("touchstart", hold, { passive: false });
  screen.addEventListener("touchmove", hold, { passive: false });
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
    screen.removeEventListener("pointerdown", down);
    screen.removeEventListener("pointermove", move);
    screen.removeEventListener("pointerup", up);
    screen.removeEventListener("pointercancel", cancel);
    screen.removeEventListener("touchstart", hold);
    screen.removeEventListener("touchmove", hold);
  };
}
