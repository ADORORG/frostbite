import { describe, expect, it } from "vitest";

import { type Coach, createCoach, isOver } from "../src/page/coach/coach.ts";
import { isHere, newsLine, speakerOf } from "../src/page/coach/news.ts";
import { remindTicks } from "../src/page/coach/onward.ts";
import {
  besideOf,
  createPressing,
  nagTicks,
} from "../src/page/coach/pressing.ts";
import { ticksPerSecond as second } from "../src/rules/constants.ts";
import { creations } from "../src/rules/create.ts";
import { familySpots, places } from "../src/rules/layout.ts";
import { lamps, things } from "../src/rules/things.ts";
import type { News, PlayState } from "../src/rules/types.ts";
import {
  arrowLines,
  healedLines,
  nextLines,
  threadLines,
} from "../src/script/onward.ts";
import { questPresses, sidePresses } from "../src/script/press.ts";
import {
  againLine,
  fireLine,
  firstLines,
  greetings,
  greyLines,
  newsLines,
  roomLines,
} from "../src/script/speech.ts";
import { at, led } from "./support/states.ts";

const news = (kind: string, detail = "", tick = 1): News =>
  ({ detail, kind, tick }) as News;
// Out in the grass, near nothing.
const nowhere = { x: -9_000, z: -25_000 };
const thingAt = (id: string) =>
  things.find((thing) => thing.id === id) ?? places.tree;

describe("what is said about news", () => {
  it("is in the words of whoever it is for, and nothing for what needs none", () => {
    const state = led({ threads: 1 });
    const said = (kind: string, detail = "", over: Partial<PlayState> = {}) =>
      newsLine(news(kind, detail), { ...state, ...over });
    expect(said("found", "zora")).toBe(greetings.zora);
    expect(said("found", "nobody")).toBeNull();
    expect(said("made", "nobody")).toBeNull();
    expect(
      creations.every(({ hero }) => said("made", hero)?.who === hero),
    ).toBe(true);
    expect(said("touch")).toBe(newsLines.touch);
    expect(said("touch", "again")).toBe(againLine);
    expect(said("greying", "1")).toBe(greyLines[0]);
    expect(said("greying", "2")).toBe(greyLines[1]);
    // Each thread says how many there are now; each snake after the first, that it feels better.
    expect(said("thread")).toBe(threadLines[0]);
    expect(said("thread", "", { threads: 6 })).toBe(threadLines[5]);
    expect(said("thread", "", { threads: 0 })).toBeNull();
    const healed = (many: number) => ({
      greys: state.greys.map((grey, k) => ({ ...grey, healed: k < many })),
    });
    expect(said("healed", "", healed(1))).toBe(newsLines.healed);
    expect(said("healed", "", healed(2))).toBe(healedLines[0]);
    // A fire lit, and not one put out, nor a fridge opened.
    const fire = things.findIndex(({ id }) => id === "firewest");
    const on = state.thingsOn.map((_, k) => k === fire);
    expect(said("thing", String(fire), { thingsOn: on })).toBe(fireLine);
    expect(said("thing", String(fire))).toBeNull();
    expect(said("thing", "0", { thingsOn: on })).toBeNull();
    expect(said("lamp", "0")).toBeNull();
  });

  it("is said only by those who are there", () => {
    const alone = led();
    expect(
      ["lead", "guide", "kai"].every((who) => isHere(alone, who as "kai")),
    ).toBe(true);
    expect(isHere(alone, "zora")).toBe(false);
    expect(isHere(alone, "sparky")).toBe(false);
    const together = led({ party: ["zora"], sparky: true });
    expect(isHere(together, "zora") && isHere(together, "sparky")).toBe(true);
    expect(speakerOf("lead", "zora", true)).toBe("zora");
    expect(speakerOf("guide", "zora", true)).toBe("sparky");
    expect(speakerOf("guide", "zora", false)).toBe("zora");
    expect(speakerOf("ali", "zora", false)).toBe("ali");
  });
});

