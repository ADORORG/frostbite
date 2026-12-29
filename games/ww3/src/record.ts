import type { JsonValue } from "@frostbite/game-sdk/protocol";
import {
  createRunRecorder,
  type RunRecord,
  type RunStart,
} from "@frostbite/game-sdk/run-record";

import { maxBatch, pack, type Play } from "./rules/inputs.ts";

// A run's record as the page writes it: choices and setups go in as they are made; stick moves and button presses are packed into
// batches, each closed when a choice comes, when it is full, or when the run ends.
export interface PlayRecorder {
  choice(tick: number, choice: number): void;
  setup(
    tick: number,
    kind: number,
    rules: number,
    fighters: readonly number[],
  ): void;
  play(tick: number, play: Play): void;
  end(tick: number): void;
  finish(claims: readonly string[]): RunRecord;
  // How many inputs the record holds so far, with the open batch counted as one.
  size(): number;
}

export function createPlayRecorder(start: RunStart): PlayRecorder {
  const recorder = createRunRecorder(start);
  let batch: (readonly [number, Play])[] = [];
  let length = 0;
  let last = 0;
  let inputs = 0;
  const put = (type: string, data: JsonValue): void => {
    recorder.input(type, data);
    inputs += 1;
  };
  const flush = (): void => {
    const first = batch[0];
    if (first === undefined) return;
    put("p", { p: pack(first[0], batch), t: first[0] });
    batch = [];
    length = 0;
  };
  return {
    choice(tick, choice) {
      flush();
      put("c", { c: choice, t: tick });
    },
    end(tick) {
      flush();
      put("end", { t: tick });
    },
    finish(claims) {
      flush();
      return recorder.finish(claims);
    },
    play(tick, play) {
      const added =
        (batch.length === 0 ? 0 : tick - last).toString(36).length + 1;
      if (length + added > maxBatch) flush();
      batch.push([tick, play]);
      length += batch.length === 1 ? 2 : added;
      last = tick;
    },
    setup(tick, kind, rules, fighters) {
      flush();
      put("x", { f: [...fighters], k: kind, s: rules, t: tick });
    },
    size: () => inputs + (batch.length > 0 ? 1 : 0),
  };
}
