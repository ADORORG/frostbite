import { fieldsOf, refuse } from "@frostbite/game-sdk/run-inputs";
import type {
  GameVerifier,
  RunInput,
  Stepped,
} from "@frostbite/game-sdk/run-record";

import { verifierId, verifierVersion } from "../constants.ts";
import { fieldsFor, playBatch, timed, type Play } from "../inputs.ts";
import { roadEarned } from "./flags.ts";
import { stateBadges } from "./practice.ts";
import {
  choose,
  copyRoad,
  pressOn,
  roadTo,
  startRoad,
  stickOn,
} from "./road.ts";
import { legacy } from "./settle.ts";
import type { RoadState } from "./types.ts";

// The Road to Genesis Mania as a replayable cabinet: every choice, and every stick move and button press, each on its tick. Its score
// is Legacy.

const moved = (state: RoadState, tick: number): RoadState => {
  const advanced = roadTo(state, tick);
  return advanced === state ? copyRoad(state) : advanced;
};

// One stick move or button press on the Road, as the page plays it and as a replay does.
export function playOnRoad(state: RoadState, play: Play): Stepped<RoadState> {
  const next = copyRoad(state);
  if ("stick" in play) {
    stickOn(next, play.stick);
    return { ok: true, state: next };
  }
  const reason = pressOn(next, play.button);
  return reason === null ? { ok: true, state: next } : refuse(reason);
}

// A choice on the Road's current screen.
export function chooseOnRoad(
  state: RoadState,
  choice: number,
): Stepped<RoadState> {
  const next = copyRoad(state);
  const reason = choose(next, choice);
  return reason === null ? { ok: true, state: next } : refuse(reason);
}

// Closes a Road before its end: it scores what it has.
export function closeRoad(state: RoadState): RoadState {
  return { ...copyRoad(state), ended: true, score: legacy(state) };
}

function apply(state: RoadState, input: RunInput): Stepped<RoadState> {
  const names = fieldsFor[input.type];
  if (names === undefined || input.type === "x")
    return refuse(`no such input: ${input.type}`);
  return timed<RoadState>(input.data, names, state.tick, (tick, field, raw) => {
    const next = moved(state, tick);
    if (next.ended) return refuse("the run has ended");
    if (input.type === "end") return { ok: true, state: closeRoad(next) };
    if (input.type === "p")
      return playBatch(next, tick, raw("p"), moved, playOnRoad);
    const choice = field("c", 0, 10_000);
    return choice === null
      ? refuse("c must be a whole number")
      : chooseOnRoad(next, choice);
  });
}

export const roadRules: GameVerifier<RoadState> = {
  earned: (state) => [...roadEarned(state.flags), ...stateBadges(state)],
  id: verifierId,
  init(seed, config) {
    const fields = fieldsOf(config, []);
    return typeof fields === "string"
      ? refuse(`no such setting: ${Object.keys(config)[0] ?? ""}`)
      : { ok: true, state: startRoad(seed) };
  },
  score: (state) => (state.ended ? state.score : null),
  step(state, input) {
    if (state.ended) return refuse("the run has ended");
    return apply(state, input);
  },
  version: verifierVersion,
};
