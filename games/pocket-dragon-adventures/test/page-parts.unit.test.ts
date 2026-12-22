import { describe, expect, it } from "vitest";

import { effects, track } from "../src/audio.ts";
import { soundOf } from "../src/feedback.ts";
import { guide } from "../src/guide.ts";
import { drawMinimap } from "../src/page/minimap.ts";
import { newsOf } from "../src/page/news.ts";
import { promptOf, questOf } from "../src/page/quest.ts";
import { north, pushOf, wayFor } from "../src/page/steer.ts";
import {
  crossingBraziers,
  cryptBraziers,
  eggs,
  incubator,
  runeStones,
} from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { drawMap, mapHeight, mapWidth } from "../src/screen/map.ts";
import { resultOf } from "../src/screen/result.ts";
import { clues, prompts, toasts } from "../src/script/lines.ts";
import { recorder } from "./support/dom.ts";

// The page's own parts that need no page: the quest tracker and the prompt, the news of what just happened, steering by the screen, the
// cards, the sounds and the two maps.
const base = startRun(12);
const with_ = (more: Partial<PlayState>): PlayState => ({ ...base, ...more });

describe("the quest tracker", () => {
  it("offers the eggs and the shrine's conditions while exploring, then the Heart Egg", () => {
    const start = questOf(base);
    expect(start.title).toBe("EXPLORE THE FORGOTTEN DEPTHS");
    expect(start.steps.map((step) => step.text)).toEqual([
      "Discover rare neon eggs (0/3)",
      "Light the Crossing's four braziers (0/4)",
      "Read the rune stones (0/3)",
    ]);
    const lit = questOf(with_({ lit: crossingBraziers, read: 0b001 }));
    expect(lit.steps[1]).toEqual({
      done: true,
      text: "Light the Crossing's four braziers (4/4)",
    });
    const ready = questOf(
      with_({ eggs: 0b011, lit: crossingBraziers, read: 0b111 }),
    );
    expect(ready.steps.map((step) => step.text)).toEqual([
      "Discover rare neon eggs (2/3)",
      "Take the Heart Egg from the shrine's nest",
    ]);
  });

  it("changes with the escape, the way out and the hatching", () => {
    expect(questOf(with_({ eggs: 0b111, phase: "escape" })).title).toBe(
      "ESCAPE THE COLLAPSE",
    );
    expect(questOf(with_({ phase: "out" })).steps).toEqual([
      { done: false, text: "Set the eggs in the incubator" },
    ]);
    expect(
      questOf(with_({ cause: "hatched", ended: true, phase: "hatching" }))
        .steps[0]?.done,
    ).toBe(true);
  });

  it("prompts for the one thing in reach, and nothing once the run is over", () => {
    const egg = eggs[0] ?? { x: 0, z: 0 };
    expect(promptOf(with_({ x: egg.x + 600, z: egg.z }))).toBe(prompts.egg);
    const stone = runeStones[0] ?? { x: 0, z: 0 };
    expect(promptOf(with_({ x: stone.x, z: stone.z + 800 }))).toBe(
      prompts.rune,
    );
    expect(
      promptOf(with_({ phase: "out", x: incubator.x + 900, z: incubator.z })),
    ).toBe(prompts.incubator);
    expect(promptOf(base)).toBeNull();
    expect(
      promptOf(with_({ ended: true, x: egg.x + 600, z: egg.z })),
    ).toBeNull();
  });
});

