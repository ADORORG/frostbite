import { takeInHand } from "../in-hand.ts";
import type { Hands } from "./controls.ts";
import {
  type Act,
  acts,
  kindOf,
  namesOf,
  type PadLike,
  placeOf,
} from "./pads.ts";

// The player's hands on a controller or a joystick. It has no events of its own, so it is read once a frame. In a run the stick (or the
// cross, or a joystick's hat) steers, and each button is the key that does the same (`keys`), pressed and let go of, so that whatever
// listens for keys hears it too: the carousel, a card held up, the leaderboard, the credits. There the stick is the arrows.
type KeyOf = readonly [code: string, key: string];
const arrows = {
  down: ["ArrowDown", "ArrowDown"],
  left: ["ArrowLeft", "ArrowLeft"],
  right: ["ArrowRight", "ArrowRight"],
  up: ["ArrowUp", "ArrowUp"],
} as const satisfies Record<string, KeyOf>;
const keys = {
  act: ["KeyE", "e"],
  blast: ["KeyB", "b"],
  call: ["KeyZ", "z"],
  drink: ["KeyQ", "q"],
  fire: ["KeyF", "f"],
  hop: ["Space", " "],
  nova: ["KeyX", "x"],
  pack: ["KeyI", "i"],
  roll: ["KeyC", "c"],
  start: ["KeyP", "p"],
  vision: ["KeyV", "v"],
} as const satisfies Record<Exclude<Act, "run">, KeyOf>;
const enter: KeyOf = ["Enter", "Enter"];
const escape: KeyOf = ["Escape", "Escape"];

// How far the stick is pushed before it counts, and right over; how far it must turn to be a new way; and how long an arrow is held before
// it is pressed again, and again.
const dead = 0.28;
const over = 0.95;
const turned = Math.PI / 12;
const againAfter = 450;
const againEvery = 170;

interface Push {
  readonly x: number;
  readonly y: number;
}

export interface Joined {
  // Whether the dragon answers to the stick now; and whether a run is going on at all, or the credits after one.
  readonly playing: () => boolean;
  readonly hands: Pick<Hands, "running" | "steer">;
  // Whether the credits after a run are what is going on.
  readonly after: () => boolean;
}

let sending = false;
const send = ([code, key]: KeyOf, down: boolean, repeat = false): void => {
  sending = true;
  document.body.dispatchEvent(
    new KeyboardEvent(down ? "keydown" : "keyup", {
      bubbles: true,
      cancelable: true,
      code,
      key,
      repeat,
    }),
  );
  sending = false;
};

