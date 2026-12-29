import { describe, expect, it } from "vitest";

import { full } from "../src/rules/constants.ts";
import { callInput } from "../src/rules/flute.ts";
import { harder, hit } from "../src/rules/harm.ts";
import { dragonRules } from "../src/rules/index.ts";
import {
  braziers,
  crossingBraziers,
  cryptBraziers,
  portcullis,
  vines,
} from "../src/rules/level.ts";
import { inscriptionMoment } from "../src/rules/moments.ts";
import { airHopsOf, flyMaxOf } from "../src/rules/powers.ts";
import {
  allRelics,
  callRest,
  flutePieces,
  fluteWhole,
  gatherRelics,
  heartAfter,
  helperTicks,
  holds,
  relicNames,
  relicsHeld,
  relicSpots,
  relicsTick,
} from "../src/rules/relics.ts";
import { scoreOf } from "../src/rules/score.ts";
import { wallSpots, wallsStanding } from "../src/rules/secrets.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { standable, solids } from "../src/rules/world.ts";

// The thirteen relics: picked up by walking over them; the keys opening what they open; the charms; and the Dragon Flute's call.

const bit = (name: (typeof relicNames)[number]): number =>
  1 << relicNames.indexOf(name);
const holding = (state: PlayState, relics: number): PlayState => ({
  ...state,
  relics,
});
const start = startRun(3);

describe("the relics", () => {
  it("are thirteen, each lying somewhere the dragon can stand", () => {
    expect(relicNames).toHaveLength(13);
    expect(relicSpots).toHaveLength(13);
    expect(allRelics).toBe(2 ** 13 - 1);
    const open = { ...start, broken: 0b111 };
    for (const spot of relicSpots)
      expect(standable(spot, solids(open))).toBe(true);
    // Three lie behind the cracked walls, which stand in the way until broken.
    expect(wallsStanding(start)).toHaveLength(wallSpots.length);
  });

  it("are picked up by walking over them, but not once the eggs hatch", () => {
    const spot = relicSpots[5] ?? { x: 0, z: 0 };
    const there = { ...start, x: spot.x + 400, z: spot.z };
    const gathered = gatherRelics(there);
    expect(gathered.relics).toBe(1 << 5);
    expect(holds(gathered, "chart")).toBe(true);
    expect(relicsHeld(gathered)).toBe(1);
    expect(gatherRelics({ ...there, x: spot.x + 900 }).relics).toBe(0);
    expect(gatherRelics({ ...there, phase: "hatching" }).relics).toBe(0);
  });

  it("score seventy-five each", () => {
    expect(scoreOf(holding(start, 0b111)) - scoreOf(start)).toBe(225);
  });

  it("make the flute whole only with all four of its pieces", () => {
    expect(fluteWhole(holding(start, 0b0111))).toBe(false);
    expect(fluteWhole(holding(start, flutePieces))).toBe(true);
  });
});

describe("the keys", () => {
  const near = (point: { x: number; z: number }, relics: number): PlayState =>
    holding({ ...start, x: point.x + 1_000, z: point.z }, relics);

  it("light the Crossing's braziers with the Ember Key", () => {
    const brazier = braziers[0] ?? { x: 0, z: 0 };
    expect(relicsTick(near(brazier, bit("ember"))).lit).toBe(crossingBraziers);
    expect(relicsTick(near(brazier, 0)).lit).toBe(0);
    const crypt = braziers[5] ?? { x: 0, z: 0 };
    expect(relicsTick(near(crypt, bit("ember"))).lit).toBe(0);
  });

  it("burn every vine with the Root Key", () => {
    const vine = vines[0] ?? portcullis;
    const middle = { x: (vine.x0 + vine.x1) / 2, z: (vine.z0 + vine.z1) / 2 };
    expect(relicsTick(near(middle, bit("root"))).burnt).toBe(0b111);
    expect(relicsTick(near(middle, 0)).burnt).toBe(0);
  });

  it("light the crypt's flames with the Tide Key, lifting the portcullis", () => {
    const gate = { x: portcullis.x0 - 2_000, z: -20_000 };
    const opened = relicsTick(near(gate, bit("tide")));
    expect(opened.lit & cryptBraziers).toBe(cryptBraziers);
    expect(solids(opened)).not.toContainEqual(portcullis);
    expect(relicsTick(near(gate, 0)).lit).toBe(0);
  });
});

describe("the charms", () => {
  it("give the Feather Charm's holder one more air hop and longer flight", () => {
    const feathered = holding(start, bit("feather"));
    expect(airHopsOf(feathered)).toBe(airHopsOf(start) + 1);
    expect(flyMaxOf(feathered)).toBeGreaterThan(flyMaxOf(start));
  });

  it("halve every hurt with the Scale Charm", () => {
    expect(harder(80, holding(start, bit("scale")))).toBe(40);
    expect(harder(80, start)).toBe(80);
    const hurt = hit(holding(start, bit("scale")), 80);
    expect(hurt.health).toBe(full - 40);
  });

  it("heal slowly with the Heart Charm once the dragon has gone unhurt a while", () => {
    const sore = holding(
      { ...start, health: 500, lastHurt: 100, tick: 100 + heartAfter },
      bit("heart"),
    );
    expect(relicsTick(sore).health).toBe(501);
    expect(relicsTick({ ...sore, tick: 101 + heartAfter }).health).toBe(500);
    expect(relicsTick({ ...sore, lastHurt: 150 }).health).toBe(500);
    expect(relicsTick({ ...sore, health: full }).health).toBe(full);
    expect(relicsTick({ ...sore, relics: 0 }).health).toBe(500);
    expect(relicsTick({ ...sore, phase: "hatching" }).health).toBe(500);
  });
});

describe("the Dragon Flute", () => {
  // The flute's own moments (its pieces coming together, its writing read) have already played.
  const whole = holding(
    { ...start, played: 0b1000 | (1 << inscriptionMoment), tick: 40 },
    flutePieces,
  );

  it("is refused until whole, while it rests, while a moment plays and once the eggs hatch", () => {
    expect(callInput(start)).toEqual({
      ok: false,
      reason: "the flute is not whole",
    });
    expect(callInput({ ...whole, callRest: 5 }).ok).toBe(false);
    expect(callInput({ ...whole, moment: 1, momentAt: 40 }).ok).toBe(false);
    expect(callInput({ ...whole, phase: "hatching" }).ok).toBe(false);
  });

  it("calls another dragon down: a shield, a burst of fire, and a rest after", () => {
    // From the middle of the Crossing, its fire reaches all four braziers.
    const called = callInput({ ...whole, x: 0, z: -20_000 });
    expect(called.ok).toBe(true);
    if (!called.ok) return;
    const after = called.state;
    expect(after.calls).toBe(1);
    expect(after.helper).toBe(helperTicks);
    expect(after.callRest).toBe(callRest);
    expect(after.lit & crossingBraziers).toBe(crossingBraziers);
    expect(harder(200, after)).toBe(0);
    expect(hit(after, 200).health).toBe(after.health);
    expect(relicsTick(after).helper).toBe(helperTicks - 1);
    expect(relicsTick(after).callRest).toBe(callRest - 1);
  });

  it("is played through the rules as the call input", () => {
    const played = dragonRules.step(whole, {
      data: { tick: 41 },
      type: "call",
    });
    expect(played.ok).toBe(true);
    if (played.ok) expect(played.state.calls).toBe(1);
  });
});
