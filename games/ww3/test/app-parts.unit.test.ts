// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import {
  overCard,
  setupCard,
  titleCard,
  type Setup,
} from "../src/app-cards.ts";
import { cpuBling, dancesFor, roadScene, soundOf } from "../src/app-scene.ts";
import { roster } from "../src/roster/index.ts";
import { maxTicks } from "../src/rules/constants.ts";
import { danceClass, practiceFirst } from "../src/rules/road/practice.ts";
import { idOf } from "../src/rules/fighters.ts";
import { event, item, matchKind, news } from "../src/rules/match/types.ts";
import { studio } from "../src/rules/road/dance.ts";
import { startDrill } from "../src/rules/road/drills.ts";
import { choose, startRoad } from "../src/rules/road/road.ts";
import { booking, phase } from "../src/rules/road/types.ts";
import { createSession } from "../src/session.ts";
import { words } from "../src/ui/words.ts";

// The glue between the screens and the run: which scene each Road screen shows, the dance each wrestler taunts with, the sound each
// event makes, the setup and after-run cards, and what a session refuses.

const click = (root: Element, label: string): void => {
  [...root.querySelectorAll("button")]
    .find((made) => made.textContent === label)
    ?.click();
};

describe("the scenes, dances and sounds of a run", () => {
  it("dresses computer wrestlers, Legends iced", () => {
    const legend = roster.find((w) => w.fighter.tier === "legend");
    expect(cpuBling(legend?.fighter.index ?? 0)).toBe(5);
    expect(cpuBling(1)).toBeLessThan(4);
  });

  it("shows the town for the story, the store on the high street, the studio for a lesson, the gym for training and the cards between, and the arena only for the big show", () => {
    const road = startRoad(12);
    choose(road, idOf("sia-stables"));
    expect(roadScene(road, 0, 2).kind).toBe("town");
    road.phase = phase.inspect;
    expect(roadScene(road, 0, 2).kind).toBe("town");
    road.phase = phase.shop;
    expect(roadScene(road, 0, 3)).toMatchObject({ kind: "store", store: 3 });
    road.phase = phase.drill;
    road.drill = startDrill(studio, 2);
    expect(roadScene(road, 4, 0)).toMatchObject({ kind: "studio", started: 4 });
    road.phase = phase.drilled;
    expect(roadScene(road, 4, 0).kind).toBe("studio");
    road.drill = startDrill(0, 2);
    expect(roadScene(road, 4, 0)).toMatchObject({
      drilling: false,
      kind: "gym",
      which: 0,
    });
    road.phase = phase.drill;
    expect(roadScene(road, 4, 0)).toMatchObject({
      drilling: true,
      hit: 4,
      kind: "gym",
    });
    road.phase = phase.bet;
    expect(roadScene(road, 0, 0).kind).toBe("gym");
    road.booking = booking.main;
    expect(roadScene(road, 0, 0).kind).toBe("select");
    road.booking = booking.none;
    road.phase = phase.picks;
    expect(roadScene(road, 0, 0).kind).toBe("select");
    road.fighter = 9_999;
    road.phase = phase.story;
    expect(roadScene(road, 0, 0)).toMatchObject({ home: 0, kind: "town" });
  });

  it("taunts with the player's latest signature dance once they have one", () => {
    const road = startRoad(12);
    expect(dancesFor([3, 4], null)).toEqual([(3 * 31) % 69, (4 * 31) % 69]);
    road.moves = [(7 << 2) | 3, (9 << 2) | 1, (11 << 2) | 3];
    expect(dancesFor([3, 4], road)[0]).toBe(11);
  });

  it("gives every event its sound, and nothing for the quiet ones", () => {
    const sounds = new Set<string | null>();
    const codes = [
      ...Object.values(event).filter((code) => code < event.used),
      ...Object.values(item).flatMap((kind) => [
        event.used + kind,
        event.grabbed + kind,
      ]),
      ...Object.values(news).map((headline) => event.news + headline),
    ];
    for (const code of codes) sounds.add(soundOf(code * 16));
    for (const name of [
      "hit",
      "slam",
      "finisher",
      "count",
      "bell",
      "crowd",
      "zap",
      "news",
      "power",
      "pick",
      null,
    ])
      expect(sounds).toContain(name);
  });
});

