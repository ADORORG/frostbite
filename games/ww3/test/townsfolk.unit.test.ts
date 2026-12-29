import { describe, expect, it } from "vitest";

import { isMove } from "../src/view/people/moves.ts";
import { createLife, type Life } from "../src/world/folk-life.ts";
import { lineOf } from "../src/world/folk-words.ts";
import type { Folk, Seen } from "../src/world/folk-types.ts";
import { pick } from "../src/world/pick.ts";
import { free } from "../src/world/solids.ts";

// The townsfolk: they have wants and go about the island meeting them, never through anything solid; they talk by turns, eye to eye; and
// they take notice of the player, the more the better known the player is.

const nobody: Seen = {
  board: false,
  dancing: false,
  fame: 0,
  here: false,
  speed: 0,
  tall: 1.75,
  x: 0,
  yaw: 0,
  z: 0,
};
const beside = (one: Folk, far: number, more: Partial<Seen> = {}): Seen => ({
  ...nobody,
  here: true,
  x: one.x + far,
  z: one.z,
  ...more,
});
// Runs a life until `until` is true of it; the seconds it took, or -1.
function live(
  life: Life,
  seconds: number,
  player: () => Seen,
  until: () => boolean = () => false,
): number {
  for (let t = 0; t < seconds; t += 0.1) {
    if (until()) return t;
    life.step(0.1, player(), 0);
  }
  return until() ? seconds : -1;
}
const standing = (life: Life, from = 6): Folk => {
  const found = life.folk.find(
    (one) =>
      one.id >= from &&
      one.high === 0 &&
      (one.errand.kind === "idle" || one.errand.kind === "stay"),
  );
  if (found === undefined) throw new Error("nobody is standing about");
  return found;
};

