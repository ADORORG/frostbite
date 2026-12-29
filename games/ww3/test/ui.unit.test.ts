// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { roster } from "../src/roster/index.ts";
import { idOf } from "../src/rules/fighters.ts";
import { createMatch } from "../src/rules/match/create.ts";
import {
  event,
  item,
  matchKind,
  mode,
  news,
  stip,
} from "../src/rules/match/types.ts";
import { studio } from "../src/rules/road/dance.ts";
import { startDrill } from "../src/rules/road/drills.ts";
import { choose, startRoad } from "../src/rules/road/road.ts";
import { gearPrices, homePrices, shopping } from "../src/rules/road/shop.ts";
import { phase, type RoadState } from "../src/rules/road/types.ts";
import { createHud } from "../src/ui/hud.ts";
import { roadCard } from "../src/ui/road.ts";
import { createPicker } from "../src/ui/select.ts";
import { lessonLines, shopCard } from "../src/ui/shop.ts";
import { words } from "../src/ui/words.ts";

// The page's panels built on their own and pressed: the HUD over every drill and every call-out, the select screen with the Legends
// locked, the high street's stores at every tier, and the Road's card for every phase.

const labels = (root: Element): string[] =>
  [...root.querySelectorAll("button")].map((made) => made.textContent ?? "");
const onTheRoad = (): RoadState => {
  const road = startRoad(31);
  choose(road, idOf("sia-stables"));
  return road;
};

describe("the HUD", () => {
  it("shows each gym's task, with its cue open and shut", () => {
    const hud = createHud();
    for (const gym of [0, 1, 2, studio]) {
      const drill = startDrill(gym, 4);
      hud.drill(drill, gym);
      drill.tick = drill.cueAt + 1;
      drill.at = 1;
      hud.drill(drill, gym);
      drill.cue = -1;
      drill.tick = drill.cueAt + 200;
      hud.drill(drill, gym);
      expect(hud.root.querySelector(".drill")?.textContent).not.toBe("");
    }
    hud.clear();
    expect(hud.root.querySelector(".clock")?.textContent).toBe("");
  });

  it("calls out every moment, and shows the plates, the clock and what the player holds", () => {
    const hud = createHud();
    const match = createMatch(
      {
        entrants: ["freddy-frost", "brotha-bynance", "sia-stables"].map(
          (name, at) => ({
            cpu: at > 0,
            fighter: idOf(name),
            level: 0,
            team: at,
          }),
        ),
        kind: matchKind.triple,
        stip: stip.none,
      },
      8,
    );
    const said = new Set<string>();
    const codes = [
      ...Object.values(event).filter((code) => code < event.used),
      ...Object.values(item).flatMap((kind) => [
        event.used + kind,
        event.grabbed + kind,
      ]),
      ...Object.values(news).map((headline) => event.news + headline),
      99,
    ];
    for (const code of codes) {
      hud.callout([code * 16 + 1], match);
      said.add(hud.root.querySelector(".callout")?.textContent ?? "");
    }
    expect(said.size).toBeGreaterThan(25);
    const [you, rival] = match.wrestlers;
    if (you === undefined || rival === undefined)
      throw new Error("no wrestlers");
    you.item = item.diamond;
    you.momentum = 1_000;
    rival.mode = mode.out;
    for (let tick = 0; tick < 70; tick += 1) {
      match.tick = tick * 30;
      hud.match(match);
    }
    expect(hud.root.querySelector(".holding")?.textContent).toContain(
      words.holding,
    );
    expect(hud.root.querySelector(".plate.ready")).not.toBeNull();
    expect(hud.root.querySelector(".plate.out")).not.toBeNull();
    expect(hud.root.querySelector(".clock")?.textContent).toBe("1:09");
    you.item = -1;
    hud.match(match);
    expect(hud.root.querySelector(".holding")?.textContent).toBe("");
  });
});

