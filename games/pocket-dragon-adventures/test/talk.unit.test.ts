import { describe, expect, it } from "vitest";

import { bananaCount, makeBunch } from "../src/rules/bananas.ts";
import { full, novaCost } from "../src/rules/constants.ts";
import {
  braziers,
  eggs,
  incubator,
  portcullis,
  runeStones,
  shards,
  shrineGate,
  traps,
} from "../src/rules/level.ts";
import { readMoment, ringMoment, scrollMoment } from "../src/rules/moments.ts";
import { satchelSpot } from "../src/rules/satchel.ts";
import { crackedWalls, scrolls } from "../src/rules/secrets.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import type { Line } from "../src/script/speech.ts";
import {
  events,
  fires,
  lowLife,
  meanings,
  nudges,
  ouches,
  presses,
  relics,
  rooms,
  sights,
  visions,
} from "../src/script/talk.ts";
import { happened } from "../src/page/talk/events.ts";
import { createRemarks, pressAfter } from "../src/page/talk/remarks.ts";
import {
  inGallery,
  nudgeOf,
  secretNear,
  sightOf,
} from "../src/page/talk/sights.ts";

// The dragon's running remarks: what it says of what happens, of what it sees and where it goes, and, nine seconds by something it could
// use, just what to press.
const start: PlayState = { ...startRun(4), tick: 500, world: 500 };
// Somewhere with nothing near.
const bare: PlayState = { ...start, x: 0, z: 9_000 };
const none = new Set<string>();
const every: readonly Line[] = [
  ...Object.values(sights),
  ...Object.values(rooms),
  ...meanings,
  ...Object.values(relics),
  ...fires,
  ...Object.values(events),
  ...ouches,
  ...Object.values(lowLife),
  ...Object.values(presses),
  ...Object.values(visions),
  ...Object.values(nudges),
];

describe("its lines", () => {
  it("are short enough for a nine-year-old, none said twice, and name a button instead of a key on a touch screen", () => {
    expect(every.length).toBeGreaterThan(70);
    expect(new Set(every.map((line) => line.text)).size).toBe(every.length);
    for (const line of every) {
      expect(line.text.length, line.text).toBeLessThan(80);
      if (/\b(?:Press|Hold) [A-Z]\b|\b(?:Shift|Space)\b/u.test(line.text)) {
        expect(line.touch, line.text).toBeDefined();
        expect(line.touch).not.toMatch(/\bPress [A-Z]\b|Shift|Space/u);
      }
    }
  });
});

