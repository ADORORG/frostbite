import { describe, expect, it } from "vitest";

import { escapeScene } from "../src/rules/constants.ts";
import { crossingBraziers, cryptBraziers } from "../src/rules/level.ts";
import {
  callMoment,
  inMoment,
  momentOf,
  momentTicks,
  startMoments,
} from "../src/rules/moments.ts";
import { flutePieces } from "../src/rules/relics.ts";
import { startRun } from "../src/rules/state.ts";
import { stepTick } from "../src/rules/tick.ts";
import type { PlayState } from "../src/rules/types.ts";

// The moments the Depths stop for: each plays once, one at a time, and while it plays the world and the dragon hold still and nothing
// hurts.

const start: PlayState = { ...startRun(5), tick: 300, world: 300 };

describe("the moments", () => {
  it("play all four Crossing braziers burning, once", () => {
    const lit = startMoments({ ...start, lit: crossingBraziers });
    expect(momentOf(lit)).toBe("fires");
    expect(lit.momentAt).toBe(300);
    const over = { ...lit, tick: 300 + (momentTicks[1] ?? 0) };
    expect(inMoment(over)).toBe(false);
    expect(momentOf(over)).toBe("none");
    expect(startMoments(over).momentAt).toBe(300);
  });

  it("play the crypt's flames and the flute, in turn, never two at once", () => {
    const both = startMoments({
      ...start,
      lit: cryptBraziers,
      relics: flutePieces,
    });
    expect(momentOf(both)).toBe("gate");
    expect(startMoments({ ...both, tick: 301 })).toEqual({
      ...both,
      tick: 301,
    });
    const next = startMoments({ ...both, tick: 300 + (momentTicks[2] ?? 0) });
    expect(momentOf(next)).toBe("flute");
  });

  it("wait while the escape's opening scene plays, and never come while the eggs hatch", () => {
    const fleeing = {
      ...start,
      escapeAt: 290,
      lit: crossingBraziers,
      phase: "escape" as const,
    };
    expect(startMoments(fleeing).moment).toBe(0);
    expect(startMoments({ ...fleeing, tick: 290 + escapeScene }).moment).toBe(
      1,
    );
    expect(
      startMoments({ ...start, lit: crossingBraziers, phase: "hatching" })
        .moment,
    ).toBe(0);
  });

  it("hold the world and the dragon still, and nothing hurts", () => {
    const watching: PlayState = {
      ...start,
      moment: callMoment,
      momentAt: 300,
      running: true,
      way: 12,
    };
    const next = stepTick(watching);
    expect(next.x).toBe(watching.x);
    expect(next.world).toBe(watching.world);
    expect(stepTick({ ...watching, moment: 0 }).x).not.toBe(watching.x);
    // Even on molten floor during the escape.
    const burning: PlayState = {
      ...watching,
      escapeAt: 0,
      phase: "escape",
      x: -17_700,
      z: -40_000,
    };
    expect(stepTick(burning).health).toBe(burning.health);
    expect(stepTick({ ...burning, moment: 0 }).health).toBeLessThan(
      burning.health,
    );
  });
});
