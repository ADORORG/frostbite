import type { RunRecord } from "@frostbite/game-sdk/run-record";

import { createPlayRecorder } from "../../src/record.ts";
import {
  gameId,
  noStick,
  verifierId,
  verifierVersion,
} from "../../src/rules/constants.ts";
import { idOf } from "../../src/rules/fighters.ts";
import type { Play } from "../../src/rules/inputs.ts";
import {
  chooseOnRoad,
  closeRoad,
  playOnRoad,
  roadRules,
} from "../../src/rules/road/index.ts";
import { fateBase } from "../../src/rules/fate.ts";
import { danceWindow, studio } from "../../src/rules/road/dance.ts";
import { cueOpen, liftAt, liftHalfWidth } from "../../src/rules/road/drills.ts";
import {
  breathAt,
  meditate,
  perDay,
  sleep,
} from "../../src/rules/road/flow.ts";
import { buy, enterShop, shopping } from "../../src/rules/road/shop.ts";
import { climb, summit } from "../../src/rules/road/climb.ts";
import {
  acceptChallenge,
  calledOut,
  contenderWeek,
} from "../../src/rules/road/contender.ts";
import { answerTicks, battleGym } from "../../src/rules/road/battle.ts";
import { bowlGym, lipTick, playersLip } from "../../src/rules/road/bowl.ts";
import {
  allThree,
  danceBattle,
  danceClass,
  hoverGame,
  runwayGym,
  walkPractice,
} from "../../src/rules/road/practice.ts";
import { canGoAgain, goAgain } from "../../src/rules/road/manias.ts";
import { spar } from "../../src/rules/road/spar.ts";
import { beat, catwalkCool } from "../../src/rules/road/walkout.ts";
import { roadTo } from "../../src/rules/road/road.ts";
import { affordable, noBet } from "../../src/rules/road/settle.ts";
import { phase, type RoadState } from "../../src/rules/road/types.ts";
import { fightMove } from "./fight-bot.ts";

// Plays a whole Road the way the page does: one tick at a time while a drill or a match is live, a choice at once on every other
// screen, each play checked by the rules as it is made and written into a record.

export interface RoadPlan {
  readonly fighter: string;
  // How many Genesis Manias to go on to, winning (1, the first only, unless said).
  readonly manias?: number;
  // A Fate Gate symbol to start from, instead of the named wrestler.
  readonly fate?: number;
  // What to buy each week at the shop, in order (1 gear, 2 home), as far as the $DUN goes.
  readonly shop?: readonly (readonly number[])[];
  readonly gyms: readonly number[];
  readonly bookings: readonly number[];
  readonly bets: readonly number[];
  readonly picks: number;
  readonly weak?: boolean;
  // Weeks it wrestles weak in (to lose on purpose), and whether it dives off the posts.
  readonly weakWeeks?: readonly number[];
  readonly flyer?: boolean;
  // Drill presses land on one chance in this many.
  readonly drillEvery?: number;
  // Days to meditate three times and sleep, in the first week, before anything else (six earn Flow State).
  readonly meditateDays?: number;
  // Whether, in the first week, it goes on to beat every battle dancer and every rider at H.O.V.E.R.
  readonly allPractice?: boolean;
  readonly stopAt?: number;
}

export interface Played {
  readonly state: RoadState;
  readonly record: RunRecord;
}

// A move pressed on its beat: the stick set a couple of ticks before, then the button on the beat.
function onBeat(state: RoadState, due: number, move: number): Play | null {
  const tick = state.drill?.tick ?? 0;
  if (tick >= due - 3 && tick < due && state.stick !== move >> 2)
    return { stick: move >> 2 };
  return tick === due ? { button: move & 3 } : null;
}

// Practice: a battle's answers each on its beat; at the bowl, the trick to land, or a hard one of its own when setting.
function practicePlay(state: RoadState, plan: RoadPlan): Play | null {
  const drill = state.drill;
  if (drill === null) return null;
  const weak =
    plan.weak === true || (plan.weakWeeks ?? []).includes(state.week);
  if (drill.gym === runwayGym) return walkoutMove(state, !weak);
  if (weak) return null;
  if (drill.gym === battleGym) {
    const due = answerTicks[drill.at];
    return due === undefined
      ? null
      : onBeat(state, due, drill.code[drill.at] ?? 0);
  }
  if (drill.gym === bowlGym)
    return playersLip(drill.at)
      ? onBeat(state, lipTick(drill.at), drill.cue >= 0 ? drill.cue : 2 * 4)
      : null;
  return drillPlay(state, plan, studio);
}

function drillPlay(
  state: RoadState,
  plan: RoadPlan,
  gym = state.drill?.gym,
): Play | null {
  const drill = state.drill;
  if (drill === null) return null;
  const every = plan.drillEvery ?? 1;
  if (gym === studio) {
    const open =
      drill.cue >= 0 && Math.abs(drill.tick - drill.cueAt) < danceWindow;
    if (!open || drill.tick % every !== 0) return null;
    const stick = drill.cue >> 2;
    return state.stick === stick ? { button: drill.cue & 3 } : { stick };
  }
  if (drill.gym === 0) {
    const inZone =
      Math.abs(liftAt(drill.tick) - drill.zone) <=
      liftHalfWidth(drill.score) - 10;
    return inZone && drill.tick % (3 * every) === 0 ? { button: 0 } : null;
  }
  if (drill.gym === 1) {
    const open =
      drill.cue >= 0 &&
      drill.tick >= drill.cueAt + 2 &&
      drill.tick < drill.cueAt + cueOpen;
    if (!open || drill.tick % every !== 0) return null;
    return state.stick === drill.cue ? { button: 1 } : { stick: drill.cue };
  }
  return drill.tick % (5 * every) === 0
    ? { button: drill.code[drill.at] ?? 0 }
    : null;
}

