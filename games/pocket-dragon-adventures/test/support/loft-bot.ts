import { reachable } from "../../src/rules/act.ts";
import { type Point, within } from "../../src/rules/geometry.ts";
import { vaultDue } from "../../src/rules/omen.ts";
import { inMoment } from "../../src/rules/moments.ts";
import { gifts, loftHole, vaultSpot } from "../../src/rules/places.ts";
import { has } from "../../src/rules/state.ts";
import type { BotHands } from "./bot.ts";
import { walkTo } from "./detour.ts";

// The bot's way up to the sky garden: the flute in the Crossing once it has all it takes, up the vines, round every gift, and down again.
export function climbMove(hands: BotHands): boolean {
  const state = hands.state();
  if (inMoment(state)) {
    hands.way(-1);
    return false;
  }
  const walk = (to: Point): false => {
    walkTo(hands, to);
    return false;
  };
  if (!state.vault) {
    if (!vaultDue(state)) throw new Error("the way up is not to be had");
    hands.way(-1);
    if (state.callRest === 0) hands.send("call");
    return false;
  }
  const all = gifts.every((_, index) => has(state.gifts, index));
  if (!state.aloft) {
    if (all) return true;
    if (within(state, vaultSpot, 1_200) && reachable(state)?.kind === "vines")
      hands.send("act");
    else return walk(vaultSpot);
    return false;
  }
  const next = gifts.find((_, index) => !has(state.gifts, index));
  if (next !== undefined) return walk(next.where);
  if (reachable(state)?.kind === "vines") hands.send("act");
  else walk(loftHole);
  return false;
}
