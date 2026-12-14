import {
  hopCost,
  rollCost,
  rollSafeTicks,
  rollStep,
  runStep,
  walkStep,
} from "../../src/rules/constants.ts";
import { headingTo } from "../../src/rules/geometry.ts";
import {
  bladeReachX,
  bladeReachZ,
  bladeZ,
  jetPhase,
  jetReach,
} from "../../src/rules/hazards.ts";
import {
  blades,
  cracks,
  exitLine,
  jets,
  runMiddle,
} from "../../src/rules/level.ts";
import type { PlayState } from "../../src/rules/types.ts";
import type { BotHands } from "./bot.ts";

// The escape bot's judgement in the Fire Run: run west down the middle while stamina lasts (walking to get it back), hop each molten crack
// just before its edge, and at each jet, blade and falling rock look a few ticks ahead: if it would be caught, roll through (or, too
// tired to roll, wait for it to pass).
const rollReach = rollStep * rollSafeTicks;

function wouldBurn(
  state: PlayState,
  x: number,
  index: number,
  speed: number,
): boolean {
  const ahead = state.x - (x + jetReach);
  const inside = Math.ceil((ahead + jetReach * 2 + 300) / speed) + 1;
  for (let t = 1; t <= inside; t += 1)
    if (jetPhase(index, state.tick + t) === "burning") return true;
  return false;
}

function wouldCut(
  state: PlayState,
  x: number,
  index: number,
  speed: number,
): boolean {
  const ahead = state.x - (x + bladeReachX);
  const inside = Math.ceil((ahead + bladeReachX * 2 + 300) / speed) + 1;
  for (let t = 1; t <= inside; t += 1)
    if (Math.abs(bladeZ(index, state.tick + t) - state.z) < bladeReachZ + 100)
      return true;
  return false;
}

// What lies just ahead that a roll should carry the dragon through: true to roll now, false if the way is clear; null to wait.
function danger(state: PlayState, speed: number): boolean | null {
  const canRoll =
    state.stamina >= rollCost && state.rollRest === 0 && state.airborne === 0;
  for (const [index, x] of jets.entries()) {
    const ahead = state.x - (x + jetReach);
    if (ahead <= 0 || ahead > speed + 20) continue;
    if (!wouldBurn(state, x, index, speed)) continue;
    return canRoll && ahead + jetReach * 2 < rollReach ? true : null;
  }
  for (const [index, x] of blades.entries()) {
    const ahead = state.x - (x + bladeReachX);
    if (ahead <= 0 || ahead > speed + 20) continue;
    if (!wouldCut(state, x, index, speed)) continue;
    return canRoll ? true : null;
  }
  for (const rock of state.rocks) {
    const ticks = rock.lands - state.tick;
    if (ticks > 3 || ticks < 0) continue;
    const there = state.x - speed * ticks;
    if (Math.abs(there - rock.x) < 1_100 && Math.abs(state.z - rock.z) < 1_100)
      return canRoll ? true : null;
  }
  return false;
}

export function escapeMove(hands: BotHands): boolean {
  const state = hands.state();
  if (state.phase !== "escape")
    return state.x < exitLine || state.phase !== "explore";
  if (state.rolling > 0 || state.airborne > 0) return false;
  // A dragon nearly spent drinks a potion, if it has one.
  if (state.health < 350 && state.potions > 0) hands.send("drink");
  if (state.x > -6_200) {
    hands.run(state.stamina > 400);
    hands.way(headingTo(state, { x: -6_800, z: runMiddle }));
    return false;
  }
  const runs = state.stamina > 350 || state.front - state.x < 900;
  hands.run(runs);
  const speed = runs ? runStep : walkStep;
  const lean =
    state.z < runMiddle - 300 ? 11 : state.z > runMiddle + 300 ? 13 : 12;
  for (const [from, to] of cracks) {
    const ahead = state.x - to;
    if (ahead > 0 && ahead <= speed * 2) {
      if (state.stamina < hopCost) {
        hands.way(-1);
        return false;
      }
      hands.way(lean);
      hands.send("hop");
      return false;
    }
    if (state.x >= from && state.x <= to) break;
  }
  const verdict = danger(state, speed);
  if (verdict === null) {
    hands.way(-1);
    return false;
  }
  hands.way(lean);
  if (verdict) hands.send("roll");
  return false;
}
