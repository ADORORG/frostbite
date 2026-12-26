import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { runeStones } from "../src/rules/level.ts";
import {
  cutMoment,
  inMoment,
  mayCut,
  momentOf,
  momentTicks,
  momentNames,
  shakeMoment,
  inscriptionMoment,
  wordsOfMoment,
  readMoment,
  readScroll,
  scrollMoment,
} from "../src/rules/moments.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { neutral } from "../src/view/beast/stance.ts";
import { readThroughEyes } from "../src/view/eyes.ts";
import { createPage } from "../src/view/fx/page.ts";
import {
  eyeOn,
  layOut,
  perLineOf,
  readingNow,
  readingOf,
  wordsRead,
} from "../src/view/reading.ts";
import { createStartled, startleOf } from "../src/view/startle.ts";

// Reading through the dragon's own eyes: how long each reading holds the world still, how its words are laid out and followed; and how
// the dragon takes it when the Depths shake.
const start = startRun(1);
const during = (moment: number, ticks: number): PlayState => ({
  ...start,
  moment,
  momentAt: 100,
  tick: 100 + ticks,
});

describe("the moments the dragon begins", () => {
  it("hold the world still, and may be cut short once they have begun to be seen", () => {
    const reading = during(readMoment, 5);
    expect(momentOf(reading)).toBe("read");
    expect(mayCut(reading)).toBe(false);
    const later = during(readMoment, 50);
    expect(mayCut(later)).toBe(true);
    expect(inMoment(cutMoment(later))).toBe(false);
    // The great moments play out.
    expect(mayCut(during(1, 40))).toBe(false);
    expect(mayCut(start)).toBe(false);
  });

  it("begin as a scroll is picked up, the right one, and not while something else plays", () => {
    const after = { ...start, scrolls: 0b100, tick: 50 };
    const begun = readScroll(start, after);
    expect(begun.moment).toBe(scrollMoment + 2);
    expect(momentOf(begun)).toBe("scroll");
    expect(readScroll(after, after)).toBe(after);
    const busy = during(1, 5);
    const picked = { ...busy, scrolls: 0b1 };
    expect(readScroll(busy, picked)).toBe(picked);
    const running: PlayState = { ...after, phase: "escape" };
    expect(readScroll(start, running)).toBe(running);
  });
});

describe("the words", () => {
  it("all have time to be read before the moment ends", () => {
    for (let k = readMoment; k < momentTicks.length; k += 1) {
      const reading = readingOf(k);
      if (wordsOfMoment(k) === null) {
        expect(reading).toBeNull();
        expect(["read", "scroll", "riddle"]).not.toContain(momentNames[k]);
        continue;
      }
      if (reading === null) throw new Error("nothing to read");
      expect(reading.on).toBe(
        k === inscriptionMoment
          ? "flute"
          : momentNames[k] === "scroll"
            ? "scroll"
            : "stone",
      );
      expect(reading.words).toHaveLength(wordsOfMoment(k) ?? 0);
      // Slowly enough for a nine-year-old: about ninety-five words a minute, and then the whole of it waits.
      expect(60 / reading.pace).toBeGreaterThan(80);
      expect(60 / reading.pace).toBeLessThan(110);
      const done = reading.lead + reading.pace * reading.words.length;
      expect(reading.seconds - done).toBeGreaterThan(15);
      expect(wordsRead(reading, 0)).toBe(0);
      expect(wordsRead(reading, done)).toBeCloseTo(reading.words.length);
    }
    expect(readingOf(2)).toBeNull();
    expect(readingNow(start)).toBeNull();
    expect(readingNow(during(readMoment, 9_999))).toBeNull();
  });

  it("are laid out in lines that fit the page, larger on a phone held upright", () => {
    const words = readingOf(scrollMoment)?.words ?? [];
    const wide = layOut(words, perLineOf(false));
    const tall = layOut(words, perLineOf(true));
    for (const layout of [wide, tall]) {
      expect(layout.placed.map((one) => one.word)).toEqual(words);
      for (const { wide: across, x, y } of layout.placed) {
        expect(Math.abs(x) + across / 2).toBeLessThanOrEqual(0.5);
        expect(Math.abs(y)).toBeLessThan(layout.tall / 2);
      }
    }
    expect(tall.tall).toBeGreaterThan(wide.tall);
    // The eye goes from the first word to the last, down the page.
    const [first, last] = [eyeOn(wide, 0), eyeOn(wide, words.length)];
    expect(first.x).toBe(wide.placed[0]?.x);
    expect(last.y).toBeLessThan(first.y);
    expect(eyeOn(layOut([], 20), 1)).toEqual({ x: 0, y: 0 });
  });

  it("are seen from behind the dragon's eyes, its head bowed to them", () => {
    const camera = new PerspectiveCamera();
    camera.aspect = 1.8;
    const page = createPage();
    const stone = runeStones[0] ?? { x: 0, z: 0 };
    const hero = new Vector3(stone.x / 1000, 0, stone.z / 1000 + 1.4);
    const seen = (state: PlayState): boolean =>
      readThroughEyes(camera, page, state, 0, hero, 0, 1);
    expect(seen(start)).toBe(false);
    for (const aspect of [1.8, 0.5]) {
      camera.aspect = aspect;
      expect(seen(during(readMoment, 60))).toBe(true);
      const look = camera.getWorldDirection(new Vector3());
      // Down, and toward the stone.
      expect(look.y).toBeLessThan(-0.35);
      expect(look.z).toBeLessThan(0);
      expect(camera.position.distanceTo(hero)).toBeLessThan(1.6);
    }
    expect(seen(during(scrollMoment, 90))).toBe(true);
    expect(seen(during(shakeMoment, 40))).toBe(false);
  });
});

describe("its fright", () => {
  it("flinches, looks up, turns to say so, and gets over it", () => {
    const at = (ticks: number) => startleOf(during(shakeMoment, ticks), 0);
    expect(at(15).alarm).toBeGreaterThan(0.9);
    expect(at(45).up).toBeGreaterThan(0.9);
    expect(at(100).talk).toBeGreaterThan(0.9);
    expect(startleOf(start, 0)).toEqual({ alarm: 0, talk: 0, up: 0 });
    const escaping: PlayState = {
      ...start,
      escapeAt: 100,
      phase: "escape",
      tick: 130,
    };
    expect(startleOf(escaping, 0).talk).toBeGreaterThan(0.9);
    expect(startleOf({ ...escaping, tick: 400 }, 0).alarm).toBe(0);
    const startled = createStartled();
    const stance = neutral();
    startled(stance, at(0), 0, 1 / 30, 0);
    expect(stance).toEqual(neutral());
    for (let k = 0; k < 30; k += 1) {
      const next = neutral();
      startled(next, at(100), k / 30, 1 / 30, 1);
      Object.assign(stance, next);
    }
    expect(stance.lids).toBeLessThan(-0.4);
    expect(stance.jaw).toBeGreaterThan(0.1);
    expect(stance.headYaw).toBeGreaterThan(0.4);
  });
});
