import { describe, expect, it } from "vitest";

import { castleSounds, hillsSounds, woodsSounds } from "../src/feedback.ts";
import { eggsSaved } from "../src/rules/castle/guild.ts";
import { nightEggs } from "../src/rules/castle/places.ts";
import { startCastle, tickCastle } from "../src/rules/castle/tick.ts";
import type { CastleState } from "../src/rules/castle/types.ts";
import { maxHearts } from "../src/rules/constants.ts";
import { eggHearts, heartsDue } from "../src/rules/egg-hearts.ts";
import { eggsCaught } from "../src/rules/hills/milestones.ts";
import { startHills } from "../src/rules/hills/state.ts";
import { tickHills } from "../src/rules/hills/tick.ts";
import type { HillsState } from "../src/rules/hills/types.ts";
import { noKit } from "../src/rules/kit.ts";
import {
  legEggCount,
  legKinds,
  legRun,
  legShown,
  startLeg,
} from "../src/rules/quest/legs.ts";
import { startQuest, tickQuest } from "../src/rules/quest/tick.ts";
import { nooks, sparkyTicks } from "../src/rules/woods/sparky.ts";
import { eggsFound, tickWoods } from "../src/rules/woods/tick.ts";
import { legEggs } from "../src/score.ts";
import { drawCastle } from "../src/screen/castle-draw.ts";
import { eggHeartTicks } from "../src/screen/egg-heart.ts";
import { drawHills } from "../src/screen/hills-draw.ts";
import { drawWoods } from "../src/screen/woods-screen.ts";
import { drawnWith } from "./support/drawn.ts";
import { maze, outside } from "./support/woods-outside.ts";

const counted = { eggHeart: -1, eggHearts: 0, hearts: 3, tick: 7 };
const eggsNook = nooks.findIndex((nook) => nook.treasure === "eggs");
// Egg Hills with `banked` eggs caught in stages before, and Glitchy standing on the first egg of this one.
function onAnEgg(banked: number, hearts = 3): HillsState {
  const hills = startHills(4);
  const egg = hills.level.eggs[0];
  if (egg === undefined) throw new Error("a stage with no eggs");
  return {
    ...hills,
    eggsBanked: banked,
    hearts,
    hero: { ...hills.hero, x: egg.x, y: egg.y },
  };
}
// The castle at night with `saved` of its eggs saved, `before` eggs collected in the quest's levels before it.
const castleNight = (saved: number, before: number): CastleState => ({
  ...startCastle(2, 3, noKit, before),
  eggs: nightEggs.map((spot, at) => ({
    ...spot,
    state: at < saved ? "saved" : "loose",
  })),
  phase: "night",
});
const written = <State>(
  draw: (context: CanvasRenderingContext2D, state: State) => void,
  state: State,
): string => drawnWith(draw, state).texts().join(" ");

