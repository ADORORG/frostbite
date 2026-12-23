import {
  fieldsOf,
  refuse,
  tickNamed,
  withFields,
} from "@frostbite/game-sdk/run-inputs";
import type {
  GameVerifier,
  RunInput,
  Stepped,
} from "@frostbite/game-sdk/run-record";

import { act, drink } from "./act.ts";
import {
  maxTicks,
  rollCost,
  rollTicks,
  verifierId,
  verifierVersion,
} from "./constants.ts";
import { kartHopInput, pawsFree } from "./chase.ts";
import { visionInput } from "./carry.ts";
import { callInput } from "./flute.ts";
import { headingCount } from "./geometry.ts";
import { startNova } from "./plasma.ts";
import { blastInput, dashesOf, flyInput, hopInput } from "./powers.ts";
import { earnedBy } from "./milestones.ts";
import { movesType, readMoves } from "./moves.ts";
import { scoreOf } from "./score.ts";
import { startLair } from "./quests.ts";
import { startRun } from "./state.ts";
import { advanceTo } from "./tick.ts";
import type { PlayState } from "./types.ts";

// The rules, as a pure state machine: the same seed and inputs always play out the same way, which is what lets the platform replay a
// run it issued a seed for. A run starts in the Forgotten Depths, or, with the setting `{ quest: "lair" }`, at the door of Defu's Lair.
// Every input names the tick it came on; the world is played forward to that tick, then the input is applied.
//
// Inputs, each with `{ tick }` and no other field unless named:
// - `move` `{ tick, way }`: walk one of sixteen ways (0 is north, round clockwise), or stand still (-1);
// - `run` `{ tick, on }`: hold (1) or let go of (0) running on all fours;
// - `fire` `{ tick, on }`: start (1) or stop (0) breathing fire;
// - `roll`: roll the way the dragon is steered (or faces);
// - `hop`: hop up on its wings (again in the air, once it has learnt to; a long leap in dragon vision);
// - `blast` `{ tick, on }`: start charging (1) or let go of (0) the charged blast;
// - `vision`: dragon vision;
// - `act`: reach for the nearest thing (an egg, a rune stone, the shrine's nest, the incubator), or cut short the moment that began;
// - `drink`: drink a potion;
// - `call`: play the Dragon Flute, once all four of its pieces are found, to call another dragon down to help;
// - `end`: close the run as it stands.
// And `moves`, whose data is a line of text with any number of these packed in it (`moves.ts`), which is how a record is written.

type Then = (
  state: PlayState,
  fields: Record<string, unknown>,
) => Stepped<PlayState>;

function timed(
  state: PlayState,
  data: RunInput["data"],
  names: readonly string[],
  then: Then,
  free: (at: PlayState) => boolean = () => true,
): Stepped<PlayState> {
  return withFields(data, ["tick", ...names], (fields) => {
    const tick = tickNamed(fields.tick, state.tick, maxTicks);
    if (typeof tick === "string") return refuse(tick);
    const at = advanceTo(state, tick);
    if (at.ended) return refuse("the run has ended");
    if (!free(at)) return refuse("its paws are on the wheel");
    return then(at, fields);
  });
}

const flag = (value: unknown): value is 0 | 1 => value === 0 || value === 1;

function move(state: PlayState, way: unknown): Stepped<PlayState> {
  if (
    typeof way !== "number" ||
    !Number.isInteger(way) ||
    way < -1 ||
    way >= headingCount
  )
    return refuse("a way is -1 or 0 to 15");
  if (state.phase === "hatching") return refuse("the eggs are hatching");
  return { ok: true, state: { ...state, way } };
}

// A roll on the ground, or a dash in the air while it has dashes left this jump (which counts toward the jump's combo).
function roll(state: PlayState): Stepped<PlayState> {
  if (state.falling > 0) return refuse("it is clawing its way out");
  if (state.phase === "hatching") return refuse("the eggs are hatching");
  const inAir = state.airborne > 0;
  if (state.rolling > 0 || state.rollRest > 0)
    return refuse("not ready to roll");
  if (inAir && state.dashes >= dashesOf(state))
    return refuse("no dash left in the air");
  if (state.stamina < rollCost) return refuse("too tired to roll");
  const facing = state.way >= 0 ? state.way : state.facing;
  return {
    ok: true,
    state: {
      ...state,
      facing,
      chain: inAir ? state.chain + 1 : state.chain,
      dashes: inAir ? state.dashes + 1 : state.dashes,
      rolling: rollTicks,
      rolls: state.rolls + 1,
      stamina: state.stamina - rollCost,
    },
  };
}