describe("the news", () => {
  it("tells of each thing that just happened, once", () => {
    const kinds = (
      after: Partial<PlayState>,
      before: Partial<PlayState> = {},
    ): string[] =>
      newsOf(with_(before), with_(after)).map((news) =>
        "index" in news ? `${news.kind}${String(news.index)}` : news.kind,
      );
    expect(kinds({})).toEqual([]);
    expect(kinds({ lit: 0b1 })).toEqual(["brazier"]);
    expect(kinds({ lit: crossingBraziers }, { lit: 0b0111 })).toEqual([
      "crossing",
    ]);
    expect(kinds({ read: 0b100 })).toEqual(["rune2"]);
    expect(kinds({ eggs: 0b001 })).toEqual(["egg"]);
    expect(kinds({ eggs: 0b111 }, { eggs: 0b011 })).toEqual(["heart"]);
    expect(kinds({ shards: 0b1 })).toEqual(["shard"]);
    expect(kinds({ plasma: 1 })).toEqual(["plasma"]);
    expect(kinds({ plasma: 20 }, { plasma: 19 })).toEqual(["charged"]);
    expect(kinds({ novas: 1, spent: 20 })).toEqual(["nova"]);
    expect(kinds({ found: 0b1 })).toEqual(["potion"]);
    expect(kinds({ drunk: 1 })).toEqual(["drink"]);
    expect(kinds({ burnt: 0b1 })).toEqual(["vine"]);
    expect(kinds({ dark: 0b1 })).toEqual(["trap"]);
    expect(kinds({ lit: cryptBraziers })).toContain("portcullis");
    expect(
      kinds(
        { eggs: 0b011, lit: crossingBraziers, played: 0b100000, read: 0b111 },
        { eggs: 0b011, lit: crossingBraziers, played: 0b100000, read: 0b011 },
      ),
    ).toContain("gate");
    expect(kinds({ lastHurt: 40 })).toEqual(["hurt"]);
    expect(kinds({ phase: "out" }, { phase: "escape" })).toEqual(["out"]);
    expect(kinds({ cause: "hatched", ended: true })).toEqual(["hatched"]);
    expect(kinds({ cause: "fainted", ended: true })).toEqual(["fainted"]);
    expect(kinds({ cause: "time", ended: true })).toEqual(["time"]);
    expect(kinds({ cause: "left", ended: true })).toEqual([]);
  });

  it("is heard as the right sound, and seen in its own words", () => {
    expect(soundOf({ kind: "brazier" })).toBe("brazier");
    expect(soundOf({ kind: "crossing" })).toBe("brazier");
    expect(soundOf({ index: 1, kind: "rune" })).toBe("rune");
    expect(soundOf({ kind: "egg" })).toBe("egg");
    expect(soundOf({ kind: "heart" })).toBe("rumble");
    expect(soundOf({ kind: "shard" })).toBe("shard");
    expect(soundOf({ kind: "potion" })).toBe("shard");
    expect(soundOf({ kind: "hurt" })).toBe("hurt");
    expect(soundOf({ kind: "hatched" })).toBe("hatch");
    expect(soundOf({ kind: "vine" })).toBe("brazier");
    expect(soundOf({ kind: "slam" })).toBe("slam");
    expect(soundOf({ kind: "smashed" })).toBe("smashed");
    expect(soundOf({ kind: "snare" })).toBe("chain");
    expect(soundOf({ kind: "fell" })).toBe("fell");
    expect(soundOf({ kind: "trap" })).toBe("fire");
    expect(soundOf({ kind: "plasma" })).toBe("plasma");
    expect(soundOf({ kind: "charged" })).toBe("charged");
    expect(soundOf({ kind: "nova" })).toBe("nova");
    expect(soundOf({ kind: "out" })).toBeNull();
    for (const effect of Object.values(effects))
      expect(effect.length).toBeGreaterThan(0);
    expect(track.voices.length).toBeGreaterThan(1);
    expect(clues).toHaveLength(3);
    expect(Object.values(toasts).every((text) => text.length > 0)).toBe(true);
  });
});

describe("steering by the screen", () => {
  it("turns a push into one of sixteen ways, from where the camera looks", () => {
    expect(wayFor({ x: 0, y: 1 }, north)).toBe(0);
    expect(wayFor({ x: 1, y: 0 }, north)).toBe(4);
    expect(wayFor({ x: 0, y: 1 }, { x: 1, z: 0 })).toBe(4);
    expect(wayFor({ x: 0, y: -1 }, { x: 1, z: 0 })).toBe(12);
    expect(wayFor({ x: 0, y: 0 }, north)).toBe(-1);
    expect(pushOf({ down: false, left: true, right: false, up: true })).toEqual(
      { x: -1, y: 1 },
    );
  });
});

describe("the cards", () => {
  it("say how to play first, and how the run went after", () => {
    expect(guide.title).toMatch(/DUNGEON QUEST/u);
    expect(guide.touchLines).toHaveLength(guide.lines.length);
    const won = resultOf(
      with_({
        cause: "hatched",
        eggs: 0b111,
        ended: true,
        outAt: 10,
        tick: 9_000,
      }),
      9_000,
      true,
    );
    expect(won.rows[0]?.text).toBe("THE EGGS HATCHED!");
    expect(won.rows[1]?.text).toMatch(/^EGGS 3\/3/u);
    expect(
      resultOf(with_({ cause: "fainted", ended: true }), 0, false).rows[0]
        ?.text,
    ).toBe("YOUR DRAGON FAINTED");
    expect(resultOf(with_({ ended: true }), 0, false).rows[0]?.text).toBe(
      "QUEST LEFT",
    );
  });
});

describe("the maps", () => {
  it("draw the halls round the dragon, what lies in them, and the escape's dangers", () => {
    const flat = recorder();
    drawMap(flat.context, base, 1);
    expect(flat.fills.length).toBeGreaterThan(40);
    expect(flat.fills.some((fill) => fill.colour === "#ff8a2a")).toBe(true);
    const escaping = recorder();
    drawMap(
      escaping.context,
      with_({
        eggs: 0b111,
        phase: "escape",
        rocks: [{ lands: 20, x: -30_000, z: -40_000 }],
        x: -30_000,
        z: -40_000,
      }),
      2,
    );
    expect(escaping.fills.some((fill) => fill.colour === "#c8cdd2")).toBe(true);
    const out = recorder();
    drawMap(
      out.context,
      with_({ hurt: 5, phase: "out", x: incubator.x, z: incubator.z }),
      3,
    );
    expect(out.fills.some((fill) => fill.colour === "#3cff7a")).toBe(true);
    expect([mapWidth, mapHeight]).toEqual([640, 360]);
    const round = recorder();
    drawMinimap(
      round.context,
      with_({ health: 100, lit: 0b1, phase: "escape", read: 0b1 }),
      120,
    );
    expect(round.fills.some((fill) => fill.colour === "#ff5a4a")).toBe(true);
    const outside = recorder();
    drawMinimap(outside.context, with_({ phase: "hatching" }), 120);
    expect(outside.fills.some((fill) => fill.colour === "#3cff7a")).toBe(true);
  });
});
