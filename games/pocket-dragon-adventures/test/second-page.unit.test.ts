// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { EffectName } from "../src/audio.ts";
import { soundOf, wordsOf } from "../src/feedback.ts";
import { createGauges } from "../src/page/gauges.ts";
import { createHud } from "../src/page/hud.ts";
import { newsOf } from "../src/page/news.ts";
import { createPack } from "../src/page/pack.ts";
import { promptOf, questOf } from "../src/page/quest.ts";
import { pointedAt, secretSteps } from "../src/page/second-quest.ts";
import { createSounding } from "../src/page/sounding.ts";
import { createSpeech } from "../src/page/speech.ts";
import { secondly, secondNudge } from "../src/page/talk/second.ts";
import { countsOf, honorOf, purseOf } from "../src/page/tally.ts";
import { depthsShards } from "../src/rules/loft.ts";
import { allKeys } from "../src/rules/lair.ts";
import { gifts, lairGate, lifts, trailEnd } from "../src/rules/places.ts";
import { flutePieces } from "../src/rules/relics.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { drawMap } from "../src/screen/map.ts";
import { resultOf } from "../src/screen/result.ts";
import { secondTitles } from "../src/script/second.ts";
import { byId, loadPage, recorder } from "./support/dom.ts";
import { lairPlan, wholePlan } from "./support/plan.ts";
import { timelineOf } from "./support/timeline.ts";
import { atTheLair, driving, inLair } from "./support/second-states.ts";

// The second quest and the secret garden on the page, played from end to end by a bot: the tracker, the arrow, the dials, the maps, the
// news and its sounds, what is said and who says it, the tally and the card after.
let lairRun: PlayState[] = [];
let wholeRun: PlayState[] = [];
beforeAll(() => {
  lairRun = timelineOf(lairPlan, 3, 6, "lair");
  wholeRun = timelineOf(wholePlan, 2, 12);
}, 60_000);
beforeEach(() => {
  loadPage();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => recorder().context as never,
  );
});

const lair = atTheLair;

describe("the second quest from end to end", () => {
  it("is tracked, drawn, sounded and talked through", () => {
    const heard = new Set<EffectName>();
    const sfx = (effect: EffectName): void => void heard.add(effect);
    const hud = createHud();
    const pack = createPack();
    const speech = createSpeech(sfx);
    speech.speaker("Pinky");
    const sounding = createSounding(sfx);
    const titles = new Set<string>();
    const speakers = new Set<string>();
    const weathers = new Set<string>();
    const news = new Set<string>();
    let veiled = 0;
    let counted = 0;
    let before = lairRun[0] ?? lair;
    lairRun.forEach((state, index) => {
      const time = 1_000 + index * 200;
      for (const one of newsOf(before, state)) {
        const effect = soundOf(one);
        if (effect !== null) heard.add(effect);
        if (one.kind === "second") news.add(one.what);
        const { toast } = wordsOf(one);
        if (toast !== undefined) hud.toast(toast, time);
      }
      sounding.update(state, time);
      hud.show(state, 50, time);
      pack.show(state, time);
      speech.show(state, time);
      if (!byId("speech").hidden)
        speakers.add(byId("speech-name").textContent ?? "");
      titles.add(byId("quest-title").textContent ?? "");
      if (!byId("drive").hidden)
        weathers.add(byId("drive").dataset.weather ?? "");
      if (!byId("veil").hidden) veiled += 1;
      if (!byId("launch").hidden) counted += 1;
      before = state;
    });
    expect(speakers).toEqual(new Set(["Pinky", "Defu"]));
    for (const title of [
      "chase",
      "grounds",
      "riddles",
      "loaders",
      "top",
    ] as const)
      expect(titles).toContain(secondTitles[title]);
    expect(weathers).toEqual(
      new Set(["dry", "rain", "sleet", "snow", "hail", "clear"]),
    );
    expect(veiled).toBeGreaterThan(0);
    expect(counted).toBeGreaterThan(0);
    for (const effect of [
      "defu",
      "engineA",
      "driveA",
      "can",
      "freed",
      "key",
      "lamp",
      "answer",
      "lift",
      "pump",
      "core",
      "hatch",
      "shipBy",
    ] as const)
      expect(heard).toContain(effect);
    for (const what of [
      "can",
      "freed",
      "key",
      "lamp",
      "answer",
      "pump",
      "core",
    ])
      expect(news).toContain(what);
    const end = lairRun.at(-1) ?? lair;
    const counts = countsOf(end);
    expect(counts).toMatchObject({ cores: 3, keys: 5, pumps: 3, rescued: 1 });
    expect(honorOf(counts)).toBeGreaterThan(1_500);
    expect(purseOf(counts)).toBeGreaterThan(1_300);
    const card = resultOf(end, 5, true).rows.map(({ text }) => text);
    expect(card[0]).toBe("EVERY EGG SAVED!");
    expect(card.join(" ")).toContain("CORES 3/3");
    expect(card.join(" ")).not.toContain("SHARDS");
  });

  it("goes on from the first, by way of the secret garden and the savanna", () => {
    const words = new Set<string>();
    const speech = createSpeech(() => undefined);
    const hud = createHud();
    const titles = new Set<string>();
    wholeRun.forEach((state, index) => {
      speech.show(state, index * 400);
      hud.show(state, 0, index * 400);
      titles.add(byId("quest-title").textContent ?? "");
      words.add(byId("speech-heard").textContent ?? "");
      const flat = recorder();
      if (index % 9 === 0) drawMap(flat.context, state, index);
      if (index % 9 === 0) expect(flat.fills.length).toBeGreaterThan(4);
    });
    expect(titles).toContain(secondTitles.garden);
    expect(titles).toContain(secondTitles.trail);
    const all = [...words].join(" ");
    expect(all).toContain("SUPER SECRET");
    expect(all).toContain("A garden in the sky!");
    const card = resultOf(wholeRun.at(-1) ?? lair, 5, false).rows;
    expect(card.map(({ text }) => text).join(" ")).toMatch(/SHARDS.*PUMPS/u);
  });
});

