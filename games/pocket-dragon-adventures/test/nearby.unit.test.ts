import { describe, expect, it } from "vitest";

import { createPrompting, pressAfter } from "../src/page/talk/prompting.ts";
import { createRemarks } from "../src/page/talk/remarks.ts";
import { thingNear } from "../src/page/talk/things.ts";
import { reachable } from "../src/rules/act.ts";
import {
  braziers,
  eggs,
  incubator,
  pits,
  runeStones,
  traps,
  vines,
} from "../src/rules/level.ts";
import {
  allCores,
  cores,
  lairGate,
  lamps,
  lifts,
  loftHole,
  pumps,
  riddleStone,
  rocket,
  vaultSpot,
  stoneStarts,
} from "../src/rules/places.ts";
import { lampsLit } from "../src/rules/riddles.ts";
import { crackedWalls } from "../src/rules/secrets.ts";
import { gateSpot } from "../src/rules/snare.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { type NearKey, nearLines, type Prompt } from "../src/script/nearby.ts";
import { inLair } from "./support/second-states.ts";

// Beside each thing the dragon can use it says which key to press, or which button on a touch screen: at once, in full for the first of a
// kind and shortly for the next.
const start: PlayState = { ...startRun(4), tick: 500, world: 500 };
const nothing: PlayState = { ...start, x: 0, z: 9_000 };
const by = (
  at: { readonly x: number; readonly z: number } | undefined,
  off = 1_000,
  from: PlayState = start,
): PlayState => {
  if (at === undefined) throw new Error("no such place");
  return { ...from, x: at.x, z: at.z + off };
};
const kindOf = (state: PlayState): NearKey | undefined =>
  thingNear(state)?.kind;

describe("the lines", () => {
  it("each name a key, and a button in its place on a touch screen, and none is said twice", () => {
    const every = Object.values<Prompt>(nearLines).flatMap((prompt) =>
      [prompt.first, prompt.again, prompt.still].filter(
        (line) => line !== undefined,
      ),
    );
    expect(every.length).toBeGreaterThan(40);
    for (const line of every) {
      expect(line.text).toMatch(/\b(?:Press|Hold|press) (?:[A-Z]\b|Space)/u);
      expect(line.touch).toMatch(/\b(?:[Tt]ap|Hold)\b/u);
      expect(line.touch).not.toMatch(
        /\b[Pp]ress\b|\bHold [A-Z]\b|Shift|Space/u,
      );
      expect(line.text.length, line.text).toBeLessThan(64);
    }
    const texts = every.flatMap((line) => [line.text, line.touch]);
    expect(new Set(texts).size).toBe(texts.length);
  });
});

