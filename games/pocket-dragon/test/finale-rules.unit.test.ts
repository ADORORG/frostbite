import { replayRecord } from "@frostbite/game-sdk/replay";
import { describe, expect, it } from "vitest";

import { createQuestSession, type QuestSession } from "../src/quest-session.ts";
import { pocketDragonRules } from "../src/rules/index.ts";
import {
  legKinds,
  legLost,
  legOvertime,
  legRun,
  legShown,
} from "../src/rules/quest/legs.ts";
import { questDone } from "../src/rules/quest/tick.ts";
import { maxTicks } from "../src/rules/woods/constants.ts";
import { startWoods } from "../src/rules/woods/index.ts";
import { sceneTicks } from "../src/rules/woods/scenes.ts";
import type { WoodsState } from "../src/rules/woods/types.ts";
import { change, playLeg } from "./support/quest-bot.ts";
import { walkWoods } from "./support/woods-bot.ts";

// The finale plays in the rules, as every scene does, but the quest's clock stops when the rocket is defused: watching the whole
// ending or skipping it gives the same time.
const seed = 20_261_031;

const won = (tick: number, wonAt: number): WoodsState => ({
  ...startWoods(seed),
  finishTick: wonAt,
  outcome: "defused",
  scene: { id: "peace", start: wonAt },
  tick,
});

// The whole quest, the woods played by a bot that lets every scene play out; with `skip`, the finale is skipped as soon as it begins.
function quest(skip: boolean): QuestSession {
  const session = createQuestSession({ seed });
  playLeg(session, seed);
  playLeg(session, seed);
  const began = session.state().tick;
  let skipped = false;
  const onward = (): void => {
    const shown = legShown(session.state().leg);
    if (
      skip &&
      !skipped &&
      shown.id === "woods" &&
      shown.state.scene?.id === "peace"
    ) {
      session.hold("act", false);
      session.hold("act", true);
      skipped = true;
    }
    session.tick();
  };
  for (const input of walkWoods(seed, { hurry: true, watch: true }).inputs) {
    const made = change(input);
    if (made === null) continue;
    while (
      !questDone(session.state()) &&
      session.state().tick < began + made.tick
    )
      onward();
    if (questDone(session.state())) break;
    session.hold(input.type, made.on);
  }
  while (!questDone(session.state())) onward();
  expect(skipped).toBe(skip);
  return session;
}

describe("the finale in the rules", () => {
  it("lasts twenty-four seconds, four times the scene it replaces", () => {
    expect(sceneTicks.peace).toBe(1_440);
  });

  it("counts the ticks a level has played since it was won, and no level won as its time runs out is lost to it", () => {
    const playing = legRun(legKinds.woods, won(maxTicks + 30, maxTicks - 10));
    expect(legOvertime(playing)).toBe(40);
    expect(legLost(playing)).toBe(false);
    const late = legRun(legKinds.woods, {
      ...startWoods(seed),
      tick: maxTicks,
    });
    expect(legOvertime(late)).toBe(0);
    expect(legLost(late)).toBe(true);
  });

  it("stops the quest's clock when the rocket is defused, so skipping the finale gives the same time as watching it", () => {
    const watched = quest(false);
    const skipped = quest(true);
    const state = skipped.state();
    expect(watched.state().finishTick).not.toBeNull();
    expect(state.finishTick).toBe(watched.state().finishTick);
    // Watched, the quest ran on through the whole finale; skipped, it ended at once.
    expect(watched.state().tick - state.tick).toBeGreaterThan(
      sceneTicks.peace - 60,
    );
    for (const played of [watched, skipped])
      expect(replayRecord(pocketDragonRules, played.record())).toMatchObject({
        ok: true,
      });
  }, 240_000);
});
