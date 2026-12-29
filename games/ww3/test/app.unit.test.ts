// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { revealSeconds } from "../src/app.ts";
import { noStick } from "../src/rules/constants.ts";
import { phase } from "../src/rules/road/types.ts";
import { gateWords } from "../src/ui/feed-words.ts";
import { roster } from "../src/roster/index.ts";
import { openingWords, walkoutWords } from "../src/ui/town-words.ts";
import { words } from "../src/ui/words.ts";
import { billed, cardFor, presentsFor } from "../src/view/credits-path.ts";
import { driveApp, flush, walkOn, type Driven } from "./support/app-driver.ts";

// The app's screens played in jsdom, as a player clicks and presses them: the opening's credits and the Fate Gate, the title, the select
// screen, fate's reveal, an exhibition from setup to the card after it, and a Road played start to finish, walking the hometown to each
// gym and clicking what each card offers.

const text = (driven: Driven): string => driven.ui.textContent ?? "";
const leaving: readonly string[] = [words.back, words.home, words.again];
const has = (driven: Driven, selector: string): boolean =>
  driven.ui.querySelector(selector) !== null;

// Plays on until the run is over: on the hometown's walking screens it walks to the next gym and goes in; between live stretches it
// clicks the cards' choices by turns (never back or out); and while a match or drill is live it steers round and mashes the buttons.
async function playOut(driven: Driven, limit: number): Promise<number> {
  let turn = 0;
  let roll = 99;
  for (let step = 0; step < limit && driven.finished.length === 0; step += 1) {
    turn += 1;
    if (driven.mode === "walk") {
      walkOn(driven);
      await flush();
      driven.run(1);
      continue;
    }
    const choices = driven
      .buttons()
      .filter(
        (button) =>
          !button.disabled && !leaving.includes(button.textContent ?? ""),
      );
    roll = (Math.imul(roll, 1_103_515_245) + 12_345) >>> 0;
    if (choices.length > 0) choices[(roll >>> 8) % choices.length]?.click();
    else {
      driven.stick = turn % 3 === 0 ? noStick : turn % 8;
      driven.app.press(turn % 3);
    }
    await flush();
    driven.run(3);
  }
  return turn;
}

