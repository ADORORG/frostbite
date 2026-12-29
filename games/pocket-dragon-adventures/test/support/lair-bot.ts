import { ghostStep } from "../../src/rules/constants.ts";
import { beamPhase, onBeam, waveReach } from "../../src/rules/defu.ts";
import {
  distanceSquared,
  headingTo,
  type Point,
  stepFrom,
  within,
} from "../../src/rules/geometry.ts";
import { about, solidNow } from "../../src/rules/guards.ts";
import { hoseAhead } from "../../src/rules/hoses.ts";
import { reachable } from "../../src/rules/act.ts";
import { allKeys } from "../../src/rules/lair.ts";
import { allRead, inMoment } from "../../src/rules/moments.ts";
import {
  answerStones,
  cores,
  defuAt,
  lairGate,
  lamps,
  lifts,
  pumps,
  rocket,
  trailEnd,
} from "../../src/rules/places.ts";
import {
  lampOrder,
  riddleAnswers,
  riddleNow,
} from "../../src/rules/riddles.ts";
import { countOf, has } from "../../src/rules/state.ts";
import type { Lair, PlayState } from "../../src/rules/types.ts";
import type { BotHands } from "./bot.ts";
import { chaseMove } from "./chase-bot.ts";
import { walkTo } from "./detour.ts";
import { pushStones } from "./stone-bot.ts";

// The bot in the second quest: off the savanna along the ship's trail; outside the Lair it turns on whichever guard is nearest, keeps off
// the acid, lights the lamps in the riddle's order and gathers the keys; it answers the hall's riddles; and by the rocket it breaks the
// cores one after another, stepping off the line of Defu's eyes and hopping her stamp's ring, then cracks the rocket open.
const walk = walkTo;

// Goes to within `reach` of a thing, turns to it and breathes until told otherwise.
function burn(hands: BotHands, thing: Point, reach: number): void {
  const state = hands.state();
  const facing = headingTo(state, thing);
  if (!within(state, thing, reach)) {
    hands.fire(false);
    walk(hands, thing);
    return;
  }
  hands.way(state.facing === facing ? -1 : facing);
  if (state.fire > 320 || state.breathing) hands.fire(true);
}

// Turns on whichever guard is nearest, keeping off the acid; true while there is one to turn on.
function guarded(hands: BotHands, state: PlayState, lair: Lair): boolean {
  const pool = lair.globs.find((glob) => within(state, glob, 1_250));
  if (pool !== undefined && state.airborne === 0) {
    hands.way((headingTo(state, pool) + 6) % 16);
    return true;
  }
  const guards = lair.guards.filter(about);
  const [nearest] = [...guards].sort(
    (a, b) => distanceSquared(state, a) - distanceSquared(state, b),
  );
  if (nearest !== undefined) {
    const index = lair.guards.indexOf(nearest);
    if (!solidNow(state, nearest, index)) {
      hands.fire(false);
      hands.way((headingTo(state, nearest) + 8) % 16);
      return true;
    }
    hands.run(nearest.kind === "acid" && !within(state, nearest, 4_000));
    burn(hands, nearest, 2_300 + ghostStep);
    return true;
  }
  hands.run(false);
  return false;
}

function outside(hands: BotHands, state: PlayState, lair: Lair): void {
  if (guarded(hands, state, lair)) return;
  const next = lampOrder[countOf(lair.lamps)];
  const lamp = next === undefined ? undefined : lamps[next];
  if (lamp !== undefined) {
    burn(hands, lamp, 1_900);
    return;
  }
  hands.fire(false);
  const key = lair.keyAt.find(
    (where, index) => where !== null && !has(lair.keys, index),
  );
  if (key !== undefined && key !== null) walk(hands, key);
  else if (lair.keys === allKeys) {
    if (reachable(state)?.kind === "door") hands.send("act");
    else walk(hands, lairGate);
  }
}

// Steps onto this floor's lift.
function rise(hands: BotHands, state: PlayState, lair: Lair): void {
  hands.fire(false);
  const lift = lifts[lair.stage - 1];
  if (reachable(state)?.kind === "door") hands.send("act");
  else if (lift !== undefined) walk(hands, lift);
}

function loading(hands: BotHands, state: PlayState, lair: Lair): void {
  if (lair.stones !== null && lair.stones.born < 0) {
    pushStones(hands, state, lair.stones);
    return;
  }
  if (guarded(hands, state, lair)) return;
  const [pump] = pumps
    .filter((_, index) => !has(lair.pumps, index))
    .sort((a, b) => distanceSquared(state, a) - distanceSquared(state, b));
  if (pump === undefined) rise(hands, state, lair);
  else burn(hands, pump, 3_300);
}

function inside(hands: BotHands, state: PlayState, lair: Lair): void {
  hands.fire(false);
  if (state.airborne === 0 && hoseAhead(state, 700)) hands.send("hop");
  const riddle = riddleNow(lair);
  const stone = answerStones[riddleAnswers[riddle] ?? -1];
  if (stone === undefined) {
    rise(hands, state, lair);
    return;
  }
  const thing = reachable(state);
  if (thing?.kind === "answer" && answerStones[thing.index] === stone) {
    hands.send("act");
    return;
  }
  walk(hands, stone);
}

function byRocket(hands: BotHands, state: PlayState, lair: Lair): void {
  const phase = beamPhase(lair, state.world);
  const reach = waveReach(lair, state.world);
  if (reach !== null && reach > 0 && state.airborne === 0) {
    const far = Math.sqrt(distanceSquared(state, defuAt));
    if (far > reach && far - reach < 185 * 6) hands.send("hop");
  }
  if (
    lair.aim !== null &&
    (phase === "set" || phase === "burning") &&
    [0, 4, 12].some((way) =>
      onBeam(lair.aim ?? state, way === 0 ? state : stepFrom(state, way, 300)),
    )
  ) {
    hands.way((headingTo(state, defuAt) + 4) % 16);
    return;
  }
  const [core] = cores
    .filter((_, index) => !has(lair.cores, index))
    .sort((a, b) => distanceSquared(state, a) - distanceSquared(state, b));
  if (core !== undefined) burn(hands, core, 2_300);
  else burn(hands, rocket, 5_600);
}

// One tick of it; true once the run is over.
export function lairMove(hands: BotHands): boolean {
  const state = hands.state();
  if (state.ended) return true;
  if (allRead(state)) hands.send("act");
  if (inMoment(state)) return false;
  if (state.phase === "out") {
    walk(hands, trailEnd);
    return false;
  }
  if (state.phase === "chase") {
    if (state.health < 450 && state.potions > 0) hands.send("drink");
    chaseMove(hands, state);
    return false;
  }
  const { lair } = state;
  if (lair === null) return false;
  if (state.health < 450 && state.potions > 0) hands.send("drink");
  if (lair.stage === 0) outside(hands, state, lair);
  else if (lair.stage === 1) inside(hands, state, lair);
  else if (lair.stage === 2) loading(hands, state, lair);
  else byRocket(hands, state, lair);
  return false;
}
