import type { RunRecord } from "@frostbite/game-sdk/run-record";

import { hopCost, maxTicks, rollCost } from "../../src/rules/constants.ts";
import { headingTo, type Point, within } from "../../src/rules/geometry.ts";
import { laserCharge, laserPhase } from "../../src/rules/hazards.ts";
import { traps } from "../../src/rules/level.ts";
import { allRead, inMoment } from "../../src/rules/moments.ts";
import { has } from "../../src/rules/state.ts";
import type { QuestId } from "../../src/rules/quests.ts";
import type { PlayState } from "../../src/rules/types.ts";
import {
  createRunSession,
  type InputType,
  type RunSession,
} from "../../src/session.ts";
import { fightBananas } from "./banana-bot.ts";
import { lairMove } from "./lair-bot.ts";
import { climbMove } from "./loft-bot.ts";
import { mindTheFloor } from "./snare-bot.ts";
import { escapeMove } from "./escape-bot.ts";
import { incubatorSpot, type Step } from "./plan.ts";

// A bot that plays the Forgotten Depths through the session, as a player would: it steers one of the sixteen ways toward each point of its
// plan, faces what it burns and breathes until it catches, reaches for what it must, rolls through the gallery's beams on the quick plan,
// breathes fire at the banana bunch while it swarms (`banana-bot.ts`), and runs the Fire Run with the escape bot's judgement. It sends an
// input only when what it wants changes, as the page does.
export interface BotRun {
  readonly record: RunRecord;
  readonly state: PlayState;
  readonly earned: readonly string[];
}

export interface BotHands {
  readonly state: () => PlayState;
  readonly way: (way: number) => void;
  readonly run: (on: boolean) => void;
  readonly fire: (on: boolean) => void;
  readonly fly: (on: boolean) => void;
  readonly blast: (on: boolean) => void;
  readonly send: (type: InputType) => boolean;
}

// Steering changes at most every few ticks (as the page's does), unless it is to stop or to start, so a run's record stays small.
const steadyTicks = 5;

function handsFor(session: RunSession): BotHands {
  let way = -1;
  let turnedAt = -steadyTicks;
  let running = false;
  let firing = false;
  return {
    fire(on) {
      const now = session.state();
      if (
        on &&
        !now.breathing &&
        now.fire > 200 &&
        session.input("fire", { on: 1 }).ok
      )
        firing = true;
      if (!on && firing && session.input("fire", { on: 0 }).ok) firing = false;
    },
    blast(on) {
      session.input("blast", { on: on ? 1 : 0 });
    },
    fly(on) {
      if (on !== session.state().flapping)
        session.input("fly", { on: on ? 1 : 0 });
    },
    run(on) {
      if (on !== running && session.input("run", { on: on ? 1 : 0 }).ok)
        running = on;
    },
    send: (type) => session.input(type).ok,
    state: () => session.state(),
    way(next) {
      if (next === way) return;
      const soon = session.clock() - turnedAt < steadyTicks;
      if (soon && next !== -1 && way !== -1) return;
      if (session.input("move", { way: next }).ok) {
        way = next;
        turnedAt = session.clock();
      }
    },
  };
}

const near = (state: PlayState, point: Point, reach = 160): boolean =>
  within(state, point, reach);

function done(
  state: PlayState,
  step: Extract<Step, { kind: "burn" }>,
): boolean {
  return has(state[step.thing.set], step.thing.index);
}

