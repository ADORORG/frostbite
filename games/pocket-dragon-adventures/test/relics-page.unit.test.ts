// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";

import { soundOf, wordsOf } from "../src/feedback.ts";
import { drawDecoders } from "../src/page/decoders.ts";
import { createFlyers, flyMs } from "../src/page/flyers.ts";
import { newsOf } from "../src/page/news.ts";
import { createPad } from "../src/page/pad.ts";
import { createRelicShelf } from "../src/page/relics.ts";
import { countsOf, honorOf, purseOf } from "../src/page/tally.ts";
import { potions } from "../src/rules/level.ts";
import { flutePieces, relicNames } from "../src/rules/relics.ts";
import { scrolls } from "../src/rules/secrets.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { resultOf } from "../src/screen/result.ts";
import { momentWords, relicWords } from "../src/script/relics.ts";
import { byId, loadPage, recorder } from "./support/dom.ts";

// The relics on the page: the backpack's list and the flute's button, the moments' captions, what flies to the backpack, the round map's
// decoders, the thumb pad, the news, the tally and the card after a run.

const start: PlayState = { ...startRun(9), tick: 100 };
beforeEach(() => {
  loadPage();
});

describe("the relic shelf", () => {
  it("lists every relic, named once found, and counts them", () => {
    const shelf = createRelicShelf(() => undefined);
    shelf.show(start);
    expect(byId("pack-relic-count").textContent).toBe("0/13");
    const items = byId("pack-relics").querySelectorAll("li");
    expect(items).toHaveLength(13);
    expect(items[0]?.textContent).toBe("?");
    shelf.show({ ...start, relics: 0b10000 });
    const lens = byId("pack-relics").querySelectorAll("li")[4];
    expect(lens?.dataset.found).toBe("true");
    expect(lens?.textContent).toBe(
      `${relicWords.lens.name}${relicWords.lens.does}`,
    );
    expect(byId("pack-relic-count").textContent).toBe("1/13");
  });

  it("shows the flute's pieces, then that it is ready, then its rest", () => {
    const shelf = createRelicShelf(() => undefined);
    const flute = byId("flute");
    shelf.show(start);
    expect(flute.hidden).toBe(true);
    shelf.show({ ...start, relics: 0b11 });
    expect(flute.hidden).toBe(false);
    expect(byId("flute-word").textContent).toBe("2/4");
    shelf.show({ ...start, relics: flutePieces });
    expect(flute.dataset.state).toBe("ready");
    expect(byId("flute-word").textContent).toBe("Z");
    expect(flute.getAttribute("aria-label")).toContain("call a dragon");
    shelf.show({ ...start, callRest: 50, relics: flutePieces });
    expect(flute.dataset.state).toBe("resting");
    expect(byId("flute-word").textContent).toBe("2s");
  });

  it("captions each moment while it plays", () => {
    const shelf = createRelicShelf(() => undefined);
    const caption = (): HTMLElement => byId("moment");
    shelf.show({ ...start, moment: 1, momentAt: 90 });
    expect(caption().hidden).toBe(false);
    expect(caption().textContent).toBe(momentWords.fires);
    shelf.show({ ...start, moment: 1, momentAt: 90, tick: 400 });
    expect(caption().hidden).toBe(true);
  });
});

describe("what the dragon picks up", () => {
  it("flies from the dragon to the backpack, and the backpack jumps as it lands", () => {
    const layer = byId("flyers");
    const pack = byId("pack-toggle");
    const flyers = createFlyers(layer, pack);
    flyers.show(start, 0);
    flyers.show({ ...start, relics: 0b1, shards: 0b11, tick: 101 }, 10);
    expect(layer.querySelectorAll(".flyer.landed")).toHaveLength(3);
    flyers.show({ ...start, relics: 0b1, shards: 0b11, tick: 102 }, 20 + flyMs);
    expect(layer.querySelectorAll(".flyer")).toHaveLength(0);
    expect(pack.classList.contains("caught")).toBe(true);
    // A run started again clears what was flying.
    flyers.show({ ...start, relics: 0b11, tick: 103 }, 30 + flyMs);
    flyers.show(start, 40 + flyMs);
    expect(layer.querySelectorAll(".flyer")).toHaveLength(0);
    createFlyers(null, null).show({ ...start, relics: 1, tick: 104 }, 0);
  });
});

