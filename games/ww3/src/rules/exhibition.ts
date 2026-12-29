import { fieldsOf, refuse } from "@frostbite/game-sdk/run-inputs";
import type { JsonValue } from "@frostbite/game-sdk/protocol";
import type {
  GameVerifier,
  RunInput,
  Stepped,
} from "@frostbite/game-sdk/run-record";
import { startState } from "@frostbite/game-sdk/seeded";

import { verifierId, verifierVersion } from "./constants.ts";
import { playable } from "./fighters.ts";
import { fieldsFor, playBatch, timed, type Play } from "./inputs.ts";
import { copyMatch, createMatch } from "./match/create.ts";
import { matchTo, withButton, withStick } from "./match/tick.ts";
import {
  matchKind,
  method,
  stip,
  type Entrant,
  type MatchKind,
  type MatchState,
  type Stip,
} from "./match/types.ts";

// An exhibition: any match with any wrestlers, set up by the run's first input and wrestled like a Road match. It earns its own four
// milestones and keeps no score (only the Road ranks).

export interface ExhibitionState {
  tick: number;
  ended: boolean;
  rng: number;
  match: MatchState | null;
  flags: number;
}

const kinds: readonly MatchKind[] = [
  matchKind.singles,
  matchKind.triple,
  matchKind.tag,
  matchKind.scramble,
  matchKind.handicap,
];
const stips: readonly Stip[] = [
  stip.none,
  stip.iron,
  stip.ladder,
  stip.cage,
  stip.gwei,
];

// How many wrestlers each match type takes, at least and at most.
export const sizes: Readonly<Record<MatchKind, readonly [number, number]>> = {
  [matchKind.singles]: [2, 2],
  [matchKind.triple]: [3, 4],
  [matchKind.tag]: [4, 6],
  [matchKind.scramble]: [4, 6],
  [matchKind.handicap]: [3, 3],
};

export function teamOf(kind: MatchKind, at: number, count: number): number {
  if (kind === matchKind.tag) return at < count / 2 ? 0 : 1;
  if (kind === matchKind.handicap) return at === 0 ? 0 : 1;
  return at;
}

function lineup(
  kind: MatchKind,
  list: JsonValue | undefined,
): readonly number[] | string {
  const [low, high] = sizes[kind];
  if (!Array.isArray(list) || list.length < low || list.length > high)
    return `f must list ${String(low)} to ${String(high)} wrestlers`;
  const fighters = list.filter(
    (item): item is number => typeof item === "number" && playable(item),
  );
  if (
    fighters.length !== list.length ||
    new Set(fighters).size !== fighters.length
  )
    return "f must name different wrestlers";
  if (kind === matchKind.tag && fighters.length % 2 !== 0)
    return "a tag match needs even teams";
  return fighters;
}

export function exhibitionSetup(
  kind: MatchKind,
  chosen: Stip,
  fighters: readonly number[],
) {
  const entrants: Entrant[] = fighters.map((fighter, at) => ({
    cpu: at !== 0,
    fighter,
    level: 3,
    team: teamOf(kind, at, fighters.length),
  }));
  return { entrants, kind, stip: chosen };
}

const bits = { cage: 4, ladder: 8, scramble: 2, win: 1 } as const;

function mark(state: ExhibitionState): void {
  const match = state.match;
  if (match === null || !match.over || match.winner !== 0) return;
  if (
    match.kind === matchKind.singles &&
    (match.method === method.pin || match.method === method.submission)
  )
    state.flags |= bits.win;
  if (match.kind === matchKind.scramble && match.wrestlers.length >= 4)
    state.flags |= bits.scramble;
  if (match.method === method.escape) state.flags |= bits.cage;
  if (match.method === method.ladder) state.flags |= bits.ladder;
}

export function exhibitionTo(
  state: ExhibitionState,
  tick: number,
): ExhibitionState {
  const next: ExhibitionState = {
    ...state,
    match: state.match === null ? null : copyMatch(state.match),
    tick: Math.max(state.tick, tick),
  };
  if (next.match !== null && !next.match.over)
    next.match = matchTo(next.match, next.match.tick + (tick - state.tick));
  mark(next);
  return next;
}

// One stick move or button press in an exhibition.
export function playOnExhibition(
  state: ExhibitionState,
  play: Play,
): Stepped<ExhibitionState> {
  const match = state.match;
  if (match === null || match.over) return refuse("there is no match going");
  const next = {
    ...state,
    match:
      "stick" in play
        ? withStick(match, 0, play.stick)
        : withButton(match, 0, play.button),
  };
  mark(next);
  return { ok: true, state: next };
}

// The exhibition's setup, as the page makes it and a replay reads it.
export function setUpExhibition(
  state: ExhibitionState,
  kind: number,
  chosen: number,
  list: JsonValue | undefined,
): Stepped<ExhibitionState> {
  if (state.match !== null) return refuse("the match is already set");
  const type = kinds[kind];
  const rules = stips[chosen];
  if (type === undefined || rules === undefined)
    return refuse("k and s must be 0 to 4");
  const fighters = lineup(type, list);
  if (typeof fighters === "string") return refuse(fighters);
  return {
    ok: true,
    state: {
      ...state,
      match: createMatch(
        exhibitionSetup(type, rules, fighters),
        startState(state.rng),
      ),
    },
  };
}

function apply(
  state: ExhibitionState,
  input: RunInput,
): Stepped<ExhibitionState> {
  const names = fieldsFor[input.type];
  if (names === undefined || input.type === "c")
    return refuse(`no such input: ${input.type}`);
  return timed<ExhibitionState>(
    input.data,
    names,
    state.tick,
    (tick, field, raw) => {
      const next = exhibitionTo(state, tick);
      if (input.type === "end")
        return { ok: true, state: { ...next, ended: true } };
      if (input.type === "x")
        return setUpExhibition(
          next,
          field("k", 0, 4) ?? -1,
          field("s", 0, 4) ?? -1,
          raw("f"),
        );
      return playBatch(next, tick, raw("p"), exhibitionTo, playOnExhibition);
    },
  );
}

export const exhibitionMilestoneBits = bits;

export const exhibitionRules: GameVerifier<ExhibitionState> = {
  earned(state) {
    const ids: string[] = [];
    if ((state.flags & bits.win) !== 0) ids.push("exhibition-win");
    if ((state.flags & bits.scramble) !== 0) ids.push("scramble-survivor");
    if ((state.flags & bits.cage) !== 0) ids.push("cage-escape");
    if ((state.flags & bits.ladder) !== 0) ids.push("ladder-climb");
    return ids;
  },
  id: verifierId,
  init(seed, config) {
    const fields = fieldsOf(config, []);
    return typeof fields === "string"
      ? refuse(`no such setting: ${Object.keys(config)[0] ?? ""}`)
      : {
          ok: true,
          state: {
            ended: false,
            flags: 0,
            match: null,
            rng: startState(seed),
            tick: 0,
          },
        };
  },
  score: () => null,
  step(state, input) {
    if (state.ended) return refuse("the run has ended");
    return apply(state, input);
  },
  version: verifierVersion,
};