function apply(state: PlayState, input: RunInput): Stepped<PlayState> {
  switch (input.type) {
    case "move":
      return timed(state, input.data, ["way"], (at, { way }) => move(at, way));
    case "run":
      return timed(state, input.data, ["on"], (at, { on }) =>
        flag(on)
          ? { ok: true, state: { ...at, running: on === 1 } }
          : refuse("on is 0 or 1"),
      );
    case "fire":
      return timed(state, input.data, ["on"], (at, { on }) =>
        flag(on)
          ? {
              ok: true,
              state: {
                ...at,
                breathing: on === 1 && at.phase !== "hatching" && !at.charging,
              },
            }
          : refuse("on is 0 or 1"),
      );
    case "roll":
      return timed(state, input.data, [], roll);
    case "hop":
      return timed(state, input.data, [], (at) =>
        at.phase === "chase" ? kartHopInput(at) : hopInput(at),
      );
    case "call":
      return timed(state, input.data, [], callInput, (at) =>
        pawsFree(at, input.type),
      );
    case "fly":
      return timed(
        state,
        input.data,
        ["on"],
        (at, { on }) => (flag(on) ? flyInput(at, on) : refuse("on is 0 or 1")),
        (at) => pawsFree(at, input.type),
      );
    case "blast":
      return timed(
        state,
        input.data,
        ["on"],
        (at, { on }) =>
          flag(on) ? blastInput(at, on) : refuse("on is 0 or 1"),
        (at) => pawsFree(at, input.type),
      );
    case "vision":
      return timed(state, input.data, [], visionInput, (at) =>
        pawsFree(at, input.type),
      );
    case "act":
      return timed(state, input.data, [], act);
    case "drink":
      return timed(state, input.data, [], drink);
    case "super":
      return timed(state, input.data, [], startNova, (at) =>
        pawsFree(at, input.type),
      );
    case "end":
      // Closing the run: where it ended by itself on that very tick (the eggs hatched, the dragon fainted, time ran out), the end only
      // marks the spot, so a replay reaches the ending; otherwise the player left.
      return withFields(input.data, ["tick"], (fields) => {
        const tick = tickNamed(fields.tick, state.tick, maxTicks);
        if (typeof tick === "string") return refuse(tick);
        const at = advanceTo(state, tick);
        if (at.ended && at.tick < tick) return refuse("the run has ended");
        return {
          ok: true,
          state: at.ended ? at : { ...at, cause: "left", ended: true },
        };
      });
    default:
      return refuse(`no such input: ${input.type}`);
  }
}

// A line of moves, one after another; refused whole if any of them is.
function unpacked(
  state: PlayState,
  data: RunInput["data"],
): Stepped<PlayState> {
  const moves = typeof data === "string" ? readMoves(data, state.tick) : null;
  if (moves === null) return refuse("those are not moves");
  let now = state;
  for (const { data: fields, type } of moves) {
    if (now.ended) return refuse("the run has ended");
    const stepped = apply(now, { data: fields, type });
    if (!stepped.ok) return stepped;
    now = stepped.state;
  }
  return { ok: true, state: now };
}

export const dragonRules: GameVerifier<PlayState> = {
  earned: earnedBy,
  id: verifierId,
  init(seed, config) {
    if (typeof fieldsOf(config, []) !== "string")
      return { ok: true, state: startRun(seed) };
    const fields = fieldsOf(config, ["quest"]);
    return typeof fields !== "string" && fields.quest === "lair"
      ? { ok: true, state: startLair(seed) }
      : refuse(`no such setting: ${Object.keys(config)[0] ?? ""}`);
  },
  // The run's score, once it has ended: the number the game shows and keeps as the player's best.
  score: (state) => (state.ended ? scoreOf(state) : null),
  step(state, input: RunInput) {
    if (state.ended) return refuse("the run has ended");
    return input.type === movesType
      ? unpacked(state, input.data)
      : apply(state, input);
  },
  version: verifierVersion,
};
