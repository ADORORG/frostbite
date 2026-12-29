import { describe, expect, it } from "vitest";

import { createTips, hiddenNear } from "../src/page/coach/tips.ts";
import { stepSaying } from "../src/page/coach/steps.ts";
import { clues } from "../src/rules/collect.ts";
import {
  breathInTicks,
  handKeys,
  ticksPerSecond as second,
} from "../src/rules/constants.ts";
import { greyAt, greyHomes } from "../src/rules/greys.ts";
import { huddleSkill } from "../src/rules/growth.ts";
import { beginMoment } from "../src/rules/moment.ts";
import type { News, PlayState } from "../src/rules/types.ts";
import * as onward from "../src/script/onward.ts";
import { questPresses, sidePresses } from "../src/script/press.ts";
import * as speech from "../src/script/speech.ts";
import type { Line } from "../src/script/speech.ts";
import * as steps from "../src/script/steps.ts";
import { handTips, sideTips, visionTips } from "../src/script/tips.ts";
import { led } from "./support/states.ts";

const nowhere = { x: -9_000, z: -25_000 };

describe("help with the hands", () => {
  const long = second * 30;
  const calm: Partial<PlayState> = { ...nowhere, spark: 60 };

  it("says how to walk to somebody who has not, again and again, and stops once they have", () => {
    const tips = createTips();
    const next = (tick: number, x = 0) =>
      tips.next(led({ ...calm, tick, x: nowhere.x + x }), 0)?.line ?? null;
    expect(next(second * 5)).toBeNull();
    expect(next(second * 10)).toBe(handTips.walk);
    expect(next(second * 12)).toBeNull();
    expect(next(second * 24)).toBe(handTips.walk);
    next(second * 25, 800);
    expect(next(second * 60, 800)).toBeNull();
    // Nothing is said over anybody.
    tips.clear();
    expect(tips.next(led({ ...calm, tick: second * 20 }), -1)).toBeNull();
  });

  it("says how to run once they have walked a good way and never run", () => {
    const walk = (hurrying: boolean) => {
      const tips = createTips();
      const said = [];
      for (let k = 0; k < 14; k += 1)
        said.push(
          tips.next(
            led({
              ...calm,
              hurrying,
              moving: 4,
              tick: 30 + k * 20,
              x: nowhere.x + k * 1_000,
            }),
            second * 3,
          )?.line,
        );
      return said;
    };
    expect(walk(false)).toContain(handTips.run);
    expect(walk(true)).not.toContain(handTips.run);
  });

  it("says how to get a low spark back, once for each time it runs low", () => {
    const tips = createTips();
    const next = (spark: number, tick: number) =>
      tips.next(led({ ...calm, spark, tick }), 0)?.line ?? null;
    expect(next(20, 30)).toBe(handTips.dim);
    expect(next(20, 60)).toBeNull();
    expect(next(50, 90)).toBeNull();
    expect(next(20, 120)).toBe(handTips.dim);
  });

  it("says when Savage Vision would show something, a snake before a scroll, once a room and never two in a breath", () => {
    const clue = clues.find(({ zone }) => zone === "kitchen")?.spots[0];
    if (clue === undefined) throw new Error("no clue in the kitchen");
    const blind = led({ ...calm, ...clue, touchedTree: true });
    const healed = blind.greys.map((grey) => ({ ...grey, seen: true }));
    const state = {
      ...blind,
      clueAt: blind.clueAt.map(() => 0),
      greys: healed,
    };
    expect(hiddenNear(state)).toBe("clue");
    expect(
      hiddenNear({ ...state, cluesSeen: state.cluesSeen.map(() => true) }),
    ).toBeNull();
    expect(hiddenNear(led({ ...nowhere, touchedTree: true }))).toBeNull();
    // A snake in the same room comes first.
    const snakes = greyHomes.map((home, index) => {
      const grey = blind.greys[index];
      return grey === undefined
        ? null
        : hiddenNear(
            led({ ...greyAt(home, grey.spot, grey.phase, 0), tick: 0 }),
          );
    });
    expect(snakes.every((near) => near === "grey")).toBe(true);
    const tips = createTips();
    const next = (over: Partial<PlayState>, tick: number) =>
      tips.next({ ...state, ...over, tick }, 0)?.line ?? null;
    // Not before the tree has given it, nor while it rests.
    expect(next({ touchedTree: false }, 30)).toBeNull();
    expect(next({ visionReady: 100 }, 60)).toBeNull();
    expect(next({}, 120)).toBe(visionTips.clue);
    expect(next({}, 150)).toBeNull();
  });

  it("says when there is light enough for the tree, and what else is worth doing when all is quiet", () => {
    const tips = createTips();
    const base = { ...calm, sparky: true, touchedTree: true };
    const next = (over: Partial<PlayState>, tick: number, quiet = long) =>
      tips.next(led({ ...base, ...over, tick }), quiet)?.line ?? null;
    // (They have set off, so nobody need tell them how to walk.)
    next({ light: 0, x: nowhere.x + 900 }, 20, 0);
    expect(next({ light: 9_999 }, 30)).toBe(handTips.rise);
    expect(next({ light: 9_999 }, 60)).toBe(sideTips.pancakes);
    expect(next({}, 90, 10)).toBeNull();
    expect(next({}, second * 50)).toBe(handTips.jump);
    const party = ["zora", "ali", "heerah"] as const;
    const said = new Set<Line | null>();
    const all: Partial<PlayState> = {
      drawer: true,
      party,
      pancakes: true,
      spark: 30,
      tower: true,
    };
    for (let k = 0; k < 14; k += 1) said.add(next(all, second * (60 + k)));
    for (const kind of [
      "mirror",
      "deck",
      "hologram",
      "release",
      "plant",
      "masterpiece",
      "song",
      "relics",
    ] as const)
      expect(said).toContain(sideTips[kind]);
    expect(said).toContain(handTips.practise);
    expect(said).not.toContain(sideTips.tower);
    // A tower still down, a drawer still shut, seeds that have come up.
    const more = createTips();
    const later = second * 100;
    const grown = {
      deck: true,
      garden: [1, 0, 0],
      gardenAt: [0, -1, -1],
      pancakes: true,
      party,
      relicsTaken: [true],
    };
    more.next(led({ ...calm, tick: 5, x: nowhere.x + 900 }), 0);
    const heard = Array.from(
      { length: 8 },
      (_, k) =>
        more.next(led({ ...base, ...grown, tick: later + k }), long)?.line,
    );
    for (const kind of ["tend", "tower", "drawer"] as const)
      expect(heard).toContain(sideTips[kind]);
  });
});

