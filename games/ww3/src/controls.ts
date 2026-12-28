import { createLooking, type Looking } from "./looking.ts";
import { noStick } from "./rules/constants.ts";

// The player's hands: a keyboard, a gamepad, or a thumb on the screen, all turned into the same few things. A stick direction (one of
// the rules' eight, or none; up on the screen is away from the hard camera), the three buttons (strike, grapple, special), and the
// menu's keys (left, right, up, down, enter, back, pause).

export interface Hands {
  // Where the stick points now (the rules' direction, or `noStick`).
  stick(): number;
  // Reads the gamepads; call once a frame.
  poll(): void;
  // A touch pad in `container` (made visible while a match or drill is live).
  pad(container: HTMLElement): void;
  // Drags over the picture turn the camera from here on.
  lookOn(surface: HTMLElement): void;
  // How far the camera has been turned since last asked: round to the right, and up (radians).
  turned(): readonly [number, number];
}

export interface HandsOptions {
  readonly press: (button: number) => void;
  readonly menu: (key: string) => void;
}

// From screen x (right +) and y (up +) to the rules' direction.
export function directionOf(x: number, y: number): number {
  if (Math.hypot(x, y) < 0.35) return noStick;
  const angle = Math.atan2(y, x);
  return ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
}

// Keys by their place on the keyboard (`code`), as the platform forwards them.
const buttonKeys: Readonly<Record<string, number>> = {
  KeyC: 2,
  KeyJ: 0,
  KeyK: 1,
  KeyL: 2,
  KeyX: 1,
  KeyZ: 0,
  Space: 0,
};
const menuKeys: Readonly<Record<string, string>> = {
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  Enter: "enter",
  Escape: "back",
  KeyG: "go",
  KeyP: "pause",
  NumpadEnter: "enter",
  // Tab moves along the Fate Gate's symbols.
  Tab: "tab",
  // A card's answers by number, as in Degen Dungeon.
  ...Object.fromEntries(
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map((at) => [`Digit${String(at)}`, String(at)]),
  ),
};
const ways: Readonly<Record<string, string>> = {
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  KeyA: "left",
  KeyD: "right",
  KeyS: "down",
  KeyW: "up",
};

export function createHands(target: Window, options: HandsOptions): Hands {
  const held = new Set<string>();
  let padX = 0;
  let padY = 0;
  let pad = noStick;
  let gamepadStick = noStick;
  const pressedPad = new Set<number>();
  let looking: Looking | null = null;
  const keyStick = (): number => {
    const x = (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0);
    const y = (held.has("up") ? 1 : 0) - (held.has("down") ? 1 : 0);
    return directionOf(x, y);
  };
  target.addEventListener("keydown", (event) => {
    const way = ways[event.code];
    if (way !== undefined) held.add(way);
    const button = buttonKeys[event.code];
    if (button !== undefined && !event.repeat) options.press(button);
    const menu = menuKeys[event.code];
    if (menu !== undefined && !event.repeat) options.menu(menu);
    if (way !== undefined || button !== undefined) event.preventDefault();
  });
  target.addEventListener("keyup", (event) => {
    const way = ways[event.code];
    if (way !== undefined) held.delete(way);
  });
  target.addEventListener("blur", () => held.clear());
  return {
    lookOn(surface) {
      looking = createLooking(surface);
    },
    turned: () => looking?.take() ?? [0, 0],
    pad(container) {
      const stickArea = document.createElement("div");
      stickArea.className = "pad-stick";
      const knob = document.createElement("div");
      knob.className = "knob";
      stickArea.append(knob);
      const move = (event: PointerEvent): void => {
        const box = stickArea.getBoundingClientRect();
        padX = ((event.clientX - box.left) / box.width) * 2 - 1;
        padY = -(((event.clientY - box.top) / box.height) * 2 - 1);
        pad = directionOf(padX, padY);
        knob.style.transform = `translate(${String(Math.max(-1, Math.min(1, padX)) * 30)}px, ${String(-Math.max(-1, Math.min(1, padY)) * 30)}px)`;
      };
      stickArea.addEventListener("pointerdown", (event) => {
        stickArea.setPointerCapture(event.pointerId);
        move(event);
      });
      stickArea.addEventListener("pointermove", (event) => {
        if (stickArea.hasPointerCapture(event.pointerId)) move(event);
      });
      const release = (): void => {
        pad = noStick;
        knob.style.transform = "";
      };
      stickArea.addEventListener("pointerup", release);
      stickArea.addEventListener("pointercancel", release);
      const buttons = document.createElement("div");
      buttons.className = "pad-buttons";
      // Each button says what it does in a fight (and, for the first, out walking), with its key beside it.
      (
        [
          ["Strike", "J"],
          ["Grapple", "K"],
          ["Special", "L"],
        ] as const
      ).forEach(([label, key], index) => {
        const made = document.createElement("button");
        made.type = "button";
        made.className = `pad-button b${String(index)}`;
        const fight = document.createElement("span");
        fight.className = "fight";
        fight.textContent = label;
        const hint = document.createElement("kbd");
        hint.textContent = key;
        made.append(fight);
        // While walking the town: use what is in front, or ride the hoverboard.
        const walking = ["Use", "Board", "Dance"][index];
        if (walking !== undefined) {
          const walk = document.createElement("span");
          walk.className = "walk";
          walk.textContent = walking;
          made.append(walk);
        }
        made.append(hint);
        made.addEventListener("pointerdown", (event) => {
          event.preventDefault();
          options.press(index);
        });
        buttons.append(made);
      });
      container.append(stickArea, buttons);
    },
    poll() {
      const pads =
        typeof navigator.getGamepads === "function"
          ? navigator.getGamepads()
          : [];
      looking?.poll(pads);
      for (const gamepad of pads) {
        if (gamepad === null) continue;
        const x =
          (gamepad.axes[0] ?? 0) +
          (gamepad.buttons[15]?.pressed === true ? 1 : 0) -
          (gamepad.buttons[14]?.pressed === true ? 1 : 0);
        const y =
          -(gamepad.axes[1] ?? 0) +
          (gamepad.buttons[12]?.pressed === true ? 1 : 0) -
          (gamepad.buttons[13]?.pressed === true ? 1 : 0);
        gamepadStick = directionOf(x, y);
        [0, 1, 2, 3, 9].forEach((index) => {
          const pressed = gamepad.buttons[index]?.pressed === true;
          if (pressed && !pressedPad.has(index)) {
            if (index === 9) options.menu("pause");
            else options.press(index === 3 ? 2 : index);
          }
          if (pressed) pressedPad.add(index);
          else pressedPad.delete(index);
        });
      }
    },
    stick: () =>
      pad !== noStick
        ? pad
        : gamepadStick !== noStick
          ? gamepadStick
          : keyStick(),
  };
}
