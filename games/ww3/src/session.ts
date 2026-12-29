import type { RunRecord } from "@frostbite/game-sdk/run-record";

import { createPlayRecorder } from "./record.ts";
import {
  gameId,
  maxTicks,
  noStick,
  verifierId,
  verifierVersion,
} from "./rules/constants.ts";
import {
  exhibitionRules,
  exhibitionTo,
  playOnExhibition,
  setUpExhibition,
  type ExhibitionState,
} from "./rules/exhibition.ts";
import type { Play } from "./rules/inputs.ts";
import type { MatchState } from "./rules/match/types.ts";
import {
  chooseOnRoad,
  closeRoad,
  playOnRoad,
  roadRules,
} from "./rules/road/index.ts";
import { roadTo } from "./rules/road/road.ts";
import { phase, type RoadState } from "./rules/road/types.ts";

// One run as the player plays it, on either cabinet. The page calls `tick` while something is live (a drill, a match) and `choose`,
// `setup`, `stick` and `press` as the player acts; the rules decide what is legal, and everything they accept is written into the
// run's record with the tick it happened on. There is no screen and no clock in this module.

export type Outcome =
  { readonly ok: true } | { readonly ok: false; readonly reason: string };
export type Cabinet = "road" | "exhibition";

export interface Session {
  readonly cabinet: Cabinet;
  road(): RoadState | null;
  match(): MatchState | null;
  // Whether time runs on its own now (a drill or a match is live).
  live(): boolean;
  tick(): void;
  choose(choice: number): Outcome;
  setup(kind: number, stip: number, fighters: readonly number[]): Outcome;
  stick(direction: number): void;
  press(button: number): Outcome;
  earned(): readonly string[];
  ended(): boolean;
  score(): number;
  // Closes the run if it is still going, and returns its record.
  finish(): RunRecord;
}

export interface SessionOptions {
  readonly cabinet: Cabinet;
  readonly seed: number;
  readonly onEarned?: (milestone: string) => void;
}

const refused = (reason: string): Outcome => ({ ok: false, reason });

export function createSession(options: SessionOptions): Session {
  const recorder = createPlayRecorder({
    config: { cabinet: options.cabinet },
    gameId,
    seed: options.seed,
    verifier: verifierId,
    verifierVersion,
  });
  const announced = new Set<string>();
  const startRoad = roadRules.init(options.seed, {});
  const startExhibition = exhibitionRules.init(options.seed, {});
  let road: RoadState | null =
    options.cabinet === "road" && startRoad.ok ? startRoad.state : null;
  let exhibition: ExhibitionState | null =
    options.cabinet === "exhibition" && startExhibition.ok
      ? startExhibition.state
      : null;
  const earned = (): readonly string[] =>
    road !== null
      ? roadRules.earned(road)
      : exhibition !== null
        ? exhibitionRules.earned(exhibition)
        : [];
  const announce = (): void => {
    for (const id of earned()) {
      if (announced.has(id)) continue;
      announced.add(id);
      options.onEarned?.(id);
    }
  };
  const tickNow = (): number => road?.tick ?? exhibition?.tick ?? 0;
  const ended = (): boolean => road?.ended ?? exhibition?.ended ?? true;
  const play = (move: Play): Outcome => {
    if (road !== null) {
      const stepped = playOnRoad(road, move);
      if (!stepped.ok) return stepped;
      road = stepped.state;
    } else if (exhibition !== null) {
      const stepped = playOnExhibition(exhibition, move);
      if (!stepped.ok) return stepped;
      exhibition = stepped.state;
    } else return refused("there is no run");
    recorder.play(tickNow(), move);
    announce();
    return { ok: true };
  };
  const close = (): void => {
    if (ended()) return;
    recorder.end(tickNow());
    if (road !== null) road = closeRoad(road);
    if (exhibition !== null) exhibition = { ...exhibition, ended: true };
  };
  return {
    cabinet: options.cabinet,
    choose(choice) {
      if (road === null || road.ended) return refused("there is no Road going");
      if (road.stick !== noStick) play({ stick: noStick });
      const stepped = chooseOnRoad(road, choice);
      if (!stepped.ok) return stepped;
      road = stepped.state;
      recorder.choice(road.tick, choice);
      announce();
      return { ok: true };
    },
    earned,
    ended,
    finish() {
      close();
      return recorder.finish(earned());
    },
    live() {
      if (road !== null)
        return (
          !road.ended &&
          (road.phase === phase.drill ||
            road.phase === phase.match ||
            road.phase === phase.meditate ||
            road.phase === phase.climb ||
            road.phase === phase.practice ||
            road.phase === phase.walkout)
        );
      return (
        exhibition !== null &&
        !exhibition.ended &&
        exhibition.match !== null &&
        !exhibition.match.over
      );
    },
    match: () => road?.match ?? exhibition?.match ?? null,
    press: (button) => play({ button }),
    road: () => road,
    score() {
      if (road !== null) return road.score;
      const match = exhibition?.match;
      return match?.winner === 0 ? 1 : 0;
    },
    setup(kind, stip, fighters) {
      if (exhibition === null) return refused("there is no exhibition going");
      const stepped = setUpExhibition(exhibition, kind, stip, [...fighters]);
      if (!stepped.ok) return stepped;
      exhibition = stepped.state;
      recorder.setup(exhibition.tick, kind, stip, fighters);
      return { ok: true };
    },
    stick(direction) {
      play({ stick: direction });
    },
    tick() {
      if (ended()) return;
      const next = tickNow() + 1;
      if (road !== null) road = roadTo(road, next);
      else if (exhibition !== null) exhibition = exhibitionTo(exhibition, next);
      announce();
      if (next >= maxTicks) close();
    },
  };
}