// One tick of a step; true once the step is finished.
function perform(step: Step, hands: BotHands, arrived: Set<Step>): boolean {
  const state = hands.state();
  switch (step.kind) {
    case "go":
      if (near(state, step.to)) {
        hands.way(-1);
        return true;
      }
      hands.way(headingTo(state, step.to));
      return false;
    case "burn": {
      if (done(state, step)) {
        hands.fire(false);
        return true;
      }
      // Once it has reached the spot, it may wander a little while it turns to face the target.
      if (near(state, step.from, 160)) arrived.add(step);
      if (!near(state, step.from, arrived.has(step) ? 900 : 160)) {
        hands.fire(false);
        hands.way(headingTo(state, step.from));
        return false;
      }
      const facing = headingTo(state, step.target);
      if (state.facing !== facing) {
        // Stop first, then take one step toward the target to face it.
        hands.fire(false);
        hands.way(state.way === -1 ? facing : -1);
        return false;
      }
      hands.way(-1);
      hands.fire(true);
      return false;
    }
    case "act":
      if (!near(state, step.from, 200)) {
        hands.way(headingTo(state, step.from));
        return false;
      }
      hands.way(-1);
      if (!hands.send("act"))
        throw new Error(
          `nothing to reach for at ${step.from.x},${step.from.z}`,
        );
      return true;
    case "roll-through":
      return rollThrough(step.to, hands);
    case "nova":
      if (arrived.has(step)) return state.nova === 0;
      if (!near(state, step.from, 200)) {
        hands.way(headingTo(state, step.from));
        return false;
      }
      hands.way(-1);
      if (state.novaRest > 0) return false;
      if (!hands.send("super"))
        throw new Error(`no plasma nova at ${step.from.x},${step.from.z}`);
      arrived.add(step);
      return false;
    case "escape":
      return escapeMove(hands);
    case "hatch":
      if (state.phase === "hatching" || state.bornTick >= 0)
        return state.bornTick >= 0;
      if (!near(state, incubatorSpot, 200)) {
        hands.run(false);
        hands.way(headingTo(state, incubatorSpot));
        return false;
      }
      hands.way(-1);
      if (!hands.send("act")) throw new Error("the incubator is out of reach");
      return false;
    case "lair":
      return lairMove(hands);
    case "climb":
      return climbMove(hands);
  }
}

// Crossing a live beam in the gallery: walk up to it, wait until it is about to fire, and roll through it as it does.
function rollThrough(to: Point, hands: BotHands): boolean {
  const state = hands.state();
  if (near(state, to, 200)) {
    hands.way(-1);
    return true;
  }
  if (state.rolling > 0) return false;
  const ahead = traps.findIndex(
    (x) => Math.abs(state.x - x) < 1_100 && (to.x - x) * (state.x - x) < 0,
  );
  if (ahead >= 0 && !has(state.dark, ahead)) {
    const x = traps[ahead] ?? 0;
    if (Math.abs(state.x - x) > 800) {
      hands.way(headingTo(state, { x, z: state.z }));
      return false;
    }
    hands.way(-1);
    const ready =
      laserPhase(ahead, state.world) === "charging" &&
      laserCharge(ahead, state.world) >= 800;
    if (ready && state.stamina >= rollCost && state.rollRest === 0) {
      hands.way(headingTo(state, to));
      hands.send("roll");
    }
    return false;
  }
  hands.way(headingTo(state, to));
  return false;
}

export function playBot(
  plan: readonly Step[],
  seed: number,
  debug?: (line: string) => void,
  quest: QuestId = "depths",
): BotRun {
  const session = createRunSession({ quest, seed });
  let sent = 0;
  const counting: RunSession = {
    ...session,
    input: (type, fields) => {
      const outcome = session.input(type, fields);
      if (outcome.ok) sent += 1;
      return outcome;
    },
  };
  const counted = (): number => sent;
  const hands = handsFor(counting);
  // The burn steps whose spot the bot has reached.
  const arrived = new Set<Step>();
  let index = 0;
  let still = 0;
  let last = { x: 0, z: 0 };
  let fighting = false;
  while (!session.state().ended && session.clock() < maxTicks) {
    const step = plan[index];
    if (step === undefined) break;
    // Everything read, it lets go of the page.
    if (allRead(session.state())) hands.send("act");
    fighting = fightBananas(hands, fighting);
    if (fighting) {
      session.tick();
      still = 0;
      continue;
    }
    if (mindTheFloor(hands)) {
      session.tick();
      still = 0;
      continue;
    }
    if (perform(step, hands, arrived)) {
      if (debug !== undefined)
        debug(
          `step ${index} ${step.kind} done at ${session.clock()} inputs so far ${counted()}`,
        );
      index += 1;
    }
    session.tick();
    const now = session.state();
    still =
      now.x === last.x && now.z === last.z && !inMoment(now) ? still + 1 : 0;
    last = { x: now.x, z: now.z };
    if (still > 400)
      throw new Error(
        `the bot is stuck at ${now.x},${now.z} on step ${index} (${step.kind})`,
      );
  }
  const record = session.record();
  return { earned: session.earned(), record, state: session.state() };
}

export const hopReady = (state: PlayState): boolean =>
  state.stamina >= hopCost && state.airborne === 0 && state.rolling === 0;
export const rollReady = (state: PlayState): boolean =>
  state.stamina >= rollCost &&
  state.rollRest === 0 &&
  state.rolling === 0 &&
  state.airborne === 0;