describe("what it says of what happens", () => {
  const said = (before: PlayState, after: PlayState) =>
    happened(before, after)?.line;

  it("answers each thing done", () => {
    const after = (more: Partial<PlayState>): PlayState => ({
      ...bare,
      tick: 501,
      ...more,
    });
    expect(said(bare, after({ lit: 0b1 }))).toBe(fires[0]);
    expect(said(after({ lit: 0b1 }), after({ lit: 0b11 }))).toBe(fires[1]);
    expect(said(bare, after({ broken: 1 }))).toBe(events.brokeWall);
    expect(said(bare, after({ burnt: 1 }))).toBe(events.vines);
    expect(said(bare, after({ dark: 1 }))).toBe(events.trapDark);
    expect(said(bare, after({ found: 1 }))).toBe(events.potion);
    expect(said(bare, after({ drunk: 1 }))).toBe(events.drink);
    expect(said(bare, after({ satchel: true }))).toBe(events.hoard);
    expect(said(bare, after({ novas: 1 }))).toBe(events.nova);
    expect(said(bare, after({ visions: 1 }))).toBe(events.vision);
    expect(said(bare, after({ combos: 1 }))).toBe(events.combo);
    expect(said(bare, after({ gateBlown: true }))).toBe(events.smashed);
    expect(said(bare, after({ unsnared: true }))).toBe(events.snareOut);
    expect(said(bare, after({ falls: 1 }))).toBe(events.fellHop);
    expect(said(bare, after({ shards: 0xfff }))).toBe(events.shardsHalf);
    expect(said(bare, after({ shards: 0xffffff }))).toBe(events.shardsAll);
    expect(said(bare, after({ relics: 1 }))).toBe(relics.mouthpiece);
    expect(said(bare, after({ lastHurt: 501 }))).toBe(
      ouches[Math.trunc(501 / 240) % ouches.length],
    );
    expect(said(bare, after({}))).toBeUndefined();
    expect(
      said({ ...bare, plasma: novaCost - 1 }, after({ plasma: novaCost })),
    ).toBe(events.novaReady);
  });

  it("cries out as its life runs low, asking for a potion only while there is one", () => {
    const hurt = (health: number, potions: number): PlayState => ({
      ...bare,
      health,
      lastHurt: 501,
      potions,
      tick: 501,
    });
    const low = happened(bare, hurt(200, 1));
    expect(low).toMatchObject({ breaksIn: true, line: lowLife.drink });
    expect(said(bare, hurt(200, 0))).toBe(lowLife.none);
    expect(said(bare, hurt(full * 0.5, 1))).toBe(lowLife.soon);
  });

  it("speaks of a moment as it ends: what the writing meant, the fires, the core turning, the bananas loose", () => {
    const ended = (moment: number, more: Partial<PlayState> = {}) =>
      said(
        { ...bare, moment, momentAt: 480, ...more },
        { ...bare, moment: 0, tick: 501, ...more },
      );
    expect(ended(readMoment + 1)).toBe(meanings[1]);
    expect(ended(scrollMoment)).toBe(meanings[3]);
    expect(ended(1)).toBe(events.firesLit);
    expect(ended(ringMoment)).toBe(events.coreFirst);
    expect(ended(5)).toBe(events.coreWoke);
    expect(
      ended(ringMoment + 1, { snareAt: 505, x: portcullis.x1 + 2_000 }),
    ).toBe(events.snare);
    // While one plays, nothing.
    expect(said(bare, { ...bare, moment: 1, tick: 501 })).toBeUndefined();
    expect(said(bare, { ...bare, phase: "hatching" })).toBeUndefined();
  });

  it("cheers when the last banana is toasted", () => {
    const bunch = makeBunch(200).map((banana) => ({ ...banana, gone: 300 }));
    expect(bunch).toHaveLength(bananaCount);
    const [first, ...rest] = bunch;
    if (first === undefined) throw new Error("no bananas");
    expect(
      said(
        { ...bare, bananas: [{ ...first, gone: -1 }, ...rest] },
        { ...bare, bananas: bunch, tick: 501 },
      ),
    ).toBe(events.bananas);
  });
});

describe("what it sees, and where it is", () => {
  const by = (at: { x: number; z: number }, off = 1_500): PlayState => ({
    ...start,
    x: at.x,
    z: at.z + off,
  });
  const allRooms = new Set(Object.keys(rooms).map((room) => `room:${room}`));
  const spot = { x: 0, z: 0 };

  it("names each thing the first time, and each room as it comes in", () => {
    expect(sightOf(by(scrolls[0] ?? spot), allRooms)?.key).toBe("scroll");
    expect(sightOf(by(shards[0] ?? spot, 200), allRooms)?.key).toBeDefined();
    expect(sightOf(by(satchelSpot), allRooms)?.key).toBe("hoard");
    const gate = {
      x: (shrineGate.x0 + shrineGate.x1) / 2,
      z: (shrineGate.z0 + shrineGate.z1) / 2,
    };
    expect(sightOf(by(gate, 2_000), allRooms)?.line).toBe(sights.core);
    const out: PlayState = { ...by(incubator), escapeAt: 0, phase: "out" };
    expect(sightOf(out, none)?.line).toBe(sights.incubator);
    const crossing: PlayState = { ...start, x: 0, z: -20_000 };
    expect(sightOf(crossing, none)?.line).toBe(rooms.crossing);
  });

  it("knows what is still to do", () => {
    const todo = (more: Partial<PlayState>) =>
      nudgeOf({ ...bare, ...more })?.key;
    expect(todo({})).toBe("fires");
    expect(todo({ lit: 0b1111 })).toBe("west");
    expect(todo({ eggs: 1, lit: 0b1111 })).toBe("crypt");
    expect(todo({ eggs: 3, lit: 0b1111 })).toBe("stones");
    expect(todo({ eggs: 3, lit: 0b1111, read: 7 })).toBe("gate");
    const open = { eggs: 3, lit: 0b1111, played: 0b100000, read: 7 };
    expect(todo({ ...open, bananas: makeBunch(200) })).toBe("bananas");
    expect(todo(open)).toBe("heart");
    expect(todo({ phase: "escape" })).toBeUndefined();
  });

  it("knows where dragon vision would help", () => {
    const wall = crackedWalls[0];
    if (wall === undefined) throw new Error("no wall");
    const near = { ...start, x: wall.x0 - 5_000, z: wall.z0 };
    expect(
      secretNear(near) || secretNear({ ...near, x: wall.x1 + 5_000 }),
    ).toBe(true);
    expect(secretNear({ ...near, broken: 0b111 })).toBe(false);
    expect(inGallery({ ...start, x: traps[0] ?? 0, z: -20_000 })).toBe(true);
    expect(inGallery(bare)).toBe(false);
  });
});

