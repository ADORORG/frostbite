// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { battleDance, roadScene } from "../src/app-scene.ts";
import { idOf } from "../src/rules/fighters.ts";
import {
  answerTicks,
  callTicks,
  startBattle,
} from "../src/rules/road/battle.ts";
import { lipTick, playersLip, startBowl } from "../src/rules/road/bowl.ts";
import { startLesson } from "../src/rules/road/dance.ts";
import { classGym, runwayGym } from "../src/rules/road/practice.ts";
import { choose, startRoad } from "../src/rules/road/road.ts";
import { phase, type RoadState } from "../src/rules/road/types.ts";
import { walkDrill } from "../src/rules/road/walkout.ts";
import {
  battleRound,
  battleView,
  bowlView,
  parkCard,
  studioCard,
} from "../src/ui/practice.ts";
import { practiceWords } from "../src/ui/practice-words.ts";

// Practice on the page: the Dance Studio's card and the Hover Park's, the panels while a battle or a game is on, and the scene each
// practice puts on screen.

const onTheRoad = (): RoadState => {
  const road = startRoad(3);
  choose(road, idOf("freddy-frost"));
  return road;
};
const labels = (root: Element): string[] =>
  [...root.querySelectorAll("button")].map((made) => made.textContent ?? "");

describe("the practice cards", () => {
  it("offer the runway, a class, the next battle and the week's training at the studio, and a game or a ride at the bowl", () => {
    const road = onTheRoad();
    const pressed: string[] = [];
    const press = (what: string) => () => pressed.push(what);
    const card = studioCard(road, {
      back: press("back"),
      battle: press("battle"),
      danceClass: press("class"),
      runway: press("runway"),
      train: press("train"),
    });
    expect(labels(card)).toHaveLength(5);
    for (const button of card.querySelectorAll("button")) button.click();
    expect(pressed).toEqual(["runway", "class", "battle", "train", "back"]);
    road.battles = 7;
    const done = studioCard(road, {
      back: press("back"),
      battle: press("battle"),
      danceClass: press("class"),
      runway: press("runway"),
      train: null,
    });
    expect(labels(done)).toEqual([
      practiceWords.runway,
      practiceWords.danceClass,
      practiceWords.back,
    ]);
    const park = parkCard(road, press("play"), press("ride"), press("back"));
    expect(labels(park)[0]).toMatch(new RegExp(`^${practiceWords.game}`));
    road.bowl = 7;
    const beaten = parkCard(road, press("play"), press("ride"), press("back"));
    expect(labels(beaten)).toEqual([practiceWords.ride, practiceWords.back]);
    expect(beaten.textContent).toContain(practiceWords.allBeaten);
  });
});

describe("the practice panels", () => {
  it("show a battle's call, then its answer move by move, and the score to beat", () => {
    const drill = startBattle(1, 4);
    drill.tick = callTicks[1] ?? 0;
    expect(battleRound(drill.tick)).toMatchObject({
      calling: true,
      from: 0,
      round: 0,
    });
    const calling = battleView(drill, 0);
    expect(calling.textContent).toContain(practiceWords.watch);
    expect(calling.querySelectorAll(".code .now")).toHaveLength(2);
    drill.tick = answerTicks[1] ?? 0;
    drill.at = 1;
    const answering = battleView(drill, 0);
    expect(answering.textContent).toContain(practiceWords.answer);
    expect(answering.querySelectorAll(".code .done")).toHaveLength(1);
    expect(battleRound(answerTicks[10] ?? 0)).toMatchObject({
      calling: false,
      from: 9,
      round: 2,
    });
    expect(battleRound(99_999).round).toBe(2);
  });

  it("show a game's letters, whose lip it is, the trick to land, and the end", () => {
    const drill = startBowl(0, 2);
    const mine = [0, 1, 2, 3].find((lip) => playersLip(lip)) ?? 1;
    drill.at = mine;
    drill.tick = lipTick(mine);
    drill.cue = 2 * 4 + 1;
    expect(bowlView(drill, 0).textContent).toContain(practiceWords.landTrick);
    expect(bowlView(drill, 0).querySelector(".cue.on")).not.toBeNull();
    drill.cue = -1;
    expect(bowlView(drill, 0).textContent).toContain(practiceWords.setTrick);
    drill.at = 0;
    expect(bowlView(drill, 0).textContent).toContain(practiceWords.theyRide);
    drill.score = 5;
    expect(bowlView(drill, 0).textContent).toContain(practiceWords.won);
    drill.score = 0;
    drill.misses = 5;
    expect(bowlView(drill, 0).textContent).toContain(practiceWords.lost);
  });
});

describe("practice on screen", () => {
  it("puts each practice in its scene: the runway's walk, a class in the studio, a battle's face-off, and the bowl", () => {
    const road = onTheRoad();
    road.phase = phase.practice;
    road.drill = walkDrill(runwayGym);
    expect(roadScene(road, 0, 0)).toMatchObject({
      kind: "walkout",
      outdoors: true,
    });
    const lesson = walkDrill(classGym);
    startLesson(lesson, 5);
    road.drill = lesson;
    expect(roadScene(road, 0, 0)).toMatchObject({ dance: 5, kind: "studio" });
    road.drill = startBattle(2, 1);
    expect(roadScene(road, 0, 0)).toMatchObject({
      calling: true,
      dance: battleDance(2),
      kind: "studio",
    });
    road.drill = startBowl(1, 1);
    road.drill.code.push(40);
    expect(roadScene(road, 0, 0)).toMatchObject({
      kind: "bowl",
      lip: 0,
      log: 40,
    });
  });
});
