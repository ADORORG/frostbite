// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { effects, type EffectName } from "../src/audio.ts";
import { createEncore, dropNames, type Scene } from "../src/encore.ts";
import { createAfter } from "../src/page/after.ts";
import { deedsOf } from "../src/page/credits.ts";
import { startEncore, startPlay } from "../src/page/run.ts";
import { createSpeech } from "../src/page/speech.ts";
import { speakers } from "../src/page/talk/faces.ts";
import { scoreOf } from "../src/rules/score.ts";
import { seated } from "../src/riding.ts";
import { startRun } from "../src/rules/state.ts";
import {
  credits,
  dropLines,
  dropsDone,
  elderLines,
  encoreHints,
  encoreWords,
} from "../src/script/credits.ts";
import { byId, loadPage, recorder } from "./support/dom.ts";
import { won } from "./support/second-states.ts";

// The page after the end: the credits with what the player did, what there is to do, what either of them says, and the ways on.
beforeEach(() => {
  loadPage();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => recorder().context as never,
  );
});
const at = (more: Partial<Scene> = {}): Scene => ({
  behind: false,
  blowing: false,
  got: 0,
  gotAt: -999,
  mood: "rest",
  said: 0,
  since: 0,
  stead: seated,
  ticks: 1,
  ...more,
});

describe("the credits", () => {
  it("say what was done in the quests that were played, and whose work it stands on", () => {
    const state = won();
    const names = deedsOf(state, 99_999, false).map(([name]) => name);
    expect(names).toContain("Best");
    expect(names).toContain("Cores broken");
    // The Lair alone was played, so nothing is said of the Depths.
    expect(names).not.toContain("Neon eggs");
    const both = deedsOf({ ...state, bornAt: 40, eggs: 0b101 }, 0, true);
    expect(both[0]).toEqual(["Score, your best yet", expect.any(String)]);
    expect(both).toContainEqual(["Neon eggs", "2 of 3"]);
    expect(
      deedsOf({ ...startRun(1), bornAt: 1 }, 0, false).map(([name]) => name),
    ).not.toContain("Keys");

    const after = createAfter(vi.fn(), vi.fn(), vi.fn(), vi.fn());
    after.begin(state, 0, true, "Tiger");
    expect(byId("after").hidden).toBe(false);
    const roll = byId("credits-roll").textContent;
    for (const words of [
      credits.end,
      ...credits.thanks,
      "Tiger",
      String(scoreOf(state)),
    ])
      expect(roll).toContain(words);
    after.end();
    expect(byId("after").hidden).toBe(true);
  });

  it("offer the way back to the dragons, and another go", () => {
    const choose = vi.fn();
    const again = vi.fn();
    createAfter(vi.fn(), choose, again, vi.fn());
    expect(byId("after-dragon").textContent).toBe(encoreWords.dragon);
    byId("after-dragon").click();
    byId("after-again").click();
    expect(choose).toHaveBeenCalledOnce();
    expect(again).toHaveBeenCalledOnce();
  });
});

describe("what goes on beside them", () => {
  it("says what to press for each thing there is to do, with the key as a button", () => {
    const after = createAfter(vi.fn(), vi.fn(), vi.fn(), vi.fn());
    after.show(at());
    expect(byId("after-hint").textContent).toBe(encoreHints.rest[0]);
    after.show(at({ mood: "bow" }));
    expect(
      [...byId("after-hint").querySelectorAll("kbd")].map(
        (key) => key.textContent,
      ),
    ).toEqual(["E"]);
    after.show(at({ mood: "fire" }));
    expect(byId("after-hint").hidden).toBe(true);
  });

  it("has a word for each thing Defu dropped, and one for all of them, and the ancient one's own", () => {
    const sfx = vi.fn<(effect: EffectName) => void>();
    const after = createAfter(sfx, vi.fn(), vi.fn(), vi.fn());
    expect(after.show(at())).toBeNull();
    let got = 0;
    dropNames.forEach((name, k) => {
      got |= 1 << k;
      expect(after.show(at({ got }))).toBe(dropLines[name]);
      expect(byId("after-found").textContent).toContain(`${String(k + 1)}/5`);
    });
    expect(after.show(at({ got }))).toBe(dropsDone);
    expect(after.show(at({ got }))).toBeNull();
    expect(after.show(at({ got, mood: "bow", said: 1 }))).toBe(elderLines[0]);
    after.show(at({ got, mood: "laugh", said: 1 }));
    after.show(at({ got, mood: "fire", said: 1 }));
    const heard = sfx.mock.calls.map(([effect]) => effect);
    for (const effect of ["stash", "coinRainA", "elder", "elderLaugh"])
      expect(heard).toContain(effect);
    expect(heard.at(-1)).toBe("elderRoar");
    for (const { begins, voice } of Object.values(speakers))
      for (const effect of [begins, ...voice])
        expect(effects[effect].length).toBeGreaterThan(0);
  });

  it("is told in the voice of whoever says it, one thing after another", () => {
    const voice = vi.fn<(effect: EffectName) => void>();
    const speech = createSpeech(voice);
    const [first, second] = elderLines;
    if (first === undefined || second === undefined)
      throw new Error("no lines");
    speech.tell(first, 0);
    speech.tell(second, 30);
    expect(byId("speech").hidden).toBe(false);
    expect(byId("speech-name").textContent).toBe(speakers.elder.name);
    expect(byId("speech-heard").textContent).toBe(first.text);
    for (let time = 60; time < 14_000; time += 30) speech.tell(null, time);
    expect(byId("speech-heard").textContent).toBe(second.text);
    expect(voice).toHaveBeenCalledWith("elderA");
    speech.quiet();
    expect(byId("speech").hidden).toBe(true);
  });
});

describe("the run after the end", () => {
  it("is played by the same hands, and keeps the record of the run that was won", () => {
    const run = startPlay({ quest: "lair", seed: 5 });
    expect(run.scene()).toBeNull();
    const state = won();
    const record = run.record();
    const after = startEncore({ ...run, state: () => state });
    expect(after.scene()?.mood).toBe("rest");
    const from = after.state();
    after.steer({ x: 0, y: 1 }, { x: 0, z: -1 });
    after.tick(30);
    after.act();
    after.hop();
    expect(after.state().z).toBeLessThan(from.z);
    expect(after.previous().tick).toBeLessThan(after.state().tick + 1);
    expect(after.record()).toEqual(record);
    expect(createEncore(state).scene().ticks).toBe(0);
  });
});