describe("the townsfolk", () => {
  it("go about their day: they walk, stay, and talk by turns to each other, and nobody walks through anything", () => {
    const life = createLife(40);
    const seen = new Set<string>();
    const done = new Set<string>();
    const were = life.folk.map(({ x, z }) => [x, z] as const);
    const spoke = new Map<number, number>();
    let both = 0;
    let quickest = 0;
    let walked = 0;
    let inside = 0;
    for (let step = 0; step < 2_400; step += 1) {
      const before = life.folk.map(({ gone, x, z }) => ({ gone, x, z }));
      life.step(0.1, nobody, 0);
      life.folk.forEach((one, at) => {
        seen.add(one.errand.kind);
        done.add(one.doing.name);
        const was = pick(before, at);
        const moved = Math.hypot(one.x - was.x, one.z - was.z);
        if (one.errand.kind === "go" && was.gone !== one.gone) {
          quickest = Math.max(quickest, moved / 0.1);
          walked += 1;
          if (!free(one.x, one.z, 0.2)) inside += 1;
          // Walked by distance: the stride is as long as the way gone.
          expect(one.gone - was.gone).toBeCloseTo(moved, 3);
        }
        if (one.errand.kind === "talk") {
          const other = pick(life.folk, one.errand.with);
          if (one.speaking) spoke.set(one.id, (spoke.get(one.id) ?? 0) + 1);
          if (one.speaking && other.speaking) both += 1;
        }
      });
    }
    for (const kind of ["go", "stay", "talk", "meet", "wait"])
      expect(seen).toContain(kind);
    expect(done.size).toBeGreaterThan(15);
    expect(quickest).toBeLessThan(4);
    // (Only as they get up off a bench are they in anything.)
    expect(inside).toBeLessThan(walked * 0.02);
    // Most of them have been somewhere else, several have had their say, and hardly ever two at once.
    const moved = life.folk.filter(
      ({ x, z }, at) =>
        Math.hypot(x - pick(were, at)[0], z - pick(were, at)[1]) > 5,
    );
    expect(moved.length).toBeGreaterThan(20);
    expect(spoke.size).toBeGreaterThan(6);
    const said = [...spoke.values()].reduce((sum, n) => sum + n, 0);
    expect(both).toBeLessThan(said * 0.1);
  });

  it("live the same day twice from the same seed", () => {
    const [a, b] = [createLife(24, 5), createLife(24, 5)];
    live(a, 30, () => nobody);
    live(b, 30, () => nobody);
    expect(a.folk.map(({ x, z }) => [x, z])).toEqual(
      b.folk.map(({ x, z }) => [x, z]),
    );
  });

  it("are about wherever the player goes, turning up well off, and the four stay where they belong", () => {
    const life = createLife(45);
    const four = life.folk.slice(0, 4).map(({ x, z }) => [x, z]);
    for (const [x, z] of [
      [-60, 96],
      [84, -48],
      [-50, -84],
    ] as const) {
      const player = { ...nobody, here: true, x, z };
      let nearest = 99;
      const were = life.folk.map((one) => [one.x, one.z] as const);
      life.step(0.7, player, 0);
      life.folk.forEach((one, at) => {
        const far = Math.hypot(one.x - x, one.z - z);
        if (
          Math.hypot(one.x - pick(were, at)[0], one.z - pick(were, at)[1]) > 20
        )
          nearest = Math.min(nearest, far);
      });
      expect(nearest).toBeGreaterThan(8);
      live(life, 6, () => player);
      const about = life.folk.filter(
        (one) => Math.hypot(one.x - x, one.z - z) < 45,
      );
      expect(about.length).toBeGreaterThan(6);
    }
    life.folk.slice(0, 4).forEach((one, at) => {
      const [x = 0, z = 0] = four[at] ?? [];
      expect(Math.hypot(one.x - x, one.z - z)).toBeLessThan(30);
    });
  });

  it("jump out of the board's way, once", () => {
    const life = createLife(40);
    const one = standing(life);
    const riding = { board: true, speed: 9 };
    life.step(0.1, beside(one, 1.2, riding), 0);
    expect(one.errand.kind).toBe("greet");
    expect(one.doing.name).toBe("hop");
    expect(one.eyes).toBe(-2);
    expect(isMove("hop")).toBe(true);
    live(life, 3, () => nobody);
    life.step(0.1, beside(one, 1.2, riding), 0);
    expect(one.doing.name).not.toBe("hop");
  });

  it("gather to a dance in the street, and dance or cheer", () => {
    const life = createLife(60);
    const one = standing(life);
    const player = beside(one, 3, { dancing: true });
    const took = live(
      life,
      60,
      () => player,
      () => one.errand.kind === "greet",
    );
    expect(took).toBeGreaterThanOrEqual(0);
    expect(["groove", "cheer"]).toContain(one.doing.name);
  });

  it("wave to a newcomer now and then, and run after a star", () => {
    const greeted = (fame: number): Set<string> => {
      const kinds = new Set<string>();
      for (let seed = 1; seed < 9; seed += 1) {
        const life = createLife(40, seed);
        const one = standing(life);
        live(
          life,
          40,
          () => beside(one, 4, { fame }),
          () => {
            for (const { doing, errand } of life.folk) {
              if (errand.kind === "greet") kinds.add(doing.name);
              if (errand.kind === "follow") kinds.add("follow");
            }
            return false;
          },
        );
      }
      return kinds;
    };
    const quiet = greeted(0);
    expect([...quiet].some((name) => name.startsWith("wave"))).toBe(true);
    expect(quiet).not.toContain("follow");
    const loud = greeted(1);
    expect(loud).toContain("follow");
    expect(loud).toContain("cheer");
  });

  it("follow a star about, stop by them, and let them go when they are gone", () => {
    const life = createLife(40, 3);
    let star = beside(standing(life), 4, { fame: 1 });
    const follower = (): Folk | undefined =>
      life.folk.find((one) => one.errand.kind === "follow");
    live(
      life,
      120,
      () => star,
      () => follower() !== undefined,
    );
    const fan = follower();
    if (fan === undefined) throw new Error("nobody followed");
    live(
      life,
      8,
      () => star,
      () => Math.hypot(fan.x - star.x, fan.z - star.z) < 2.5,
    );
    life.step(0.1, star, 0);
    expect(fan.speed).toBe(0);
    expect(fan.doing.name).toMatch(/^(wave|cheer)/);
    star = { ...star, x: star.x + 60 };
    live(life, 2, () => star);
    expect(fan.errand.kind).not.toBe("follow");
  });

  it("say something fitting: their own lines, a fan's, a stranger's, a friend's, or nothing", () => {
    const life = createLife(12);
    const [nova, , , , five] = life.folk;
    if (nova === undefined || five === undefined) throw new Error("no folk");
    expect(lineOf(five, 4, 0)).toBeNull();
    five.speaking = true;
    const chat = lineOf(five, 4, 0);
    expect(chat).toMatch(/\w/);
    five.eyes = -2;
    const hello = lineOf(five, 4, 0);
    const fan = lineOf(five, 4, 1);
    nova.eyes = -2;
    expect(new Set([chat, hello, fan, lineOf(nova, 4, 0)]).size).toBe(4);
  });
});