describe("the decoding relics on the round map", () => {
  const fillsFor = (state: PlayState) => {
    const round = recorder();
    drawDecoders(round.context, state, 120, 120 / 32_000);
    return round.fills.map((fill) => fill.colour);
  };

  it("show nothing without them", () => {
    expect(fillsFor(start)).toEqual([]);
  });

  it("show potions and scrolls with the Echo Shell, cracked walls with the Star Chart, and relics with the Glyph Lens", () => {
    const shell = fillsFor({ ...start, relics: 1 << 6 });
    expect(shell.filter((c) => c === "#ff4a5a")).toHaveLength(potions.length);
    expect(shell.filter((c) => c === "#fff0c8")).toHaveLength(scrolls.length);
    expect(fillsFor({ ...start, relics: 1 << 5 })).toContain("#ffb04a");
    // Twelve relics left; and, from out under the sky, a pointer at the rim to the nearest, off the map.
    const lens = fillsFor({ ...start, relics: 1 << 4 });
    expect(lens.filter((c) => c === "#ffcf6a")).toHaveLength(12);
    const far = fillsFor({ ...start, relics: 1 << 4, x: -75_000, z: -40_000 });
    expect(far.filter((c) => c === "#ffcf6a")).toHaveLength(13);
    expect(fillsFor({ ...start, relics: 0b1_1111_1111_1111 })).toEqual(
      expect.not.arrayContaining(["#ffcf6a"]),
    );
  });
});

describe("the thumb pad", () => {
  it("does nothing where there is no pad", () => {
    const pad = createPad(null);
    pad.show(1, 2);
    pad.move(3, 4, true);
    pad.hide();
    expect(byId("thumb-pad").dataset.hint).toBe("true");
  });
});

describe("the news of relics and moments", () => {
  it("names each relic found with what it does, with its own sound, and marks a moment beginning", () => {
    const found = newsOf(start, { ...start, relics: 1 << 9 });
    expect(found).toContainEqual({ index: 9, kind: "relic" });
    const relic = found.find((news) => news.kind === "relic");
    if (relic === undefined) throw new Error("no relic news");
    expect(soundOf(relic)).toBe("relic");
    expect(wordsOf(relic).clue).toBe(
      `${relicWords.root.name}: ${relicWords.root.does}`,
    );
    const calling = newsOf(start, { ...start, moment: 4, momentAt: 100 });
    expect(calling).toContainEqual({ kind: "moment", moment: "call" });
    expect(soundOf({ kind: "moment", moment: "call" })).toBe("call");
    expect(soundOf({ kind: "moment", moment: "fires" })).toBe("charged");
    expect(wordsOf({ kind: "moment", moment: "fires" })).toEqual({});
    expect(relicNames.map((relic) => relicWords[relic].name)).toHaveLength(13);
  });
});

describe("the tally and the card", () => {
  it("pays for relics and shows them on the card after a run", () => {
    const counts = countsOf({ ...start, relics: 0b111 });
    expect(counts.relics).toBe(3);
    expect(purseOf(counts) - purseOf(countsOf(start))).toBe(75);
    expect(honorOf(counts) - honorOf(countsOf(start))).toBe(60);
    const card = resultOf(
      { ...start, bestChain: 4, cause: "hatched", ended: true, relics: 0b111 },
      0,
      false,
    );
    const texts = card.rows.map((row) => row.text);
    expect(texts).toContainEqual(expect.stringContaining("RELICS 3/13"));
    expect(texts).toContainEqual(expect.stringContaining("BEST COMBO x4"));
  });
});