// The walkout: a cool one stands and dances on the beat (Special, then a pose, in turn) until it has the style, then walks down; a weak
// one just walks.
function walkoutMove(state: RoadState, cool: boolean): Play | null {
  const drill = state.drill;
  if (drill === null) return null;
  if (cool && drill.score < catwalkCool + 100 && drill.tick < 400) {
    if (state.stick !== noStick) return { stick: noStick };
    return drill.tick > 0 && drill.tick % beat === 0
      ? { button: drill.code.length % 2 === 0 ? 2 : 0 }
      : null;
  }
  return state.stick === noStick ? { stick: 2 } : null;
}

function choiceFor(state: RoadState, plan: RoadPlan): number {
  switch (state.phase) {
    case phase.select:
      return plan.fate === undefined
        ? idOf(plan.fighter)
        : fateBase + plan.fate;
    case phase.story:
      if (state.week >= contenderWeek && state.contender === 0)
        return grind(state);
      if (state.week === 1 && state.day <= (plan.meditateDays ?? 0))
        return state.calm < perDay ? meditate : sleep;
      if (state.week === 1) {
        if (state.walks === 0) return walkPractice;
        if (state.classes === 0) return danceClass;
        if (state.fought === 0) return danceBattle;
        if (plan.allPractice === true && state.battles !== allThree)
          return danceBattle;
        if (plan.allPractice === true && state.bowl !== allThree)
          return hoverGame;
      }
      return wants(state, plan) === null ? 0 : enterShop;
    case phase.shop:
      return wants(state, plan) ?? shopping.leave;
    case phase.gym:
      return plan.gyms[state.week - 1] ?? 0;
    case phase.book:
      return plan.bookings[state.week - 2] ?? 0;
    case phase.picks:
      return plan.picks;
    case phase.bet: {
      const bet = plan.bets[state.week - 1] ?? noBet;
      return affordable(state, bet) ? bet : noBet;
    }
    case phase.result:
      return canGoAgain(state) && state.mania + 1 < (plan.manias ?? 1)
        ? goAgain
        : 0;
    default:
      return 0;
  }
}

// Before the main event is made: accept the call-out once it comes, and until then climb, spar and sleep, a day at a time.
function grind(state: RoadState): number {
  if (calledOut(state)) return acceptChallenge;
  if (state.summit < 3 && state.climbed !== state.day) return climb;
  return state.sparred === state.day ? sleep : spar;
}

// The next thing on this week's shopping list that the $DUN covers, or null.
function wants(state: RoadState, plan: RoadPlan): number | null {
  for (const item of plan.shop?.[state.week - 1] ?? []) {
    const trial = { ...state, ledger: [...state.ledger] };
    if (buy(trial, item) === null) return item;
  }
  return null;
}

const must = <T>(
  stepped: { ok: true; state: T } | { ok: false; reason: string },
): T => {
  if (!stepped.ok) throw new Error(stepped.reason);
  return stepped.state;
};

export function playRoad(seed: number, plan: RoadPlan): Played {
  let state = must(roadRules.init(seed, {}));
  const recorder = createPlayRecorder({
    config: { cabinet: "road" },
    gameId,
    seed,
    verifier: verifierId,
    verifierVersion,
  });
  const play = (move: Play): void => {
    state = must(playOnRoad(state, move));
    recorder.play(state.tick, move);
  };
  let turn = 0;
  while (!state.ended && state.tick < (plan.stopAt ?? 60_000)) {
    if (state.phase === phase.meditate && state.drill !== null) {
      // A press as each breath turns.
      if (state.drill.tick === breathAt(state.drill.at)) play({ button: 0 });
      state = roadTo(state, state.tick + 1);
    } else if (state.phase === phase.walkout && state.drill !== null) {
      const move = walkoutMove(state, plan.weak !== true);
      if (move !== null) play(move);
      state = roadTo(state, state.tick + 1);
    } else if (state.phase === phase.climb && state.drill !== null) {
      const way = state.drill.at < summit ? 2 : 6;
      if (state.stick !== way) play({ stick: way });
      if (state.drill.zone === 1 && state.drill.tick % 10 === 0)
        play({ button: 1 });
      state = roadTo(state, state.tick + 1);
    } else if (state.phase === phase.practice) {
      const move = practicePlay(state, plan);
      if (move !== null) play(move);
      state = roadTo(state, state.tick + 1);
    } else if (state.phase === phase.drill) {
      const move = drillPlay(state, plan);
      if (move !== null) play(move);
      state = roadTo(state, state.tick + 1);
    } else if (state.phase === phase.match && state.match !== null) {
      turn += 1;
      const weak =
        plan.weak === true || (plan.weakWeeks ?? []).includes(state.week);
      const move = fightMove(state.match, turn, weak, plan.flyer === true);
      if (move !== null)
        play("stick" in move ? { stick: move.stick } : { button: move.button });
      state = roadTo(state, state.tick + 1);
    } else {
      if (state.stick !== noStick) play({ stick: noStick });
      state = roadTo(state, state.tick + 3);
      const choice = choiceFor(state, plan);
      state = must(chooseOnRoad(state, choice));
      recorder.choice(state.tick, choice);
    }
  }
  if (!state.ended) {
    recorder.end(state.tick);
    state = closeRoad(state);
  }
  return { record: recorder.finish(roadRules.earned(state)), state };
}
