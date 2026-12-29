import type { RunRecord } from "@frostbite/game-sdk/run-record";

import { createSession, type Session } from "../../src/session.ts";
import { fightMove } from "./fight-bot.ts";

// An exhibition played through the page's own session by the test bot: the setup, the match to the bell, and the record it sends.
export interface Exhibited {
  readonly session: Session;
  readonly record: RunRecord;
  readonly earned: readonly string[];
}

export function playExhibition(
  seed: number,
  kind: number,
  stip: number,
  fighters: readonly number[],
  weak = false,
): Exhibited {
  const earned: string[] = [];
  const session = createSession({
    cabinet: "exhibition",
    onEarned: (id) => earned.push(id),
    seed,
  });
  const set = session.setup(kind, stip, fighters);
  if (!set.ok) throw new Error(set.reason);
  let turn = 0;
  for (
    let tick = 0;
    tick < 12_000 && session.match()?.over !== true;
    tick += 1
  ) {
    const match = session.match();
    if (match === null) break;
    turn += 1;
    const move = fightMove(match, turn, weak);
    if (move !== null) {
      if ("stick" in move) session.stick(move.stick);
      else session.press(move.button);
    }
    session.tick();
  }
  return { earned, record: session.finish(), session };
}
