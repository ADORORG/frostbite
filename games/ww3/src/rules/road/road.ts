import { startState, stepInt } from "@frostbite/game-sdk/seeded";

import { noStick } from "../constants.ts";
import { fateBase, fated, fateSymbols } from "../fate.ts";
import { playable } from "../fighters.ts";
import { copyMatch, createMatch } from "../match/create.ts";
import { matchTo, withButton, withStick } from "../match/tick.ts";
import { choicesFor, partnerFor, setupFor } from "./bookings.ts";
import { lessonFor, mastered, startLesson, studio } from "./dance.ts";
import {
  copyDrill,
  drillPress,
  drillTick,
  drillTicks,
  reward,
  startDrill,
  starsFor,
} from "./drills.ts";
import { endBrawl } from "./brawl.ts";
import { canGoAgain, goAgain, nextMania, tougher } from "./manias.ts";
import { climbPress, climbTick } from "./climb.ts";
import { mainEventOn } from "./contender.ts";
import { flag } from "./flags.ts";
import {
  practiceFirst,
  practicePress,
  practiceTick,
  practiced,
} from "./practice.ts";
import { endSpar } from "./spar.ts";
import { streetPick } from "./street.ts";
import { startWalkout, walkoutPress, walkoutTick } from "./walkout.ts";
import {
  affordable,
  markMatch,
  noBet,
  passes,
  runUndercard,
  settle,
} from "./settle.ts";
import { assets, buy, enterShop, restPerHome, shopping } from "./shop.ts";
import { breathPress, breathTick } from "./flow.ts";
import { booking, phase, type RoadState } from "./types.ts";

// The Road's moves from one screen to the next. A choice is a number whose meaning depends on the screen: the wrestler on the first,
// a gym, a booking, a bet (prop times four plus leverage, or 16 for none), the two picks (one bit each), or 0 to go on.

export { startRoad } from "./start.ts";

export function copyRoad(road: RoadState): RoadState {
  return {
    ...road,
    boost: [...road.boost],
    drill: road.drill === null ? null : copyDrill(road.drill),
    ledger: [...road.ledger],
    match: road.match === null ? null : copyMatch(road.match),
    moves: [...road.moves],
    undercard: [...road.undercard],
  };
}

function draw(road: RoadState): number {
  const next = stepInt(road.rng, 0x7fff_ffff);
  road.rng = next.state;
  return next.value;
}

// A new week: a night's rest at home first, worth momentum the better the home.
function openWeek(road: RoadState, week: number): void {
  road.week = week;
  road.phase = phase.story;
  road.booking = booking.none;
  road.bet = -1;
  road.errands = 0;
  road.momentum = Math.min(1_000, road.momentum + road.home * restPerHome);
}

function afterStory(road: RoadState): void {
  if (road.week === 4) {
    road.passed = passes(road);
    if (road.passed) {
      road.flags |= flag("inspection-passed");
      road.clout += 200;
    }
    road.phase = phase.inspect;
  } else road.phase = road.week === 5 ? phase.picks : phase.gym;
}

function toBooking(road: RoadState): void {
  const [first, second] = choicesFor(road);
  if (second === booking.none) {
    road.booking = first;
    road.phase = phase.bet;
  } else road.phase = phase.book;
}

function startMatch(road: RoadState): void {
  road.match = createMatch(
    tougher(road, setupFor(road, road.booking)),
    startState(draw(road)),
  );
  road.phase = phase.match;
}

export function endRoad(road: RoadState): void {
  let belts = 0;
  for (let bits = road.belts; bits > 0; bits >>= 1) belts += bits & 1;
  if (belts >= 3) road.flags |= flag("three-belts");
  road.score = road.clout + Math.floor((road.dun + assets(road)) / 10);
  road.phase = phase.over;
  road.ended = true;
}