describe("the app", () => {
  it("opens on the credits, each wrestler to their own music, then the Fate Gate, where a Road begins and only fate picks the wrestler", () => {
    const driven = driveApp(null);
    driven.run(1);
    expect(has(driven, ".opening.stage0")).toBe(true);
    expect(text(driven)).toContain(openingWords.presents);
    driven.run(Math.ceil(presentsFor * 5) + 1);
    billed.forEach(([who = -1, ...others], at) => {
      expect(has(driven, `.opening.stage${String(at + 1)}`)).toBe(true);
      expect(text(driven)).toContain(
        others.length > 0 ? "HUSS" : roster[who]?.name.split(" ")[0],
      );
      expect(driven.music.at(-1)).toBe(who);
      expect(driven.sounds.at(-1)).toBe("slam");
      driven.run(1, cardFor);
    });
    // Then on to the gate without a break, with the music gone.
    driven.run(2);
    expect(has(driven, ".credit")).toBe(false);
    expect(driven.music.at(-1)).toBeNull();
    expect(has(driven, ".gate")).toBe(true);
    // The gate's way in plays the first time; Enter skips it without asking fate, and a return starts ready.
    const stage = () =>
      driven.ui.querySelector(".gate-stage")?.getAttribute("data-stage");
    expect(stage()).toBe("flight");
    driven.app.key("enter");
    driven.run(1);
    expect(stage()).toBe("ready");
    expect(text(driven)).not.toContain(words.fate);
    driven.app.key("back");
    driven.run(1);
    expect(text(driven)).toContain(words.road);
    driven.app.key("enter");
    driven.run(1);
    // The Road starts at the gate, and only there: no choosing one's own wrestler.
    expect(has(driven, ".gate")).toBe(true);
    expect(stage()).toBe("ready");
    expect(has(driven, ".detail")).toBe(false);
    for (const key of ["right", "tab", "left", "down", "up"])
      driven.app.key(key);
    driven.run(1);
    expect(driven.ui.querySelector(".symbol-count")?.textContent).toMatch(
      /^2 /,
    );
    expect(driven.click(/choose your own/i)).toBe(false);
  });

  it("skips the opening by a key or a press", () => {
    for (const skip of [
      (driven: Driven) => driven.app.key("left"),
      (driven: Driven) => driven.app.press(1),
    ]) {
      const driven = driveApp(null);
      driven.run(1);
      skip(driven);
      driven.run(1);
      expect(has(driven, ".gate")).toBe(true);
      driven.app.press(0);
      driven.run(1);
      expect(
        driven.ui.querySelector(".gate-stage")?.getAttribute("data-stage"),
      ).toBe("ready");
    }
  });

  it("lets fate choose at the gate, plays the reveal, and starts a Road in the hometown", async () => {
    const driven = driveApp(null);
    driven.run(1);
    driven.app.key("enter");
    driven.run(1);
    for (const key of ["right", "down", "left", "up"]) driven.app.key(key);
    driven.app.key("enter");
    await flush();
    driven.run(1);
    expect(text(driven)).toContain(words.fate);
    driven.app.press(0);
    driven.run(2);
    expect(driven.roads.at(-1)?.phase).toBe(phase.story);
    expect(driven.roads.at(-1)?.fated).toBe(true);
    expect(has(driven, ".explore")).toBe(true);
    expect(driven.mode).toBe("walk");
  });

  it("lets fate pick an exhibition wrestler too, and the gate can be left", () => {
    const driven = driveApp(null);
    driven.title();
    driven.click(words.exhibition);
    driven.run(1);
    expect(driven.buttons().length).toBeGreaterThan(3);
    driven.click(/change/i);
    driven.run(1);
    driven.click(/fate/i);
    driven.run(1);
    driven.app.key("back");
    driven.run(1);
    expect(driven.buttons().some((b) => b.textContent === words.fight)).toBe(
      true,
    );
    driven.click(/change/i);
    driven.run(1);
    driven.click(/fate/i);
    driven.run(1);
    driven.app.key("enter");
    driven.app.key("enter");
    driven.run(Math.ceil(revealSeconds * 5) + 2);
    expect(
      driven.buttons().some((button) => button.textContent === words.fight),
    ).toBe(true);
  });

  it("picks a card's answers by their numbers", () => {
    const driven = driveApp(null);
    driven.title();
    driven.app.key("2");
    driven.run(1);
    expect(driven.buttons().some((b) => b.textContent === words.fight)).toBe(
      true,
    );
    driven.app.key("9");
    driven.run(1);
    expect(text(driven)).not.toContain(words.road);
  });

  it("walks the player out on the Road: the stick walks them down, a press on the way strikes a pose, and the match follows", async () => {
    const driven = driveApp(null, 21, true);
    driven.run(1);
    driven.app.press(0);
    driven.run(1);
    driven.app.press(0);
    driven.app.key("enter");
    await flush();
    driven.run(1);
    driven.app.key("enter");
    driven.run(1);
    expect(driven.roads.at(-1)?.phase).toBe(phase.story);
    let walkedOut = false;
    // The first week's practice comes first (the runway, a class, a battle, a game at the bowl), then the gym, the bet and the walkout.
    for (let step = 0; step < 2_000 && !walkedOut; step += 1) {
      if (driven.roads.at(-1)?.phase === phase.walkout) {
        expect(document.body.textContent).toContain(walkoutWords.title);
        expect(driven.mode).toBe("fight");
        driven.app.press(2);
        driven.stick = 2;
        driven.run(12);
        driven.stick = noStick;
        driven.run(1);
        walkedOut = driven.roads.at(-1)?.phase === phase.match;
      } else if (
        driven.mode === "walk" ||
        driven.ui.querySelector(".practice-card") !== null
      )
        walkOn(driven);
      else driven.buttons()[0]?.click();
      await flush();
      driven.run(1);
    }
    expect(walkedOut).toBe(true);
    expect(driven.sounds.length).toBeGreaterThan(0);
  });

  it("plays an exhibition from its setup to the card after it, and again", async () => {
    const driven = driveApp(null, 11);
    driven.title();
    driven.click(words.exhibition);
    driven.run(1);
    for (const label of [/Triple/, /Ladder/, /Singles/, /No stipulation/])
      driven.click(label);
    driven.run(1);
    driven.click(words.fight);
    await flush();
    driven.run(1);
    driven.app.key("enter");
    driven.app.press(0);
    driven.paused = true;
    driven.run(5);
    driven.paused = false;
    await playOut(driven, 3_000);
    expect(driven.finished).toHaveLength(1);
    driven.run(1);
    expect(driven.music.at(-1)).toBeNull();
    expect(driven.sounds).toContain("bell");
    expect(driven.click(words.again)).toBe(true);
    driven.run(1);
    expect(
      driven.buttons().some((button) => button.textContent === words.fight),
    ).toBe(true);
  });

  it("plays a whole Road, walking the hometown to each gym, from the select screen to the card after the Main Event", async () => {
    const driven = driveApp(null, 3);
    driven.title();
    driven.click(words.road);
    driven.run(1);
    driven.click(gateWords.open);
    await flush();
    driven.run(1);
    driven.app.key("enter");
    driven.run(1);
    await playOut(driven, 20_000);
    expect(driven.finished).toHaveLength(1);
    const seen = new Set(driven.roads.map((road) => road?.phase));
    for (const want of [phase.story, phase.drill, phase.match])
      expect(seen).toContain(want);
    driven.run(1);
    expect(driven.click(words.home)).toBe(true);
    driven.run(1);
    expect(text(driven)).toContain(words.road);
  }, 120_000);
});