describe("a heart for every fifty eggs", () => {
  it("is due for every multiple of fifty passed in a level, counting on from the quest's levels before it", () => {
    expect(heartsDue(0, 49)).toBe(0);
    expect(heartsDue(0, 50)).toBe(1);
    expect(heartsDue(0, 149)).toBe(2);
    expect(heartsDue(48, 1)).toBe(0);
    expect(heartsDue(48, 2)).toBe(1);
    expect(heartsDue(150, 0)).toBe(0);
    expect(heartsDue(149, 1)).toBe(1);
  });

  it("is given once, up to the most hearts, and never once Glitchy is out of them", () => {
    const one = eggHearts(counted, 50, 0);
    expect(one).toEqual({ eggHeart: 7, eggHearts: 1, hearts: 4, tick: 7 });
    expect(eggHearts({ ...one, tick: 8 }, 52, 0)).toEqual({ ...one, tick: 8 });
    expect(eggHearts(counted, 100, 0).hearts).toBe(5);
    const full = { ...counted, hearts: maxHearts };
    expect(eggHearts(full, 50, 0)).toEqual({ ...full, eggHearts: 1 });
    const out = { ...counted, hearts: 0 };
    expect(eggHearts(out, 50, 0)).toEqual({ ...out, eggHearts: 1 });
    expect(eggHearts(counted, 2, 48).hearts).toBe(4);
  });

  it("comes in Egg Hills with the fiftieth egg caught, and not with the forty-ninth", () => {
    const fiftieth = tickHills(onAnEgg(49));
    expect(eggsCaught(fiftieth)).toBe(50);
    expect(fiftieth.hearts).toBe(4);
    expect(fiftieth.eggHeart).toBe(fiftieth.tick);
    const fortyNinth = tickHills(onAnEgg(48));
    expect(fortyNinth.hearts).toBe(3);
    expect(fortyNinth.eggHeart).toBe(-1);
    expect(tickHills(onAnEgg(49, maxHearts)).hearts).toBe(maxHearts);
  });

  it("comes in the castle for eggs saved, counting the quest's eggs before it, on the tick after a press saved them", () => {
    const saved = tickCastle(castleNight(1, 49));
    expect(eggsSaved(saved)).toBe(1);
    expect(saved.hearts).toBe(4);
    expect(tickCastle(castleNight(1, 48)).hearts).toBe(3);
    expect(tickCastle(castleNight(1, 0)).hearts).toBe(3);
  });

  it("comes in the woods for the eggs Sparky brings back from a nook, counting the quest's eggs before it", () => {
    const back = (before: number) =>
      tickWoods(
        outside(
          { trip: { nook: eggsNook, start: 0 } },
          { eggsBefore: before, tick: sparkyTicks - 1 },
        ),
      );
    expect(eggsFound(back(48))).toBe(3);
    expect(back(48).hearts).toBe(maze.hearts + 1);
    expect(back(46).hearts).toBe(maze.hearts);
  });

  it("counts on through the quest: each level starts with the eggs the one before ended with", () => {
    expect(legEggCount(startLeg("woods", 1, 3, noKit, 120))).toBe(120);
    const caught = { ...startHills(1), eggsBanked: 60 };
    const shifted = tickQuest({
      ...startQuest(1),
      leg: legRun(legKinds.hills, caught),
      shift: { left: 1, to: "castle" },
    });
    const shown = legShown(shifted.leg);
    expect(shown.id).toBe("castle");
    expect(shown.id === "castle" && shown.state.eggsBefore).toBe(60);
    expect(legEggCount(shifted.leg)).toBe(60);
  });

  it("counts the eggs each level collected, as its hearts do, for the quest's tally", () => {
    expect(legEggs({ id: "castle", state: castleNight(3, 99) })).toBe(3);
    const fetched = outside({
      nooksTaken: nooks.map((_, at) => at === eggsNook),
    });
    expect(legEggs({ id: "woods", state: fetched })).toBe(3);
    expect(legEggs({ id: "hills", state: onAnEgg(12) })).toBe(12);
  });

  it("is told on the screen for two seconds, with the eggs it took counted over the quest, and heard", () => {
    const note = (eggs: number) => `${String(eggs)} EGGS! +1 HEART`;
    const hills = { ...onAnEgg(50), eggHeart: 10, tick: 20 };
    expect(written(drawHills, hills)).toContain(note(50));
    expect(
      written(drawHills, { ...hills, tick: 10 + eggHeartTicks }),
    ).not.toContain(note(50));
    const castle = { ...castleNight(0, 100), eggHeart: 0, tick: 30 };
    expect(written(drawCastle, castle)).toContain(note(100));
    const walked = { ...maze, eggHeart: 0, eggsBefore: 150, tick: 30 };
    const draw = (context: CanvasRenderingContext2D, state: typeof maze) =>
      drawWoods(context, state);
    expect(written(draw, walked)).toContain(note(150));
    const flown = outside({}, { eggHeart: 0, eggsBefore: 200, tick: 30 });
    expect(written(draw, flown)).toContain(note(200));
    const heard = (eggHeart: number) => ({ ...counted, eggHeart });
    expect(hillsSounds(onAnEgg(0), { ...onAnEgg(0), ...heard(3) })).toContain(
      "berry",
    );
    expect(
      castleSounds(castleNight(0, 0), { ...castleNight(0, 0), ...heard(3) }),
    ).toContain("berry");
    expect(woodsSounds(maze, { ...maze, ...heard(3) })).toContain("berry");
    expect(woodsSounds(maze, maze)).not.toContain("berry");
  });
});
