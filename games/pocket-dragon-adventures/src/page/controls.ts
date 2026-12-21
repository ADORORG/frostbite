import { attachKeys } from "@frostbite/game-sdk/controls";
import { attachTouchButtons } from "@frostbite/game-sdk/touch-buttons";

import { type Held, pushOf } from "./steer.ts";

// The player's hands. On a keyboard: the arrows or WASD walk (the way the camera looks is up), Shift held runs on all fours, F or J held
// breathes fire, Space hops (held, flaps to fly), C or K rolls, X or L unleashes a plasma nova, B held charges the blast (let go to throw it), V is dragon
// vision, E reaches for what is near (an egg, a rune stone, the nest,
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
  readonly start: () => void;
  readonly nova: () => void;
  // Holds (true) and lets go of (false) the charged blast; and dragon vision.
  readonly blast: (on: boolean) => void;
  readonly vision: () => void;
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
  NumpadEnter: "start",
  ShiftLeft: "run",
  ShiftRight: "run",
  Space: "hop",
};

const ways = ["up", "down", "left", "right"] as const;

export function attachKeyboard(hands: Hands): () => void {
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
  // On the game's window: where a key pressed in the frame lands, and where the platform plays a key it forwards.
  return attachKeys(window, keys, (action, phase) => {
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
    else hands.drink();
  });
}

// How far a finger must travel to be a drag, and how far dragged it runs.
export const dragPixels = 14;
export const runPixels = 70;

export function attachTouch(
  screen: HTMLElement,
  main: HTMLElement,
  hands: Hands,
): () => void {
  let finger: number | null = null;
  let fromX = 0;
  let fromY = 0;
  let dragging = false;
  const down = (event: PointerEvent): void => {
    if (event.pointerType === "mouse" || finger !== null) return;
    finger = event.pointerId;
    fromX = event.clientX;
    fromY = event.clientY;
    dragging = false;
  };
  const move = (event: PointerEvent): void => {
    if (event.pointerId !== finger || !hands.running()) return;
    const x = event.clientX - fromX;
    const y = fromY - event.clientY;
    if (!dragging && Math.hypot(x, y) < dragPixels) return;
    dragging = true;
    hands.steer({ x, y }, Math.hypot(x, y) >= runPixels);
  };
  const up = (event: PointerEvent): void => {
    if (event.pointerId !== finger) return;
    finger = null;
    if (!hands.running()) {
      if (!dragging) hands.start();
      return;
    }
    if (dragging) hands.steer(null, false);
    else hands.act();
    dragging = false;
  };
  screen.addEventListener("pointerdown", down);
  screen.addEventListener("pointermove", move);
  screen.addEventListener("pointerup", up);
  screen.addEventListener("pointercancel", up);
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
  // A tap on the flask drinks, on the nova's charge unleashes it, and on the eye opens dragon vision.
  const taps = (
    [
      [".potion", hands.drink],
      ["#plasma-meter", hands.nova],
      ["#vision-eye", hands.vision],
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
    screen.removeEventListener("pointercancel", up);
  };
}
