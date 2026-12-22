import {
  createRunRecorder,
  type RunRecord,
} from "@frostbite/game-sdk/run-record";

import {
  gameId,
  maxTicks,
  verifierId,
  verifierVersion,
} from "./rules/constants.ts";
import { dragonRules } from "./rules/index.ts";
import { type MoveKind, movesType, writeMove } from "./rules/moves.ts";
import { type QuestId, settingsOf, startOf } from "./rules/quests.ts";
import { advanceTo } from "./rules/tick.ts";
import type { PlayState } from "./rules/types.ts";

export type Outcome =
  { readonly ok: true } | { readonly ok: false; readonly reason: string };

export type InputType = MoveKind;

// One run as the player plays it. The page calls `tick` on its timer and `input` when the player does something; the rules decide what is
// legal, and the inputs they accept (each with the tick it was made on) are written into a run record, packed as lines of moves. Only
// inputs are recorded, never the ticks between them. A record has room for some fifteen thousand moves; a run that fills one is closed
// there, so it can still be sent. There is no page and no clock in this module.
export interface RunSession {
  clock(): number;
  earned(): readonly string[];
  input(type: InputType, fields?: Readonly<Record<string, number>>): Outcome;
  // Closes the run if it is still going and returns its record.
  record(): RunRecord;
  state(): PlayState;
  tick(): void;
}

export interface RunSessionOptions {
  // Called once for each milestone the run earns, as soon as it is earned.
  readonly onEarned?: (milestone: string) => void;
  // Which quest the run starts in (the Forgotten Depths, unless said).
  readonly quest?: QuestId;
  readonly seed: number;
}

// How long one line of moves may be, and all of them together: well inside the platform's 64 KB for a record.
const lineLong = 1_500;
export const recordLong = 56_000;

const finished: Outcome = { ok: false, reason: "the run has ended" };

export function createRunSession(options: RunSessionOptions): RunSession {
  const quest = options.quest ?? "depths";
  let state = startOf(quest, options.seed);
  let clock = 0;
  const announced = new Set<string>();
  // The moves so far, written down; the tick of the last of them; and how much room they take.
  const lines: string[] = [""];
  let since = 0;
  let long = 0;
  const write = (
    type: string,
    data: Readonly<Record<string, number>>,
  ): void => {
    const text = writeMove({ data, type }, since) ?? "";
    const last = lines.length - 1;
    if ((lines[last] ?? "").length + text.length > lineLong) lines.push(text);
    else lines[last] = `${lines[last] ?? ""}${text}`;
    since = data.tick ?? since;
    long += text.length;
  };

  function announce(): void {
    for (const milestone of dragonRules.earned(state)) {
      if (announced.has(milestone)) continue;
      announced.add(milestone);
      options.onEarned?.(milestone);
    }
  }

  function input(
    type: InputType,
    fields: Readonly<Record<string, number>> = {},
  ): Outcome {
    if (state.ended) return finished;
    const data = { ...fields, tick: clock };
    const stepped = dragonRules.step(state, { data, type });
    if (!stepped.ok) return stepped;
    write(type, data);
    state = stepped.state;
    announce();
    return { ok: true };
  }

  return {
    clock: () => clock,
    earned: () => dragonRules.earned(state),
    input,
    record() {
      if (!state.ended) input("end");
      const recorder = createRunRecorder({
        config: settingsOf(quest),
        gameId,
        seed: options.seed,
        verifier: verifierId,
        verifierVersion,
      });
      for (const line of lines)
        if (line !== "") recorder.input(movesType, line);
      return recorder.finish(dragonRules.earned(state));
    },
    state: () => state,
    tick() {
      if (state.ended) return;
      const before = state;
      clock += 1;
      state = advanceTo(state, clock);
      // A run that ends by itself (the eggs hatch, the dragon faints, time runs out) is closed with an end on that tick, so a replay of
      // the record plays all the way to its ending.
      if (state.ended || clock >= maxTicks || long >= recordLong) {
        const data = { tick: clock };
        const stepped = dragonRules.step(before, { data, type: "end" });
        if (stepped.ok) {
          write("end", data);
          state = stepped.state;
        }
      }
      announce();
    },
  };
}
