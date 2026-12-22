import { runStep, walkStep } from "../../src/rules/constants.ts";
import { headingTo, stepFrom } from "../../src/rules/geometry.ts";
import { pits, portcullis } from "../../src/rules/level.ts";
import { mustFly, pitOpen } from "../../src/rules/pits.ts";
import { cryptLit } from "../../src/rules/world.ts";
import { gateShut } from "../../src/rules/snare.ts";
import type { PlayState } from "../../src/rules/types.ts";
import type { BotHands } from "./bot.ts";

// The bot's feet and wits in the sanctum's snare while it follows its plan: where the floor has gone it takes a run at the edge, hops, and
// flies on over whatever is too wide; and with the gate shut between it and where it is going, it stands off, turns to it and blasts it.
const over = (state: PlayState, slack: number): number =>
  pits.findIndex(
    (pit, index) =>
      pitOpen(state, index) &&
      state.x > pit.x0 - slack &&
      state.x < pit.x1 + slack &&
      state.z > pit.z0 &&
      state.z < pit.z1,
  );

// Whether it dealt with it this tick (and so the plan must wait).
export function mindTheFloor(hands: BotHands): boolean {
  const state = hands.state();
  if (state.phase !== "explore" || !cryptLit(state)) return false;
  if (state.falling > 0) return true;
  if (state.airborne > 0) {
    const pit = over(state, 450);
    if (pit < 0) hands.fly(false);
    else if (mustFly(pit)) hands.fly(true);
    return pit >= 0;
  }
  if (gateShut(state) && state.x > portcullis.x0 - 3_000) {
    const inside = state.x > portcullis.x1;
    const facing = headingTo(state, {
      x: (portcullis.x0 + portcullis.x1) / 2,
      z: state.z,
    });
    if (state.way >= 0 && inside === state.way > 8) {
      hands.run(false);
      hands.way(-1);
      if (state.facing !== facing) return false;
    }
    if (state.charging) {
      if (state.charge >= 20) hands.blast(false);
      return true;
    }
    if (state.facing === facing && state.bolt === null) {
      hands.blast(true);
      return true;
    }
  }
  if (state.way < 0) return false;
  // Two strides on, would it be over an edge?
  const next = stepFrom(
    state,
    state.way,
    (state.running ? runStep : walkStep) * 2,
  );
  const ahead = pits.findIndex(
    (pit, index) =>
      pitOpen(state, index) &&
      next.x > pit.x0 &&
      next.x < pit.x1 &&
      next.z > pit.z0 &&
      next.z < pit.z1,
  );
  if (ahead < 0) return false;
  if (state.stamina < 420) {
    hands.way(-1);
    return true;
  }
  hands.run(true);
  hands.send("hop");
  return true;
}