describe("what to do in a challenge", () => {
  const news = (kind: string, tick: number): News =>
    ({ detail: "", kind, tick }) as News;
  const said = (state: PlayState) => stepSaying(state)?.line;

  it("says when to press on the first beat, which hand-key on the rest, and another way after a miss", () => {
    expect(stepSaying(led())).toBeNull();
    const forging = beginMoment(led({ tick: 90 }), "forge");
    const { moment } = forging;
    if (moment === null) throw new Error("no moment");
    expect(said(forging)).toBe(steps.beatSteps.first);
    const comb = { ...forging, moment: { ...moment, step: 1 } };
    expect(said(comb)).toBe(steps.keySteps[handKeys.indexOf("comb")]);
    expect(said({ ...comb, news: news("beat-miss", 95) })).toBe(
      steps.beatSteps.missed,
    );
    // Somebody who has landed a few knows how a beat goes.
    expect(said({ ...forging, beatsPerfect: 6 })).toBe(steps.keySteps[0]);
  });

  it("counts a breath in while it is held, says when to let go, and that the breath out needs nothing", () => {
    const breath = beginMoment(led({ tick: 90 }), "practice", 6);
    const { moment } = breath;
    if (moment === null) throw new Error("no moment");
    expect(said(breath)).toBe(steps.breathSteps.in);
    const held = (ticks: number) =>
      said({ ...breath, moment: { ...moment, holding: 90 }, tick: 90 + ticks });
    expect(held(0)).toBe(steps.countSteps[0]);
    expect(held(second)).toBe(steps.countSteps[1]);
    expect(held(second * 3)).toBe(steps.countSteps[3]);
    expect(held(breathInTicks - 15)).toBe(steps.breathSteps.letGo);
    expect(said({ ...breath, moment: { ...moment, exhaleUntil: 400 } })).toBe(
      steps.breathSteps.out,
    );
    expect(said({ ...breath, news: news("breath-miss", 120) })).toBe(
      steps.breathSteps.missed,
    );
  });

  it("says what a choice is about, and what a lean, a huddle and a look in the mirror ask for", () => {
    expect(said(beginMoment(led(), "grey", 2))).toBe(steps.chooseSteps.snake);
    const zora = beginMoment(led({ tick: 9 }), "zora");
    if (zora.moment === null) throw new Error("no moment");
    const asked = { ...zora, moment: { ...zora.moment, step: 2 } };
    expect(said(asked)).toBe(steps.chooseSteps.family);
    expect(said({ ...asked, news: news("tricked", 12) })).toBe(
      steps.chooseSteps.tricked,
    );
    expect(said(beginMoment(led(), "finale"))).toBe(steps.chooseSteps.giant);
    expect(said(beginMoment(led(), "ali"))).toBe(steps.leanStep);
    expect(
      said(beginMoment(led({ party: ["zora"] }), "practice", huddleSkill)),
    ).toBe(steps.huddleStep);
    const mirror = beginMoment(led(), "mirror", 0);
    if (mirror.moment === null) throw new Error("no moment");
    expect(said({ ...mirror, moment: { ...mirror.moment, step: 1 } })).toBe(
      steps.centreStep,
    );
  });
});

// Every line there is, wherever it is kept.
function linesIn(value: unknown): Line[] {
  if (typeof value !== "object" || value === null) return [];
  if ("words" in value && "mood" in value) return [value as Line];
  return Object.values(value).flatMap(linesIn);
}

describe("every line the family says", () => {
  const lines = [
    onward,
    speech,
    steps,
    questPresses,
    sidePresses,
    handTips,
    sideTips,
    visionTips,
  ].flatMap(linesIn);

  it("has words for thumbs wherever it names a key, and never tells a thumb to press one", () => {
    expect(lines.length).toBeGreaterThan(120);
    for (const { own, touch, words } of lines) {
      const keys = [...words.matchAll(/\[([^\]]+)\]/gu)].map(([, key]) => key);
      if (keys.length > 0) expect(touch, words).toBeDefined();
      if (touch !== undefined)
        expect(touch).not.toMatch(
          /\[(?:E|Q|\d|Space|Shift|arrow keys)\]|[Pp]ress \[/u,
        );
      expect(own?.words ?? "").not.toMatch(/\[/u);
    }
  });

  it("is short enough to read before it goes", () => {
    for (const { own, touch, words } of lines)
      for (const text of [words, touch ?? "", own?.words ?? ""])
        expect(text.split(" ").length, text).toBeLessThanOrEqual(20);
  });
});