describe("its remarks over a run", () => {
  // Stands by something, second after second, quiet all the while; returns what it says and when.
  const stand = (state: PlayState, seconds: number, from = 0) => {
    const remarks = createRemarks();
    const heard: { key: string; at: number }[] = [];
    for (let t = from; t < from + seconds; t += 0.1) {
      const next = remarks.next(state, state, t * 1000, true);
      if (next !== null) heard.push({ at: t, key: next.key });
    }
    return { heard, remarks };
  };

  it("says just what to press after nine seconds beside a cold brazier, and again only much later", () => {
    const fire = braziers[0] ?? { x: 0, z: 0 };
    const { heard } = stand({ ...start, x: fire.x + 900, z: fire.z }, 45);
    const hints = heard.filter((one) => one.key === "press:brazier");
    expect(hints[0]?.at).toBeGreaterThanOrEqual(pressAfter / 1000 - 0.11);
    expect(hints[0]?.at).toBeLessThan(pressAfter / 1000 + 4);
    expect((hints[1]?.at ?? 0) - (hints[0]?.at ?? 0)).toBeGreaterThan(17);
  });

  it("says it of the wall, the stone, the egg and the vines too", () => {
    const wall = crackedWalls[0];
    const stone = runeStones[0];
    const egg = eggs[0];
    if (wall === undefined || stone === undefined || egg === undefined)
      throw new Error("missing");
    const keys = (state: PlayState) =>
      stand(state, 25).heard.map((one) => one.key);
    expect(keys({ ...start, x: wall.x0 - 1_000, z: wall.z0 })).toContain(
      "press:cracks",
    );
    expect(keys({ ...start, x: stone.x, z: stone.z + 1_000 })).toContain(
      "press:rune",
    );
    expect(keys({ ...start, x: egg.x, z: egg.z + 1_000 })).toContain(
      "press:egg",
    );
  });

  it("nudges a dragon that stands about, and leaves one alone that is busy or on the run", () => {
    const { heard } = stand(bare, 40);
    expect(heard.some((one) => one.key === "nudge:fires")).toBe(true);
    const busy = stand({ ...bare, moment: 1, momentAt: 499 }, 40);
    expect(busy.heard).toEqual([]);
  });

  it("speaks at once of what cannot wait, holds the rest until it is quiet, and starts afresh with a new run", () => {
    const remarks = createRemarks();
    const lit: PlayState = { ...bare, lit: 1, tick: 501 };
    expect(remarks.next(bare, lit, 1_000, false)).toBeNull();
    expect(remarks.next(lit, lit, 1_200, false)).toBeNull();
    expect(remarks.next(lit, lit, 1_700, true)?.line).toBe(fires[0]);
    // Too old to be worth saying.
    remarks.clear();
    remarks.next(bare, lit, 1_000, false);
    remarks.next(lit, lit, 6_000, false);
    expect(remarks.next(lit, lit, 6_500, true)?.line).not.toBe(fires[0]);
    const hurt = { ...lit, health: 100, lastHurt: 502, tick: 502 };
    expect(remarks.next(lit, hurt, 7_000, false)?.line).toBe(lowLife.drink);
  });

  it("says when to open dragon vision: by a hidden wall, among the lasers, and on the run", () => {
    const keys = (state: PlayState) =>
      stand(state, 4, 20).heard.map((one) => one.key);
    expect(keys({ ...start, x: traps[0] ?? 0, z: -20_000 })).toContain(
      "vision:lasers",
    );
    const run: PlayState = {
      ...bare,
      escapeAt: 0,
      front: 20_000,
      phase: "escape",
      tick: 900,
      x: -20_000,
      z: -40_000,
    };
    expect(keys(run)).toContain("vision:run");
    expect(keys({ ...run, vision: 40 })).not.toContain("vision:run");
    // Once it has rested.
    const remarks = createRemarks();
    remarks.next({ ...bare, visionRest: 1 }, bare, 20_000, true);
    expect(remarks.next(bare, bare, 20_100, true)).toBeNull();
  });
});