describe("the select screen", () => {
  it("walks the towns and the wrestlers, keeps the Legends locked, and goes to the gate or back", () => {
    const calls: string[] = [];
    const legend = roster.find((w) => w.fighter.tier === "legend");
    if (legend === undefined) throw new Error("no Legend");
    const picker = createPicker({
      bling: () => 2,
      onBack: () => calls.push("back"),
      onBrowse: (index) => calls.push(`browse ${String(index)}`),
      onFate: () => calls.push("fate"),
      onPick: (index) => calls.push(`pick ${String(index)}`),
      start: legend.fighter.index,
      title: words.road,
      unlocked: (w) => w.fighter.tier !== "legend",
    });
    expect(picker.root.textContent).toContain(words.locked);
    picker.key("enter");
    expect(calls.filter((call) => call.startsWith("pick"))).toEqual([]);
    for (const key of ["left", "right", "right", "down", "up", "up", "nothing"])
      picker.key(key);
    picker.root.querySelectorAll<HTMLButtonElement>(".tab")[1]?.click();
    picker.root.querySelectorAll<HTMLButtonElement>(".name")[2]?.click();
    picker.key("enter");
    picker.root.querySelector<HTMLButtonElement>(".fate")?.click();
    picker.key("back");
    expect(calls).toContain("fate");
    expect(calls).toContain("back");
    expect(calls.some((call) => call.startsWith("pick"))).toBe(true);
    expect(picker.current()).toBeGreaterThanOrEqual(0);
  });
});

describe("the high street", () => {
  it("sells the next tier at each store, says when an errand is done, and when there is nothing more", () => {
    const road = onTheRoad();
    const chosen: number[] = [];
    const visited: number[] = [];
    for (let store = 0; store < 6; store += 1) {
      const card = shopCard(
        road,
        store,
        (choice) => chosen.push(choice),
        (where) => visited.push(where),
      );
      card.querySelector<HTMLButtonElement>(".choice")?.click();
      card.querySelector<HTMLButtonElement>(".tab")?.click();
      card.querySelector<HTMLButtonElement>(".primary")?.click();
    }
    expect(chosen).toContain(shopping.leave);
    expect(visited).toContain(0);
    road.errands = 7;
    road.gear = gearPrices.length;
    road.home = homePrices.length;
    const texts = [0, 2, 4].map((store) =>
      labels(
        shopCard(
          road,
          store,
          () => undefined,
          () => undefined,
        ),
      ).join(" "),
    );
    expect(texts[0]).toMatch(/done/i);
    expect(texts[1]).toMatch(/nothing more|sold out|maxed/i);
    road.dun = 0;
    road.gear = 0;
    expect(
      shopCard(
        road,
        2,
        () => undefined,
        () => undefined,
      ).querySelector<HTMLButtonElement>(".choice")?.disabled,
    ).toBe(true);
  });

  it("says what a lesson taught, and when a dance is mastered", () => {
    const road = onTheRoad();
    expect(lessonLines(road)).toEqual([]);
    road.drill = startDrill(studio, 3);
    road.moves = [(5 << 2) | 1];
    expect(lessonLines(road)).toHaveLength(2);
    road.moves = [(5 << 2) | 3];
    expect(lessonLines(road)).toHaveLength(3);
  });
});

describe("the Road's card", () => {
  it("has a card for every phase but the select screen and a live match", () => {
    const road = onTheRoad();
    const cards = { choose: () => undefined, store: 1, visit: () => undefined };
    for (const now of Object.values(phase)) {
      road.phase = now;
      const made = roadCard(road, cards);
      if (
        now === phase.select ||
        now === phase.match ||
        now === phase.drill ||
        now === phase.meditate ||
        now === phase.climb ||
        now === phase.practice ||
        now === phase.walkout
      )
        continue;
      expect(made?.classList.contains("low")).toBe(true);
    }
    road.phase = phase.result;
    road.last = null;
    expect(roadCard(road, cards)?.textContent).toContain(words.week(1));
    road.week = 3;
    road.phase = phase.story;
    expect(roadCard(road, cards)?.textContent).toContain(words.week(3));
  });
});
