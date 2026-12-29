// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";

import { soundOf, wordsOf } from "../src/feedback.ts";
import { createFlyers } from "../src/page/flyers.ts";
import { newsOf } from "../src/page/news.ts";
import { questOf } from "../src/page/quest.ts";
import { countsOf, honorOf, purseOf, takings } from "../src/page/tally.ts";
import { makeBunch } from "../src/rules/bananas.ts";
import { crossingBraziers } from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { resultOf } from "../src/screen/result.ts";
import { steps, toasts } from "../src/script/lines.ts";
import { byId, loadPage } from "./support/dom.ts";

// The banana bunch and the satchel on the page: the news and its sounds, the quest's count of bananas, what they bring in, the coins
// flying to the backpack, and the card.

const ready: PlayState = {
  ...startRun(5),
  eggs: 0b011,
  lit: crossingBraziers,
  read: 0b111,
  tick: 900,
};
const blasted = (count: number, from = ready): PlayState => ({
  ...from,
  bananas: makeBunch(0).map((banana, index) =>
    index < count ? { ...banana, gone: 800 } : banana,
  ),
});
beforeEach(() => {
  loadPage();
});

describe("the banana bunch on the page", () => {
  it("tells of each banana sent flying with a squeak, and of the whole bunch with a toast", () => {
    const some = newsOf(blasted(2), blasted(5));
    expect(some).toContainEqual({ kind: "banana" });
    expect(some).not.toContainEqual({ kind: "bunch" });
    expect(newsOf(blasted(15), blasted(16))).toContainEqual({ kind: "bunch" });
    expect(soundOf({ kind: "banana" })).toBe("banana");
    expect(wordsOf({ kind: "banana" })).toEqual({});
    expect(soundOf({ kind: "bunch" })).toBe("coins");
    expect(wordsOf({ kind: "bunch" })).toEqual({ toast: toasts.bunch });
  });

  it("counts the bananas in the quest once they are out", () => {
    expect(questOf(ready).steps.map((step) => step.text)).not.toContainEqual(
      expect.stringContaining(steps.bananas),
    );
    expect(questOf(blasted(4)).steps.map((step) => step.text)).toContain(
      `${steps.bananas} (4/16)`,
    );
  });

  it("brings in honor and $DUN for each, and shows on the card", () => {
    const before = countsOf(blasted(0));
    const after = countsOf(blasted(2));
    expect(purseOf(after) - purseOf(before)).toBe(10);
    expect(honorOf(after) - honorOf(before)).toBe(20);
    expect(takings(before, after)).toHaveLength(4);
    const card = resultOf({ ...blasted(16), ended: true }, 0, false);
    expect(card.rows.map((row) => row.text)).toContainEqual(
      expect.stringContaining("BANANAS 16/16"),
    );
  });
});

describe("the satchel on the page", () => {
  it("tells of it with coins and a toast, brings in $DUN, and flies its coins to the backpack", () => {
    const taken = { ...ready, satchel: true, tick: 901 };
    expect(newsOf(ready, taken)).toContainEqual({ kind: "satchel" });
    // Its coins are a cascade of their own (`page/sounding.ts`).
    expect(soundOf({ kind: "satchel" })).toBeNull();
    expect(wordsOf({ kind: "satchel" })).toEqual({ toast: toasts.satchel });
    expect(purseOf(countsOf(taken)) - purseOf(countsOf(ready))).toBe(500);
    const layer = byId("flyers");
    const flyers = createFlyers(layer, byId("pack-toggle"));
    flyers.show(ready, 0);
    flyers.show(taken, 10);
    expect(layer.querySelectorAll(".flyer")).toHaveLength(6);
  });
});
