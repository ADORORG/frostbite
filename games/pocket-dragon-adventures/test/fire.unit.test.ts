import { describe, expect, it } from "vitest";

import {
  braziersNeed,
  fireBack,
  fireCost,
  fireRest,
  full,
  trapsNeed,
  vinesNeed,
} from "../src/rules/constants.ts";
import { breathe, burnables, firstTrap, firstVine } from "../src/rules/fire.ts";
import { headingTo } from "../src/rules/geometry.ts";
import { braziers, trapAt, traps } from "../src/rules/level.ts";
import { cores, lamps, pumps } from "../src/rules/places.ts";
import { has, startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";

// The dragon's fire: it spends the fire meter as it breathes, rests before it comes back, and warms whatever is in its cone until it
// catches (braziers), burns away (vines) or goes dark (laser runes).
const near = (
  target: { x: number; z: number },
  dx: number,
  dz: number,
): PlayState => {
  const from = { x: target.x + dx, z: target.z + dz };
  return {
    ...startRun(2),
    breathing: true,
    facing: headingTo(from, target),
    x: from.x,
    z: from.z,
  };
};
const breathed = (state: PlayState, ticks: number): PlayState => {
  let next = state;
  for (let tick = 0; tick < ticks; tick += 1)
    next = breathe({ ...next, breathing: true, tick: next.tick + 1 });
  return next;
};

describe("breathing fire", () => {
  it("spends the fire meter, rests, then gets it back", () => {
    const one = breathe({ ...startRun(1), breathing: true });
    expect(one).toMatchObject({
      breathed: true,
      breathing: true,
      fire: full - fireCost,
      fireRest,
    });
    const resting = breathe({ ...one, breathing: false });
    expect(resting.fireRest).toBe(fireRest - 1);
    const back = breathe({ ...one, breathing: false, fireRest: 0 });
    expect(back.fire).toBe(one.fire + fireBack);
    const empty = breathe({
      ...startRun(1),
      breathing: true,
      fire: fireCost - 1,
    });
    expect(empty).toMatchObject({ breathing: false, fire: 0 });
    expect(
      breathe({ ...startRun(1), breathing: true, phase: "hatching" }).breathing,
    ).toBe(false);
  });

  it("lights a brazier in its cone after enough breath, and not one behind it", () => {
    const brazier = braziers[0] ?? { x: 0, z: 0 };
    const facing = near(brazier, 0, 1_600);
    const almost = breathed(facing, braziersNeed - 1);
    expect(has(almost.lit, 0)).toBe(false);
    expect(has(breathed(facing, braziersNeed).lit, 0)).toBe(true);
    const turned = { ...facing, facing: (facing.facing + 8) % 16 };
    expect(breathed(turned, braziersNeed + 5).lit).toBe(0);
  });

  it("burns vines away and puts laser runes out", () => {
    const vine = burnables[firstVine];
    const trap = burnables[firstTrap];
    if (vine === undefined || trap === undefined)
      throw new Error("nothing to burn");
    expect(has(breathed(near(vine.where, -1_500, 0), vinesNeed).burnt, 0)).toBe(
      true,
    );
    const trapSpot = trapAt(traps[0] ?? 0);
    expect(has(breathed(near(trapSpot, 1_300, 2_500), trapsNeed).dark, 0)).toBe(
      true,
    );
    expect(burnables).toHaveLength(
      braziers.length +
        3 +
        traps.length +
        lamps.length +
        pumps.length +
        cores.length +
        // And the rocket itself.
        1,
    );
  });
});