describe("what to press", () => {
  const by = (point: { x: number; z: number }, over: Partial<PlayState> = {}) =>
    at(led(over), point);

  it("knows what the lead stands by, and that some things need no word", () => {
    expect(besideOf(led({ ...nowhere }))).toBeNull();
    expect(besideOf(by(places.tree))?.kind).toBe("tree");
    // Woken, the tree needs no more, until there is light enough to rise.
    expect(
      besideOf(by(places.tree, { deck: true, touchedTree: true })),
    ).toBeNull();
    expect(
      besideOf(by(places.tree, { deck: true, light: 9_999, touchedTree: true }))
        ?.kind,
    ).toBe("rise");
    expect(besideOf(by(places.lamp, { touchedTree: true }))?.kind).toBe("lamp");
    expect(besideOf(by(familySpots.zora))?.kind).toBe("zora");
    const fire = things.findIndex(({ id }) => id === "fireeast");
    const lit = led().thingsOn.map((_, k) => k === fire);
    const bowl = { x: 3_300, z: -8_600 };
    expect(besideOf(by(bowl))).toEqual({
      id: `fire${String(fire)}`,
      kind: "fire",
    });
    expect(besideOf(by(bowl, { thingsOn: lit }))).toBeNull();
    expect(besideOf(led({ x: 9_100, z: 5_950 }))?.kind).toBe("books");
    expect(besideOf(by(thingAt("couch")))?.kind).toBe("seat");
    expect(besideOf(by(thingAt("globe")))?.kind).toBe("thing");
    const lamp = lamps[2] ?? places.lamp;
    expect(besideOf(by(lamp))?.kind).toBe("light");
    expect(besideOf(by(lamp, { lamps: lamps.map(() => true) }))).toBeNull();
    const grown = {
      garden: [1, 0, 0],
      gardenAt: [0, -1, -1],
      party: ["zora" as const],
    };
    expect(
      besideOf(by({ x: 4_200, z: -9_800 }, { ...grown, tick: 900 }))?.kind,
    ).toBe("tend");
    expect(
      besideOf(by({ x: 7_800, z: -9_800 }, { ...grown, tick: 900 }))?.kind,
    ).toBe("plant");
  });

  it("is said on coming up to what the story waits for, again after nine seconds there, and then less and less often", () => {
    const pressing = createPressing();
    const near = (tick: number) => ({ ...by(places.tree), tick });
    const line = (tick: number, free = true) =>
      pressing.next(near(tick), free)?.line ?? null;
    // Only once they have come up to it, and only when they may speak.
    expect(line(100)).toBeNull();
    expect(line(110, false)).toBeNull();
    expect(line(110)).toBe(questPresses.tree.first);
    expect(line(111)).toBeNull();
    expect(line(110 + nagTicks - 1)).toBeNull();
    const again = 110 + nagTicks;
    expect(line(again)).toBe(questPresses.tree.still);
    expect(line(again + nagTicks)).toBeNull();
    expect(line(again + nagTicks * 2)).toBe(questPresses.tree.still);
    // Left and come back to a while later, it is spoken of again; at once, it is not.
    const gone = again + nagTicks * 2 + 1;
    pressing.next({ ...led(nowhere), tick: gone }, true);
    expect(line(gone + 1)).toBeNull();
    expect(line(gone + 20)).toBeNull();
    expect(line(gone + second * 26)).toBe(questPresses.tree.first);
  });

  it("is said of each kind of thing in the house once, and in a few words of the next scroll", () => {
    const pressing = createPressing();
    let tick = 0;
    const visit = (state: PlayState) => {
      pressing.next({ ...led(nowhere), tick: (tick += 200) }, true);
      pressing.next({ ...state, tick: (tick += 200) }, true);
      return (
        pressing.next({ ...state, tick: (tick += 20) }, true)?.line ?? null
      );
    };
    expect(visit(by(thingAt("globe")))).toBe(sidePresses.thing.first);
    expect(visit(by(thingAt("drum")))).toBeNull();
    const seen = led({ cluesSeen: led().cluesSeen.map(() => true) });
    const clue = (x: number, z: number) => ({
      ...seen,
      clueAt: seen.clueAt.map(() => 0),
      x,
      z,
    });
    expect(visit(clue(-2_000, 7_400))).toBe(sidePresses.clue.first);
    pressing.clear();
    expect(visit(by(thingAt("drum")))).toBe(sidePresses.thing.first);
  });
});

// Asks a coach at a tick, nobody speaking (or somebody, who may be broken in on, or not).
const asking =
  (coach: Coach, base: Partial<PlayState> = {}) =>
  (
    tick: number,
    over: Partial<PlayState> = {},
    { idle = true, quiet = true, sat = null, tugging = false } = {} as {
      idle?: boolean;
      quiet?: boolean;
      sat?: "seat" | "swing" | null;
      tugging?: boolean;
    },
  ) =>
    coach.next(
      led({ spark: 60, ...nowhere, ...base, ...over, tick }),
      tugging,
      sat,
      {
        idle,
        quiet,
      },
    );