describe("the arrow and the tracker", () => {
  it("point the way: the trail, the keys, the door and the lifts", () => {
    const born: PlayState = {
      ...startRun(3),
      bornTick: 10,
      phase: "out",
      tick: 100,
    };
    expect(pointedAt(born)).toBeNull();
    expect(pointedAt({ ...born, tick: 5_000 })).toMatchObject({
      word: "follow",
      x: trailEnd.x,
    });
    const key = { x: 400, z: -320_000 };
    expect(pointedAt(inLair(0, { keyAt: [null, key, null] }))).toMatchObject({
      ...key,
      word: "key",
    });
    expect(pointedAt(inLair(0, { keys: allKeys }))).toMatchObject({
      word: "door",
      z: lairGate.z,
    });
    expect(pointedAt(inLair(0))).toBeNull();
    expect(pointedAt(inLair(1))).toBeNull();
    expect(pointedAt(inLair(1, { answered: 2 }))).toMatchObject({
      word: "lift",
      z: lifts[0]?.z,
    });
    expect(pointedAt(inLair(3))).toBeNull();
    expect(pointedAt(startRun(3))).toBeNull();
    const garden = { ...startRun(3), aloft: true };
    expect(pointedAt(garden)).toBeNull();
    expect(pointedAt({ ...garden, gifts: (1 << gifts.length) - 1 })?.word).toBe(
      "climb",
    );
    expect(pointedAt({ ...startRun(3), vault: true })?.word).toBe("climb");
  });

  it("list what the secret still wants, once it is well under way", () => {
    const start = startRun(3);
    expect(secretSteps(start)).toEqual([]);
    const near = { ...start, relics: 0b11, shards: 0xffff };
    expect(secretSteps(near)).toHaveLength(3);
    const due: PlayState = {
      ...start,
      bananas: Array.from({ length: 16 }, () => ({
        fled: false,
        gone: 3,
        out: 0,
        rest: 0,
        x: 0,
        z: 0,
      })),
      relics: flutePieces,
      shards: depthsShards,
    };
    expect(secretSteps(due)).toHaveLength(1);
    expect(secretSteps({ ...due, vault: true })).toHaveLength(1);
    expect(secretSteps({ ...due, climbs: 1 })).toEqual([]);
    expect(questOf(due).steps.length).toBeGreaterThan(1);
    expect(secondly(start, due)?.key).toBe("secret");
    expect(secondNudge(due)?.key).toBe("nudge:secret");
    expect(secondNudge({ ...due, vault: true })?.key).toBe("nudge:vines");
    expect(secondNudge(start)).toBeNull();
    // The flute shines for it.
    createPack().show(due, 10);
    expect(byId("flute").dataset.state).toBe("secret");
    expect(byId("flute").getAttribute("aria-label")).toContain("super secret");
    expect(promptOf(start)).toBeNull();
  });
});

describe("the dials", () => {
  it("warn of an empty tank, name the weather, and count the rocket down", () => {
    const show = createGauges();
    show(driving({ boost: 9, fuel: 90_000, s: 300_000, speed: 900 }));
    expect(byId("drive").classList.contains("boost")).toBe(true);
    expect(byId("drive-speed").textContent).toBe("100");
    expect(byId("drive-far").textContent).toBe("1400 m to the Lair");
    show(driving({ fuel: 9_000 }));
    expect(byId("drive").classList.contains("low")).toBe(true);
    show(driving({ fuel: 0 }));
    expect(byId("drive-weather").textContent).toMatch(/^OUT OF DIESEL/u);
    show(inLair(3, { launchAt: 2_000 }, { world: 200 }));
    expect(byId("drive").hidden).toBe(true);
    expect(byId("launch").textContent).toBe("ROCKET LAUNCH 1:00");
    show(inLair(3, { launchAt: 2_000 }, { world: 1_700 }));
    expect(byId("launch").classList.contains("soon")).toBe(true);
    show(inLair(3, { spilled: true }));
    expect(byId("launch").hidden).toBe(true);
  });
});
