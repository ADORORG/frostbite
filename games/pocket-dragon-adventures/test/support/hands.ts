import type { Hands } from "../../src/page/controls.ts";

// The player's hands with nothing behind them: each call is written down.
export function hands(running = true): {
  readonly calls: string[];
  readonly made: Hands;
} {
  const calls: string[] = [];
  const note = (name: string) => () => void calls.push(name);
  const made: Hands = {
    act: note("act"),
    blast: (on) => void calls.push(`blast ${String(on)}`),
    call: note("call"),
    drink: note("drink"),
    end: note("end"),
    fire: (on) => void calls.push(`fire ${String(on)}`),
    fly: (on) => void calls.push(`fly ${String(on)}`),
    hop: note("hop"),
    nova: note("nova"),
    pause: note("pause"),
    roll: note("roll"),
    running: () => running,
    start: note("start"),
    vision: note("vision"),
    steer: (push, fast) =>
      void calls.push(
        push === null
          ? "stop"
          : `steer ${String(push.x)},${String(push.y)}${fast ? " fast" : ""}`,
      ),
  };
  return { calls, made };
}