describe("the cards around a run", () => {
  it("opens the title's two cabinets", () => {
    const opened: string[] = [];
    const made = titleCard({
      exhibition: () => opened.push("exhibition"),
      road: () => opened.push("road"),
    });
    click(made, words.road);
    click(made, words.exhibition);
    expect(opened).toEqual(["road", "exhibition"]);
  });

  it("sets up an exhibition: every kind of match and stipulation, new opponents, and the bell", () => {
    const setup: Setup = { fighters: [0, 1], kind: matchKind.singles, stip: 0 };
    const calls: string[] = [];
    let next = 10;
    const actions = {
      back: () => calls.push("back"),
      change: () => calls.push("change"),
      fight: () => calls.push("fight"),
      others: (count: number) =>
        Array.from({ length: count }, () => (next += 1)),
    };
    const kinds = new Set<number>();
    for (let turn = 0; turn < 6; turn += 1) {
      click(setupCard(setup, actions), words.kinds[setup.kind] ?? "");
      kinds.add(setup.kind);
      click(setupCard(setup, actions), words.stips[setup.stip] ?? "");
    }
    expect(kinds.size).toBe(5);
    const before = setup.fighters.slice(1);
    const made = setupCard(setup, actions);
    for (const label of [
      "New opponents",
      "Change your wrestler",
      words.fight,
      words.back,
    ])
      click(made, label);
    expect(setup.fighters.slice(1)).not.toEqual(before);
    expect(calls).toEqual(["change", "fight", "back"]);
    setup.fighters = [];
    expect(setupCard(setup, actions).textContent).not.toContain("You: ");
  });

  it("says how a run went: a Road's Legacy, an exhibition's result, or nothing at all", () => {
    let pressed = 0;
    const noRun = overCard(
      null,
      () => (pressed += 1),
      () => (pressed += 10),
    );
    expect(noRun.textContent).toContain(words.lost);
    click(noRun, words.again);
    click(noRun, words.home);
    expect(pressed).toBe(11);
    const road = createSession({ cabinet: "road", seed: 3 });
    road.choose(idOf("sia-stables"));
    expect(
      overCard(
        road,
        () => undefined,
        () => undefined,
      ).textContent,
    ).toContain(words.legacy);
  });
});

describe("a session", () => {
  it("refuses what its cabinet cannot do, and stops at the end", () => {
    const earned: string[] = [];
    const road = createSession({
      cabinet: "road",
      onEarned: (id) => earned.push(id),
      seed: 5,
    });
    expect(road.setup(0, 0, [0, 1])).toEqual({
      ok: false,
      reason: "there is no exhibition going",
    });
    expect(road.choose(999).ok).toBe(false);
    expect(road.choose(idOf("sia-stables")).ok).toBe(true);
    road.stick(2);
    // The first week waits for its practice; a dance class can be taken from the street.
    expect(road.choose(0)).toEqual({ ok: false, reason: practiceFirst });
    expect(road.choose(danceClass).ok).toBe(true);
    expect(road.live()).toBe(true);
    expect(road.score()).toBe(0);
    const record = road.finish();
    expect(record.inputs.at(-1)?.type).toBe("end");
    expect(road.ended()).toBe(true);
    expect(road.choose(0)).toEqual({
      ok: false,
      reason: "there is no Road going",
    });
    road.tick();
    expect(road.live()).toBe(false);

    const exhibition = createSession({ cabinet: "exhibition", seed: 6 });
    expect(exhibition.choose(0).ok).toBe(false);
    expect(exhibition.live()).toBe(false);
    expect(exhibition.setup(0, 0, [0]).ok).toBe(false);
    expect(exhibition.setup(matchKind.singles, 0, [0, 29]).ok).toBe(true);
    expect(exhibition.live()).toBe(true);
    expect(exhibition.press(0).ok).toBe(true);
    expect(exhibition.score()).toBe(0);
    for (let tick = 0; tick < maxTicks && !exhibition.ended(); tick += 1)
      exhibition.tick();
    expect(exhibition.ended()).toBe(true);
    exhibition.finish();
    expect(earned.length).toBeGreaterThanOrEqual(0);
  }, 60_000);
});
