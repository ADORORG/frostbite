import {
  hopCost,
  rollCost,
  runStep,
  walkStep,
} from "../../src/rules/constants.ts";
import { headingTo } from "../../src/rules/geometry.ts";
import { dragonRules } from "../../src/rules/index.ts";
import {
  cracks,
  exitLine,
  pits,
  runMiddle,
  shards,
} from "../../src/rules/level.ts";
import { inMoment } from "../../src/rules/moments.ts";
import { fluteWhole } from "../../src/rules/relics.ts";
import { has } from "../../src/rules/state.ts";
import { stepTick } from "../../src/rules/tick.ts";
import type { PlayState } from "../../src/rules/types.ts";
import type { BotHands } from "./bot.ts";

// The escape bot's judgement in the Fire Run: run west down the middle while stamina lasts (walking to get it back), hop each molten crack
// just before its edge, and look a few ticks ahead by playing the rules on: if going on would get it hurt (a jet, a blade, a falling
// rock), roll through if a roll would carry it clear, or else wait if waiting would; the world's clock (slowed by dragon vision and the
// escape's guide) is the rules' own, so the look ahead is always right.
const horizon = 26;

// How much health the dragon loses over the next `ticks` if it goes on as it is (molten floor counted only when `lava`).
function lossWithin(state: PlayState, ticks: number, lava = false): number {
  let next = state;
  let lost = 0;
  for (let t = 0; t < ticks && !next.ended; t += 1) {
    const before = next.health;
    next = stepTick(next);
    // Molten floor is the hop's business, not the roll's.
    if (next.health < before && (lava || next.scorching === 0))
      lost += before - next.health;
  }
  return lost;
}
const hurtWithin = (state: PlayState, ticks: number, lava = false): boolean =>
  lossWithin(state, ticks, lava) > 0;

// What to do about what lies just ahead: go on (the way it leans, or slanting either side round a falling rock), roll through, or wait,
// whichever costs it least over the next moments; going on wins a tie, then rolling. A roll never ends in molten floor.
function choose(
  state: PlayState,
  lean: number,
  runs: boolean,
): number | "roll" | "wait" {
  const options: { plan: number | "roll" | "wait"; loss: number }[] = [];
  for (const way of [lean, 10, 14]) {
    const loss = lossWithin({ ...state, running: runs, way }, horizon);
    if (loss === 0) return way;
    options.push({ loss, plan: way });
  }
  if (
    state.stamina >= rollCost &&
    state.rollRest === 0 &&
    state.airborne === 0
  ) {
    const rolled = dragonRules.step(
      { ...state, running: runs, way: lean },
      { data: { tick: state.tick }, type: "roll" },
    );
    if (rolled.ok)
      options.push({
        loss: lossWithin(rolled.state, horizon, true),
        plan: "roll",
      });
  }
  options.push({
    loss: lossWithin({ ...state, running: false, way: -1 }, horizon),
    plan: "wait",
  });
  const best = options.reduce((a, b) => (b.loss < a.loss ? b : a));
  return best.plan;
}

export function escapeMove(hands: BotHands): boolean {
  const state = hands.state();
  if (state.phase !== "escape")
    return state.x < exitLine || state.phase !== "explore";
  // Over a gap in the floor: on its wings until it is well past it.
  const gap = pits.findIndex(
    (pit, index) =>
      index < 2 && state.x > pit.x0 - 250 && state.x < pit.x1 + 500,
  );
  if (gap >= 0 && state.airborne > 0) {
    hands.run(true);
    hands.way(12);
    hands.fly(gap === 1);
    return false;
  }
  hands.fly(false);
  if (state.rolling > 0 || state.airborne > 0 || state.falling > 0)
    return false;
  // A dragon nearly spent drinks a potion, if it has one.
  if (state.health < 350 && state.potions > 0) hands.send("drink");
  const next = pits.slice(0, 2).find((pit) => state.x > pit.x1);
  if (next !== undefined && state.x - next.x1 < 2_200) {
    // Lined up on the way out, a run at it, and off from its edge with wind enough to get across.
    if (Math.abs(state.z - runMiddle) > 500) {
      hands.run(false);
      hands.way(headingTo(state, { x: state.x, z: runMiddle }));
      return false;
    }
    hands.run(true);
    hands.way(state.stamina > 450 || state.front - state.x < 1_500 ? 12 : -1);
    if (state.x - next.x1 <= runStep * 1.6 && state.way === 12)
      hands.send("hop");
    return false;
  }
  if (state.x > -6_200) {
    hands.run(state.stamina > 400);
    hands.way(headingTo(state, { x: -6_800, z: runMiddle }));
    return false;
  }
  // With the flute whole and rested, it calls a dragon down the moment something ahead would hurt it.
  if (
    fluteWhole(state) &&
    state.callRest === 0 &&
    !inMoment(state) &&
    hurtWithin(state, horizon, true)
  )
    hands.send("call");
  const runs = state.stamina > 350 || state.front - state.x < 900;
  hands.run(runs);
  const speed = runs ? runStep : walkStep;
  // It keeps to the middle, or makes straight for a shard just ahead that it has not picked up.
  const shard = shards.find(
    (spot, index) =>
      !has(state.shards, index) && spot.x < state.x && state.x - spot.x < 2_500,
  );
  const lean =
    shard !== undefined
      ? Math.min(14, Math.max(10, headingTo(state, shard)))
      : state.z < runMiddle - 300
        ? 11
        : state.z > runMiddle + 300
          ? 13
          : 12;
  for (const [from, to] of cracks) {
    const ahead = state.x - to;
    if (ahead > 0 && ahead <= speed * 2) {
      if (state.stamina < hopCost) {
        hands.way(-1);
        return false;
      }
      // Hop now, unless the hop would land it in a jet or under a blade or rock that waiting a moment would miss.
      const hopped = dragonRules.step(
        { ...state, running: true, way: lean },
        { data: { tick: state.tick }, type: "hop" },
      );
      const wait = { ...state, running: false, way: -1 };
      if (
        hopped.ok &&
        hurtWithin(hopped.state, horizon + 22) &&
        !hurtWithin(wait, horizon)
      ) {
        hands.way(-1);
        return false;
      }
      // A hop carries furthest at a run.
      hands.run(true);
      hands.way(lean);
      hands.send("hop");
      return false;
    }
    if (state.x >= from && state.x <= to) break;
  }
  const plan = choose(state, lean, runs);
  if (plan === "wait") {
    hands.way(-1);
    return false;
  }
  if (plan === "roll") {
    hands.way(lean);
    hands.send("roll");
    return false;
  }
  hands.way(plan);
  return false;
}