describe("what is near", () => {
  it("is found in the Depths, until it has been used", () => {
    expect(thingNear(nothing)).toBeNull();
    expect(thingNear(by(braziers[0]))).toEqual({
      id: "brazier0",
      kind: "brazier",
    });
    expect(kindOf({ ...by(braziers[0]), lit: 1 })).toBeUndefined();
    expect(kindOf(by(runeStones[0]))).toBe("rune");
    expect(kindOf(by(eggs[0]))).toBe("egg");
    const [wall] = crackedWalls;
    const [vine] = vines;
    expect(kindOf(by({ x: (wall?.x0 ?? 0) - 1_000, z: 4_000 }, 0))).toBe(
      "crack",
    );
    expect(kindOf(by({ x: vine?.x0 ?? 0, z: vine?.z1 ?? 0 }))).toBe("vine");
    expect(kindOf(by({ x: traps[0] ?? 0, z: -20_000 }, 0))).toBe("laser");
    expect(
      kindOf({ ...by({ x: 0, z: -40_000 }, 0), eggs: 7, phase: "escape" }),
    ).toBeUndefined();
  });

  it("is the way out of the sanctum once its gate has slammed, and the holes in its floor after", () => {
    const shut: PlayState = { ...start, eggs: 3, snareAt: 0, world: 5_000 };
    expect(kindOf(by({ x: gateSpot.x + 3_000, z: gateSpot.z }, 0, shut))).toBe(
      "gate",
    );
    const blown: PlayState = { ...shut, gateBlown: true, unsnared: true };
    const [, , gap, drop] = pits;
    const west = (pit: typeof gap) => ({ x: (pit?.x0 ?? 0) - 900, z: -20_000 });
    expect(kindOf(by(west(drop), 0, blown))).toBe("drop");
    expect(kindOf(by(west(gap), 0, blown))).toMatch(/gap|drop/u);
    expect(kindOf({ ...by(west(drop), 0, blown), airborne: 5 })).toBe(
      undefined,
    );
  });

  it("is spoken of just before the act key reaches it, never where the key would do nothing for long", () => {
    const far = by(runeStones[0], 2_200);
    expect(reachable(far)).toBeNull();
    expect(kindOf(far)).toBe("rune");
    expect(kindOf(by(runeStones[0], 2_600))).not.toBe("rune");
  });

  it("is the vines up and down, and the incubator", () => {
    const open: PlayState = { ...start, vault: true };
    expect(kindOf(by(vaultSpot, 800, open))).toBe("climb");
    expect(kindOf(by(loftHole, 1_500, { ...open, aloft: true }))).toBe("down");
    const out: PlayState = { ...start, eggs: 7, phase: "out" };
    expect(kindOf(by(incubator, 1_500, out))).toBe("incubator");
    expect(kindOf({ ...by(incubator, 1_500, out), bornTick: 3 })).toBe(
      undefined,
    );
  });

  it("is found in Defu's Lair on every floor", () => {
    const outside = (more: Parameters<typeof inLair>[1] = {}) =>
      inLair(0, { guards: [], ...more });
    expect(kindOf(by(riddleStone, 1_500, outside()))).toBe("riddle");
    expect(kindOf(by(lamps[0], 1_200, outside()))).toBe("lamp");
    expect(kindOf(by(lamps[0], 1_200, outside({ lamps: lampsLit })))).toBe(
      undefined,
    );
    expect(kindOf(by(lairGate, 1_500, outside({ keys: 7 })))).toBe("door");
    expect(kindOf(by(lairGate, 1_500, outside()))).toBeUndefined();
    const guard = { gone: -1, heat: 0, kind: "acid", rest: 0 } as const;
    const post = { x: -14_000, z: -306_000 };
    expect(
      kindOf(by(post, 2_000, outside({ guards: [{ ...guard, ...post }] }))),
    ).toBe("guard");
    expect(kindOf(by(pumps[0], 2_500, inLair(2, { guards: [] })))).toBe("pump");
    expect(
      kindOf(
        by(
          lifts[1],
          1_500,
          inLair(2, {
            guards: [],
            pumps: 7,
            stones: { at: stoneStarts, born: 90, pattern: [2, 0, 1], set: 7 },
          }),
        ),
      ),
    ).toBe("lift");
    expect(kindOf(by(cores[0], 1_500, inLair(3)))).toBe("core");
    expect(kindOf(by(rocket, 5_000, inLair(3, { cores: allCores })))).toBe(
      "rocket",
    );
  });
});

describe("when it says so", () => {
  const cold = by(braziers[0]);

  it("speaks at once, again after nine seconds by it, and then less and less", () => {
    const prompting = createPrompting();
    const heard: { at: number; key: string }[] = [];
    for (let t = 0; t < 60_000; t += 100) {
      const said = prompting.next(cold, t, true);
      if (said !== null) heard.push({ at: t, key: said.key });
    }
    expect(heard.map(({ key }) => key)).toEqual([
      "near:brazier0",
      "press:brazier0",
      "press:brazier0",
      "press:brazier0",
    ]);
    expect(heard[0]?.at).toBe(0);
    expect(heard[1]?.at).toBe(pressAfter);
    expect(heard[2]?.at).toBe(pressAfter * 3);
  });

  it("waits its turn, is short with the next of a kind, and does not nag about one it has just left", () => {
    const prompting = createPrompting();
    expect(prompting.next(cold, 0, false)).toBeNull();
    expect(prompting.next(cold, 900, true)?.line).toBe(nearLines.brazier.first);
    prompting.next(nothing, 2_000, true);
    expect(prompting.next(cold, 3_000, true)).toBeNull();
    prompting.next(nothing, 4_000, true);
    expect(prompting.next(by(braziers[1]), 6_000, true)?.line).toBe(
      nearLines.brazier.again,
    );
    prompting.next(nothing, 7_000, true);
    expect(prompting.next(cold, 40_000, true)?.line).toBe(
      nearLines.brazier.again,
    );
    prompting.clear();
    expect(prompting.next(cold, 41_000, true)?.line).toBe(
      nearLines.brazier.first,
    );
  });

  it("breaks in on small talk, but not on anything that matters, nor in a scene", () => {
    const next = (quiet: boolean, idle: boolean, state = cold) =>
      createRemarks().next(state, state, 20_000, quiet, idle)?.key;
    expect(next(false, true)).toBe("near:brazier0");
    expect(next(false, false)).toBeUndefined();
    expect(next(true, true)).toBe("near:brazier0");
    expect(
      next(true, true, { ...cold, moment: 1, momentAt: 499 }),
    ).toBeUndefined();
    // Its first words of all come before any of this.
    expect(next(true, true, { ...cold, tick: 100 })).toBeUndefined();
  });
});
