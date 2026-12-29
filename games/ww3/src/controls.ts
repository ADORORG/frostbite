import { createLooking, type Looking } from "./looking.ts";
import { noStick } from "./rules/constants.ts";
import type { Presses } from "./ui/presses.ts";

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
  // Writes on the pad what the stick and buttons do now (`ui/presses.ts`).
  says(now: Presses): void;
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

// The three buttons' names: on the keyboard, and as they are printed on the two common kinds of controller.
const buttonNames = ["J", "K", "L"] as const;
const printed = (id: string): readonly string[] =>
  /sony|dualsense|dualshock|054c/iu.test(id)
    ? ["✕", "○", "△"]
    : ["A", "B", "Y"];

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
  const round: {
    readonly hint: HTMLElement;
    readonly made: HTMLElement;
    readonly word: HTMLElement;
  }[] = [];
  const stickWord = document.createElement("span");
  stickWord.className = "word";
  let stickNow: (now: Presses["stick"]) => void = () => undefined;
  let written = "";
  let names: readonly string[] = buttonNames;
  const keyStick = (): number => {
    const x = (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0);
    const y = (held.has("up") ? 1 : 0) - (held.has("down") ? 1 : 0);
    return directionOf(x, y);
  };
  target.addEventListener("keydown", (event) => {
    const way = ways[event.code];
    if (way !== undefined) held.add(way);
    names = buttonNames;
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
    says(now) {
      const next = JSON.stringify([now, names]);
      if (next === written) return;
      written = next;
      now.buttons.forEach((one, index) => {
        const button = round[index];
        if (button === undefined) return;
        button.word.textContent = one?.word ?? "";
        button.hint.textContent = names[index] ?? "";
        button.made.classList.toggle("now", one?.now === true);
        button.made.classList.toggle("idle", one === null);
      });
      stickWord.textContent = now.stick?.word ?? "";
      stickNow(now.stick);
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
      const way = document.createElement("span");
      way.className = "way";
      stickArea.append(way, stickWord);
      const buttons = document.createElement("div");
      buttons.className = "pad-buttons";
      // Each button has its key (or its name on the controller in hand), and says what it does right now.
      buttonNames.forEach((key, index) => {
        const made = document.createElement("button");
        made.type = "button";
        made.className = `pad-button b${String(index)}`;
        const hint = document.createElement("kbd");
        hint.textContent = key;
        const word = document.createElement("span");
        word.className = "word";
        made.append(hint, word);
        made.addEventListener("pointerdown", (event) => {
          event.preventDefault();
          options.press(index);
        });
        round.push({ hint, made, word });
        buttons.append(made);
      });
      stickNow = (now) => {
        stickArea.classList.toggle("idle", now === null);
        stickArea.classList.toggle("now", now?.now === true);
        stickArea.classList.toggle("held", now?.way !== undefined);
        way.style.transform = `rotate(${String((now?.way ?? 0) * -45)}deg)`;
      };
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
            names = printed(gamepad.id);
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