// Returns the function to call each frame, with the pads the browser lists and the time (milliseconds).
export function createController(
  to: Joined,
): (pads: readonly (PadLike | null)[], time: number) => void {
  const held = new Map<Act, KeyOf>();
  // What a joystick's hat said when it was first seen: until it says something else, it is at rest.
  const rests = new Map<string, number>();
  let using = "";
  let sent: Push | null = null;
  let fast = false;
  let arrow: KeyOf | null = null;
  let pressAt = 0;

  // A joystick's hat is an axis of its own, with eight ways round from straight up.
  const hatOf = (pad: PadLike): Push => {
    const said = pad.axes[9];
    if (said === undefined || kindOf(pad) === "standard") return { x: 0, y: 0 };
    const rest = rests.get(pad.id) ?? said;
    rests.set(pad.id, rest);
    if (said === rest || Math.abs(said) > 1.02) return { x: 0, y: 0 };
    const angle = (Math.round((said + 1) * 3.5) * Math.PI) / 4;
    return { x: Math.sin(angle), y: Math.cos(angle) };
  };
  const down = (pad: PadLike, place: number | null): boolean => {
    const button = place === null ? undefined : pad.buttons[place];
    return button?.pressed === true || (button?.value ?? 0) > 0.35;
  };
  const pushOf = (pad: PadLike): Push | null => {
    const cross = (place: number): number =>
      kindOf(pad) === "standard" && down(pad, place) ? 1 : 0;
    const hat = hatOf(pad);
    const x = (pad.axes[0] ?? 0) + cross(15) - cross(14) + hat.x;
    const y = cross(12) - cross(13) - (pad.axes[1] ?? 0) + hat.y;
    return Math.hypot(x, y) < dead ? null : { x, y };
  };
  const about = (pad: PadLike): boolean =>
    pushOf(pad) !== null || acts.some((act) => down(pad, placeOf(pad, act)));

  // The key a button is now: in a run its own; out of one, the bottom button and Start go on and the right one goes back.
  const keyFor = (act: Exclude<Act, "run">): KeyOf => {
    const going = to.hands.running();
    if (act === "hop") return going ? keys.hop : enter;
    if (act === "start") return going && !to.after() ? keys.start : enter;
    if (act === "roll") return to.playing() ? keys.roll : escape;
    return keys[act];
  };
  const steer = (push: Push | null, hurry: boolean): void => {
    const same =
      push === null || sent === null
        ? push === sent
        : Math.abs(
            Math.atan2(
              push.x * sent.y - push.y * sent.x,
              push.x * sent.x + push.y * sent.y,
            ),
          ) < turned;
    if (same && (hurry === fast || push === null)) return;
    sent = push;
    fast = hurry;
    to.hands.steer(push, hurry);
  };
  const point = (push: Push | null, time: number): void => {
    const way =
      push === null || Math.max(Math.abs(push.x), Math.abs(push.y)) < 0.5
        ? null
        : Math.abs(push.x) > Math.abs(push.y)
          ? push.x > 0
            ? arrows.right
            : arrows.left
          : push.y > 0
            ? arrows.up
            : arrows.down;
    if (way !== arrow) {
      if (arrow !== null) send(arrow, false);
      if (way !== null) send(way, true);
      arrow = way;
      pressAt = time + againAfter;
    } else if (way !== null && time >= pressAt) {
      send(way, true, true);
      pressAt = time + againEvery;
    }
  };
  const letGo = (): void => {
    for (const key of held.values()) send(key, false);
    held.clear();
    steer(null, false);
    point(null, 0);
  };

  return (pads, time) => {
    const here = pads.filter((pad) => pad !== null && pad.connected);
    // The one in the player's hands is the one last touched.
    const pad =
      here.find((one) => one !== null && about(one) && one.id !== using) ??
      here.find((one) => one?.id === using) ??
      null;
    if (pad === null) {
      if (using !== "") {
        letGo();
        using = "";
        takeInHand(null);
      }
      return;
    }
    const active = about(pad);
    if (pad.id !== using) {
      if (!active) return;
      if (using !== "") letGo();
      using = pad.id;
    }
    if (active) takeInHand(namesOf(pad));
    const push = pushOf(pad);
    if (to.playing()) {
      point(null, time);
      const far = push === null ? 0 : Math.hypot(push.x, push.y);
      const run = placeOf(pad, "run");
      steer(push, run === null ? far >= over : down(pad, run));
    } else {
      steer(null, false);
      point(push, time);
    }
    for (const act of acts) {
      if (act === "run") continue;
      const now = down(pad, placeOf(pad, act));
      const before = held.get(act);
      if (now && before === undefined) {
        const key = keyFor(act);
        held.set(act, key);
        send(key, true);
      } else if (!now && before !== undefined) {
        held.delete(act);
        send(before, false);
      }
    }
  };
}

// The pads the browser lists: none where it has no such thing, or where the page round the game keeps them to itself.
export function padsNow(): readonly (PadLike | null)[] {
  try {
    return navigator.getGamepads();
  } catch {
    return [];
  }
}

// Joins a controller to the page. Returns what to call each frame.
export function attachController(
  main: HTMLElement,
  to: Joined,
): (time: number) => void {
  const read = createController(to);
  // A key or a finger, and the controller is put down.
  const other = (): void => {
    if (!sending) takeInHand(null);
  };
  window.addEventListener("keydown", other, true);
  window.addEventListener("pointerdown", other, true);
  // Out of a run Escape goes back to the dragons, wherever nothing over the page has taken it.
  window.addEventListener("keydown", (event) => {
    if (event.code !== "Escape" || to.hands.running()) return;
    main.querySelector<HTMLButtonElement>("#dragons:not(:disabled)")?.click();
  });
  return (time) => read(padsNow(), time);
}
