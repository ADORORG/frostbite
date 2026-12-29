// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { noStick } from "../src/rules/constants.ts";
import { idOf } from "../src/rules/fighters.ts";
import { climbGym, heaveTicks, summit } from "../src/rules/road/climb.ts";
import { startDrill } from "../src/rules/road/drills.ts";
import {
  pressOn,
  roadTo,
  startRoad,
  choose,
  stickOn,
} from "../src/rules/road/road.ts";
import { phase, type RoadState } from "../src/rules/road/types.ts";
import {
  beat,
  catwalkCool,
  ramp,
  startWalkout,
  styleOf,
  walkoutGym,
  walkoutTicks,
  walkPace,
} from "../src/rules/road/walkout.ts";
import { climbClock, climbView } from "../src/ui/climb-view.ts";
import { createHud } from "../src/ui/hud.ts";
import { climbWords, walkoutWords } from "../src/ui/town-words.ts";
import { walkoutClock, walkoutView } from "../src/ui/walkout-view.ts";

// The walkout before each match on the Road: the stick walks the player down to the ring, a press on the beat strikes a pose (more for
// a change of move, most for stopping to dance), a press off it costs a little, and the style pays the crowd's momentum and Clout into
// the match, with CAT WALK at 500. And the HUD for it and for the WAGMI climbs.

const walkingOut = (): RoadState => {
  const road = startRoad(6);
  expect(choose(road, idOf("freddy-frost"))).toBeNull();
  startWalkout(road);
  return road;
};
// Ticks the Road on to tick `at` of the walkout.
const toTick = (road: RoadState, at: number): RoadState => {
  const drill = road.drill;
  return drill === null ? road : roadTo(road, road.tick + (at - drill.tick));
};

describe("the walkout", () => {
  it("scores a pose on the beat, more for a change, most for a dance standing still, and costs a press off the beat", () => {
    let road = walkingOut();
    expect(road.phase).toBe(phase.walkout);
    road = toTick(road, beat);
    expect(pressOn(road, 0)).toBeNull();
    expect(road.drill?.score).toBe(60);
    // A second press on the same beat is off it.
    pressOn(road, 1);
    expect(road.drill?.score).toBe(50);
    road = toTick(road, beat * 2 + 1);
    stickOn(road, noStick);
    pressOn(road, 2);
    expect(road.drill?.score).toBe(50 + 120);
    road = toTick(road, beat * 3);
    pressOn(road, 2);
    expect(road.drill?.score).toBe(50 + 120 + 80);
    road = toTick(road, beat * 3 + 7);
    pressOn(road, 0);
    expect(road.drill?.misses).toBe(2);
    expect(road.drill?.code).toEqual([0, 2, 2]);
  });

  it("walks down while the stick is held, and starts the match at the ring with the style paid out", () => {
    let road = walkingOut();
    const momentum = road.momentum;
    const drill = road.drill;
    if (drill === null) throw new Error("no walkout");
    drill.score = 640;
    stickOn(road, 2);
    road = roadTo(road, road.tick + Math.ceil(ramp / walkPace));
    expect(road.phase).toBe(phase.match);
    expect(road.catwalk).toBe(640);
    expect(road.momentum).toBe(Math.min(1_000, momentum + 160));
  });

  it("ends after twenty seconds wherever the player stands, with nothing for no style", () => {
    let road = walkingOut();
    road = roadTo(road, road.tick + walkoutTicks);
    expect(road.phase).toBe(phase.match);
    expect(road.catwalk).toBe(0);
  });

  it("weighs a move by what came before and whether the player is walking", () => {
    const drill = startDrill(walkoutGym, 0);
    drill.cue = 2;
    expect(styleOf(drill, 2, noStick)).toBe(80);
    expect(styleOf(drill, 2, 2)).toBe(40);
    expect(styleOf(drill, 0, 2)).toBe(60);
  });
});

describe("the HUD's walkout and climbs", () => {
  it("shows the beat, the style toward CAT WALK and the way down", () => {
    const drill = startDrill(walkoutGym, 0);
    drill.tick = beat * 2;
    drill.score = 200;
    drill.at = ramp / 2;
    expect(walkoutClock(drill)).toContain(walkoutWords.title);
    const view = walkoutView(drill);
    expect(view.querySelectorAll(".beat.on")).toHaveLength(1);
    expect(view.textContent).toContain(walkoutWords.goal);
    drill.score = catwalkCool;
    expect(walkoutView(drill).textContent).toContain(walkoutWords.cool);
    const hud = createHud();
    hud.drill(drill, walkoutGym);
    expect(hud.root.textContent).toContain(walkoutWords.title);
    const climbing = startDrill(climbGym, 0);
    climbing.zone = 0;
    hud.drill(climbing, climbGym);
    expect(hud.root.textContent).toContain(climbWords[0]);
  });

  it("shows each climb: the way up or down, the chains' heave, and the checkmarks made, missed and to come", () => {
    const drill = startDrill(climbGym, 0);
    drill.zone = 0;
    drill.at = 100;
    expect(climbClock(drill)).toContain("1/3");
    expect(climbView(drill).textContent).toContain(climbWords[0]);
    drill.zone = 1;
    drill.cue = heaveTicks / 2;
    drill.at = summit + 10;
    expect(climbView(drill).querySelector(".heave i")).not.toBeNull();
    drill.zone = 2;
    drill.cueAt = 2;
    drill.code = [1, 0];
    const marks = climbView(drill).querySelectorAll(".checkmarks span");
    expect(marks).toHaveLength(6);
    expect(marks[0]?.className).toBe("made");
    expect(marks[1]?.className).toBe("miss");
    expect(marks[2]?.className).toBe("");
  });
});