// A choice made on the screen the Road is on: refused when it is not one of that screen's.
export function choose(road: RoadState, choice: number): string | null {
  const street = streetPick(road, choice, () => draw(road));
  if (street !== undefined) return street;
  const unpractised = road.week === 1 && !practiced(road);
  switch (road.phase) {
    case phase.select:
      if (choice >= fateBase && choice < fateBase + fateSymbols) {
        road.fighter = fated(draw(road), choice - fateBase);
        road.fated = true;
      } else if (playable(choice)) road.fighter = choice;
      else return "no such wrestler";
      ({ partner: road.partner, rng: road.rng } = partnerFor(choice, road.rng));
      openWeek(road, 1);
      return null;
    case phase.story:
      if (choice === enterShop) road.phase = phase.shop;
      else if (choice === 0 && unpractised) return practiceFirst;
      else if (choice === 0 && !mainEventOn(road))
        return "no main event yet: the top contender has not called you out";
      else if (choice === 0) afterStory(road);
      else return "go on with 0, or 1 for the shop";
      return null;
    case phase.shop:
      if (choice === shopping.leave && (unpractised || !mainEventOn(road)))
        road.phase = phase.story;
      else if (choice === shopping.leave) afterStory(road);
      else return buy(road, choice);
      return null;
    case phase.inspect:
    case phase.drilled:
      if (choice !== 0) return "go on with 0";
      if (road.phase === phase.inspect) road.phase = phase.gym;
      else toBooking(road);
      return null;
    case phase.gym:
      if (choice < 0 || choice > studio) return "a gym is 0 to 3";
      road.drill = startDrill(choice, draw(road));
      if (choice === studio) startLesson(road.drill, lessonFor(road));
      road.phase = phase.drill;
      return null;
    case phase.book: {
      const options = choicesFor(road);
      const chosen = options[choice];
      if ((choice !== 0 && choice !== 1) || chosen === undefined)
        return "a booking is 0 or 1";
      road.booking = chosen;
      if (chosen === booking.rest) {
        road.momentum = Math.min(1_000, road.momentum + 300);
        openWeek(road, 5);
      } else road.phase = phase.bet;
      return null;
    }
    case phase.picks:
      if (choice < 0 || choice > 3) return "picks are 0 to 3";
      road.picks = choice;
      runUndercard(road);
      road.phase = phase.undercard;
      return null;
    case phase.undercard:
      if (choice !== 0) return "go on with 0";
      road.booking = booking.main;
      road.phase = phase.bet;
      return null;
    case phase.bet:
      if (!affordable(road, choice)) return "that bet is not on offer";
      road.bet = choice === noBet ? -1 : choice;
      startWalkout(road);
      return null;
    case phase.result: {
      if (choice === goAgain && canGoAgain(road)) {
        nextMania(road);
        openWeek(road, 1);
        return null;
      }
      if (choice !== 0) return "go on with 0";
      const shut =
        road.week >= 5 ||
        (road.booking === booking.enforcers && road.last?.won !== true);
      if (shut) endRoad(road);
      else openWeek(road, road.week + 1);
      return null;
    }
    default:
      return "nothing to choose now";
  }
}

// One tick of the Road: a drill or a match moves on; every other screen waits for a choice.
function tickRoad(road: RoadState): void {
  road.tick += 1;
  if (road.phase === phase.meditate) return breathTick(road);
  if (road.phase === phase.climb) return climbTick(road);
  if (road.phase === phase.practice) return practiceTick(road);
  if (road.phase === phase.walkout) {
    if (walkoutTick(road)) startMatch(road);
    return;
  }
  if (road.phase === phase.drill && road.drill !== null) {
    drillTick(road.drill);
    if (road.drill.tick < drillTicks) return;
    road.stars = starsFor(road.drill);
    if (road.stars === 3) road.flags |= flag("perfect-drill");
    reward(road, road.drill, road.stars);
    if (road.gyms === 15) road.flags |= flag("all-gyms");
    if (mastered(road) >= 1) road.flags |= flag("dance-master");
    if (mastered(road) >= 3) road.flags |= flag("signature-moves");
    road.phase = phase.drilled;
    return;
  }
  if (road.phase !== phase.match || road.match === null) return;
  road.match = matchTo(road.match, road.match.tick + 1);
  markMatch(road, road.match);
  if (!road.match.over) return;
  if (road.sparring)
    return (road.brawling > 0 ? endBrawl : endSpar)(road, road.match);
  road.last = settle(road, road.match);
  road.phase = phase.result;
}

// The Road moved on to `tick`. Screens that wait jump straight there.
export function roadTo(road: RoadState, tick: number): RoadState {
  if (road.tick >= tick) return road;
  const next = copyRoad(road);
  while (next.tick < tick) {
    const live =
      next.phase === phase.drill ||
      next.phase === phase.match ||
      next.phase === phase.meditate ||
      next.phase === phase.climb ||
      next.phase === phase.practice ||
      next.phase === phase.walkout;
    if (!live) {
      next.tick = tick;
      break;
    }
    tickRoad(next);
  }
  return next;
}

export function stickOn(road: RoadState, direction: number): void {
  road.stick = Math.max(0, Math.min(noStick, direction));
  if (road.phase === phase.match && road.match !== null)
    road.match = withStick(road.match, 0, road.stick);
}

export function pressOn(road: RoadState, button: number): string | null {
  if (road.phase === phase.meditate && road.drill !== null) {
    breathPress(road.drill);
    return null;
  }
  if (road.phase === phase.walkout && road.drill !== null) {
    walkoutPress(road.drill, button, road.stick);
    return null;
  }
  if (road.phase === phase.climb && road.drill !== null) {
    climbPress(road, road.drill, button);
    return null;
  }
  if (road.phase === phase.practice && road.drill !== null) {
    practicePress(road.drill, button, road.stick);
    return null;
  }
  if (road.phase === phase.drill && road.drill !== null) {
    drillPress(road.drill, button, road.stick);
    return null;
  }
  if (road.phase !== phase.match || road.match === null)
    return "nothing to press now";
  road.match = withButton(road.match, 0, button);
  markMatch(road, road.match);
  return null;
}
