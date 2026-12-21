import { describe, expect, it } from "vitest";

import {
  bladeHurt,
  hurtTicks,
  jetHurt,
  laserHurt,
  lavaHurt,
  rockHurt,
  rollTicks,
} from "../src/rules/constants.ts";
import {
  fireRun,
  harder,
  hit,
  lasers,
  rocksLand,
  rollSafe,
} from "../src/rules/harm.ts";
import {
  bladePeriod,
  bladeZ,
  crackAt,
  jetPhase,
  laserCharge,
  laserPhase,
} from "../src/rules/hazards.ts";
import {
  blades,
  cracks,
  jets,
  runHalf,
  runMiddle,
  traps,
} from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";

// The traps of the Forgotten Depths: each on its own rhythm (shared by the rules and the picture), each hurting only the dragon and only
// its health, each passed unhurt by a roll; and the molten floor, passed by a hop.
const at = (
  x: number,
  z: number,
  more: Partial<PlayState> = {},
): PlayState => ({
  ...startRun(4),
  x,
  z,
  ...more,
  // The traps keep the world's clock, which runs with the ticks outside dragon vision.
  world: more.world ?? more.tick ?? 0,
});
const firstTick = (find: (tick: number) => boolean): number => {
  for (let tick = 0; tick < 500; tick += 1) if (find(tick)) return tick;
  throw new Error("never");
};

describe("the rhythms", () => {
  it("charge, fire and rest the laser runes, each a little behind the last", () => {
    expect(laserPhase(0, 0)).toBe("charging");
    expect(laserPhase(0, 30)).toBe("firing");
    expect(laserPhase(0, 60)).toBe("resting");
    expect(laserCharge(0, 12)).toBe(500);
    expect(laserCharge(0, 40)).toBe(0);
    expect(firstTick((tick) => laserPhase(1, tick) === "firing")).toBeLessThan(
      firstTick((tick) => laserPhase(0, tick) === "firing"),
    );
  });

  it("spark, burn and rest the dragon-head jets", () => {
    expect(jetPhase(0, 0)).toBe("sparking");
    expect(jetPhase(0, 20)).toBe("burning");
    expect(jetPhase(0, 50)).toBe("resting");
  });

  it("swing the blades from wall to wall and back, and know the molten cracks", () => {
    for (let tick = 0; tick < bladePeriod(2) * 2; tick += 1) {
      const z = bladeZ(2, tick);
      expect(z).toBeGreaterThanOrEqual(runMiddle - runHalf);
      expect(z).toBeLessThanOrEqual(runMiddle + runHalf);
    }
    const [from, to] = cracks[0] ?? [0, 0];
    expect(crackAt(Math.trunc((from + to) / 2))).toBe(0);
    expect(crackAt(0)).toBe(-1);
  });
});

describe("a hit", () => {
  it("takes health and leaves the dragon safe for a moment, marking the escape as scratched", () => {
    const hurt = hit(at(0, 0, { tick: 9 }), 100);
    expect(hurt).toMatchObject({
      health: 900,
      hurt: hurtTicks,
      lastHurt: 9,
      scratched: false,
    });
    expect(hit(hurt, 100)).toBe(hurt);
    expect(hit(at(0, 0, { phase: "escape" }), 100).scratched).toBe(true);
    expect(rollSafe(at(0, 0, { rolling: rollTicks }))).toBe(true);
    expect(rollSafe(at(0, 0, { rolling: 1 }))).toBe(false);
  });
});

describe("the gallery's lasers", () => {
  const x = traps[0] ?? 0;
  const firing = firstTick((tick) => laserPhase(0, tick) === "firing");
  it("hurt a dragon in a firing beam, but not a rolling one, nor once the rune is dark", () => {
    expect(lasers(at(x, -20_000, { tick: firing })).health).toBe(
      1000 - laserHurt,
    );
    const rolled = lasers(at(x, -20_000, { rolling: rollTicks, tick: firing }));
    expect(rolled).toMatchObject({ dodgedLaser: true, health: 1000 });
    expect(lasers(at(x, -20_000, { dark: 0b1, tick: firing })).health).toBe(
      1000,
    );
    expect(lasers(at(x + 2_000, -20_000, { tick: firing })).health).toBe(1000);
    expect(
      lasers(at(x, -20_000, { phase: "escape", tick: firing })).health,
    ).toBe(1000);
  });
});

describe("the Fire Run", () => {
  const escaping = (
    x: number,
    z: number,
    more: Partial<PlayState> = {},
  ): PlayState => at(x, z, { phase: "escape", ...more });
  it("burns a dragon in front of a roaring jet, unless it rolls", () => {
    const x = jets[0] ?? 0;
    const burning = firstTick((tick) => jetPhase(0, tick) === "burning");
    expect(fireRun(escaping(x, runMiddle, { tick: burning })).health).toBe(
      1000 - jetHurt,
    );
    expect(
      fireRun(escaping(x, runMiddle, { rolling: rollTicks, tick: burning }))
        .health,
    ).toBe(1000);
    expect(fireRun(at(x, runMiddle, { tick: burning })).health).toBe(1000);
  });

  it("cuts a dragon the blade sweeps through, unless it rolls under", () => {
    const x = blades[0] ?? 0;
    const tick = 5;
    const z = bladeZ(0, tick);
    expect(fireRun(escaping(x, z, { tick })).health).toBe(1000 - bladeHurt);
    expect(fireRun(escaping(x, z, { rolling: rollTicks, tick }))).toMatchObject(
      { dodgedBlade: true, health: 1000 },
    );
  });

  it("scorches a dragon standing on the molten floor, but not one hopping over it", () => {
    const [from, to] = cracks[1] ?? [0, 0];
    const x = Math.trunc((from + to) / 2);
    let state = escaping(x, runMiddle, { tick: 100 });
    state = fireRun(state);
    expect(state).toMatchObject({
      health: 1000 - lavaHurt,
      scorched: true,
      scorching: 1,
    });
    expect(
      fireRun(escaping(x, runMiddle, { airborne: 5, tick: 100 })),
    ).toMatchObject({ hoppedLava: true, scorching: 0 });
    expect(
      fireRun(escaping(x + 6_000, runMiddle, { scorching: 4, tick: 100 }))
        .scorching,
    ).toBe(0);
  });

  it("drops rocks where their shadows fell, hurting a dragon under one, and clears them away", () => {
    const rocks = [
      { lands: 50, x: -30_000, z: runMiddle },
      { lands: 60, x: -40_000, z: runMiddle },
    ];
    const landed = rocksLand(escaping(-30_000, runMiddle, { rocks, tick: 50 }));
    expect(landed.health).toBe(1000 - rockHurt);
    expect(landed.rocks).toHaveLength(1);
    const rolled = rocksLand(
      escaping(-30_000, runMiddle, { rocks, rolling: rollTicks, tick: 50 }),
    );
    expect(rolled.health).toBe(1000);
    expect(rocksLand(escaping(0, 0)).rocks).toEqual([]);
  });
});

describe("eggs make the Depths harder", () => {
  it("adds an eighth to every hit for each egg carried", () => {
    const empty = startRun(1);
    expect(harder(200, empty)).toBe(200);
    expect(harder(200, { ...empty, eggs: 0b001 })).toBe(225);
    expect(harder(200, { ...empty, eggs: 0b011 })).toBe(250);
    expect(harder(200, { ...empty, eggs: 0b111 })).toBe(275);
    const struck = hit({ ...empty, eggs: 0b011 }, 160);
    expect(struck.health).toBe(empty.health - 200);
  });
});