describe("what to do next", () => {
  it("begins with how to walk, then says what comes next as soon as the last thing is done", () => {
    const ask = asking(createCoach());
    expect(ask(1)?.line).toBe(firstLines.start);
    // Not over the first words, and not before a breath has gone by.
    expect(ask(5, {}, { idle: false, quiet: false })).toBeNull();
    expect(ask(30)?.line).toBe(nextLines.kai.tree);
    expect(ask(40)).toBeNull();
    const touched = { touchedTree: true };
    expect(ask(60, { ...touched, news: news("touch", "", 60) })).toMatchObject({
      breaksIn: true,
      line: newsLines.touch,
    });
    ask(61, touched, { idle: false, quiet: false });
    expect(ask(90, touched)?.line).toBe(nextLines.kai.lamp);
    // Whoever is lost, one after another: Mama, then Daddy.
    const found = { ...touched, sparky: true };
    ask(100, found);
    expect(ask(120, found)?.line).toBe(nextLines.kai.heerah);
    const mama = { ...found, party: ["heerah" as const] };
    ask(140, mama);
    expect(ask(160, mama)?.line).toBe(nextLines.kai.ali);
    // A new run begins again from the beginning.
    expect(ask(1)?.line).toBe(firstLines.start);
    ask(10);
    expect(ask(30)?.line).toBe(nextLines.kai.tree);
  });

  it("says what to press before what comes next only beside what the story waits for", () => {
    const beside = asking(createCoach(), at(led(), places.tree));
    beside(1);
    beside(20);
    expect(beside(40)?.line).toBe(questPresses.tree.first);
    const elsewhere = asking(createCoach(), at(led(), thingAt("globe")));
    elsewhere(1);
    elsewhere(20);
    expect(elsewhere(40)?.line).toBe(nextLines.kai.tree);
    expect(elsewhere(80)?.line).toBe(sidePresses.thing.first);
  });

  it("points the way when the arrows are laid, and says it again, one way and the other, less and less often", () => {
    const ask = asking(createCoach(), { sparky: true, touchedTree: true });
    const tug = { tugging: true };
    ask(1);
    ask(20);
    expect(ask(40)?.line).toBe(nextLines.kai.heerah);
    expect(ask(300, {}, tug)?.line).toBe(arrowLines.heerah);
    expect(
      ask(300 + remindTicks - 1, {}, { ...tug, idle: false, quiet: false }),
    ).toBeNull();
    expect(ask(300 + remindTicks, {}, tug)?.line).toBe(nextLines.kai.heerah);
    expect(ask(300 + remindTicks * 2, {}, { ...tug, quiet: false })).toBeNull();
    // The first snake is spoken of once; after that the threads are counted.
    const party = ["heerah", "ali", "zora"] as const;
    ask(5_000, { party });
    expect(ask(5_020, { party })?.line).toBe(nextLines.kai.grey);
    expect(ask(5_400, { party }, tug)?.line).toBe(arrowLines.grey);
  });

  it("lets somebody sat down rest, with a word on how to get up", () => {
    const ask = asking(createCoach());
    ask(1);
    expect(ask(40, {}, { sat: "swing" })?.line).toBe(firstLines.swing);
    expect(ask(50, {}, { sat: "swing" })).toBeNull();
    expect(ask(60, {}, { idle: false, sat: "seat" })).toBeNull();
    expect(ask(70, {}, { sat: "seat" })?.line).toBe(firstLines.seat);
  });

  it("has a word about each room walked into, when there is nothing better to say", () => {
    const ask = asking(createCoach());
    ask(1);
    ask(20);
    ask(40);
    ask(second * 10, { x: 0 });
    ask(second * 11, { x: 2_000 });
    const said = ask(second * 14, { x: 2_100 });
    expect(said).toMatchObject({ light: true, line: roomLines.meadow });
    expect(ask(second * 15, { x: 2_200 })).toBeNull();
  });

  it("puts away what it said to press once that is left or done", () => {
    const beside = at(led(), places.tree);
    expect(isOver(beside, "press:tree")).toBe(false);
    expect(isOver(led(nowhere), "press:tree")).toBe(true);
    expect(isOver(led(nowhere), "next:tree")).toBe(false);
  });
});
