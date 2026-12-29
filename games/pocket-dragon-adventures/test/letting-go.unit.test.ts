// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";

import { attachKeyboard, type Hands } from "../src/page/controls.ts";

// A key let go of where the game could not hear it (a screenshot, another window) does not stay down for good.
function hands(): { readonly calls: string[]; readonly made: Hands } {
  const calls: string[] = [];
  const note =
    (name: string) =>
    (on?: unknown): void =>
      void calls.push(on === undefined ? name : `${name} ${String(on)}`);
  return {
    calls,
    made: {
      act: note("act"),
      blast: note("blast"),
      call: note("call"),
      drink: note("drink"),
      end: note("end"),
      fire: note("fire"),
      fly: note("fly"),
      hop: note("hop"),
      nova: note("nova"),
      pause: note("pause"),
      roll: note("roll"),
      running: () => true,
      start: note("start"),
      steer: (push, fast) =>
        void calls.push(
          push === null
            ? "stop"
            : `steer ${String(push.x)},${String(push.y)}${fast ? " fast" : ""}`,
        ),
      vision: note("vision"),
    },
  };
}
let detach: (() => void) | null = null;
afterEach(() => {
  detach?.();
  detach = null;
});

describe("keys the game never hears come up", () => {
  const press = (
    type: "keydown" | "keyup",
    code: string,
    more: KeyboardEventInit = {},
  ): boolean =>
    window.dispatchEvent(new KeyboardEvent(type, { code, ...more }));
  const player = () => true;

  it("stops running once any key says Shift is up", () => {
    const { calls, made } = hands();
    detach = attachKeyboard(made, player);
    press("keydown", "ShiftLeft", { shiftKey: true });
    press("keydown", "KeyW", { shiftKey: true });
    expect(calls.at(-1)).toBe("steer 0,1 fast");
    // Shift came up while Cmd was down, for a screenshot, and nobody said so.
    press("keyup", "ShiftLeft", { metaKey: true });
    press("keydown", "KeyD");
    expect(calls.at(-1)).toBe("steer 1,1");
  });

  it("lets go of everything when Cmd comes up, or the window loses the keyboard", () => {
    for (const leave of [
      () => press("keyup", "MetaLeft"),
      () => window.dispatchEvent(new Event("blur")),
    ]) {
      const { calls, made } = hands();
      detach?.();
      detach = attachKeyboard(made, player);
      press("keydown", "KeyW", { shiftKey: true });
      press("keydown", "ShiftLeft", { shiftKey: true });
      press("keydown", "KeyF", { shiftKey: true });
      leave();
      expect(calls.slice(-4)).toEqual([
        "stop",
        "fire false",
        "blast false",
        "fly false",
      ]);
    }
  });

  it("does not ask the keys the platform passes on, which cannot say", () => {
    const { calls, made } = hands();
    detach = attachKeyboard(made);
    press("keydown", "ShiftLeft");
    press("keydown", "KeyW");
    expect(calls.at(-1)).toBe("steer 0,1 fast");
  });
});
