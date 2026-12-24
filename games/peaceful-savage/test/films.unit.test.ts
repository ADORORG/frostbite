import { Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { type HeroId, heroIds } from "../src/rules/constants.ts";
import { walls } from "../src/rules/layout.ts";
import { jacketOf } from "../src/view/apart.ts";
import { buildFamily, type Family } from "../src/view/family.ts";
import { createExtras } from "../src/view/films/extras.ts";
import {
  type FilmId,
  type Filmed,
  films,
  type Scene,
} from "../src/view/films/films.ts";
import { shoot, type Shot, shotAt } from "../src/view/films/shots.ts";
import { handsShot } from "../src/view/hands-shot.ts";
import { groundAt } from "../src/view/world/ground.ts";

let family: Family;
beforeAll(() => {
  family = buildFamily(1, 0.2);
}, 60_000);

const ids = Object.keys(films) as FilmId[];
// Those with the family in places of their own; in the rest they are where the run has them.
const cast = ids.filter((id) => films[id].cast !== undefined);
const scene = (
  id: FilmId,
  since: number,
  more: Partial<Filmed> = {},
): Scene => ({
  characters: family.characters,
  film: { id, since, ...more },
  lead: { at: new Vector3(0, 0, 3), height: 1.4, hero: "kai", yaw: 0 },
  level: 1,
  party: ["zora", "heerah", "ali"],
  snake: new Vector3(0, 3, -15),
  time: since + 40,
});
const every = function* (id: FilmId): Generator<number> {
  for (let since = 0; since <= films[id].lasts; since += 0.1) yield since;
};
// Inside something solid, seen from above.
const inside = ({ x, z }: Vector3): boolean =>
  walls.some(
    (box) =>
      x * 1_000 > box.x0 &&
      x * 1_000 < box.x1 &&
      z * 1_000 > box.z0 &&
      z * 1_000 < box.z1,
  );
const floorUnder = ({ x, z }: Vector3): number => (z < 0 ? groundAt(x, z) : 0);

describe("the films of the story", () => {
  it("are shot from places a camera can be: in no wall, over the ground, through a lens, gliding between the cuts", () => {
    for (const id of ids)
      for (const by of id === "grow" || id === "kept" ? heroIds : ["kai"]) {
        let last: Vector3 | null = null;
        let cuts = 0;
        for (const since of every(id)) {
          const told = scene(id, since, { by: by as HeroId, suit: "see" });
          const { eye, fov, look } = films[id].shoot(told);
          const where = `${id} ${by} ${since.toFixed(1)}`;
          expect(eye.toArray().every(Number.isFinite), where).toBe(true);
          expect(eye.distanceTo(look), where).toBeGreaterThan(0.3);
          expect(fov, where).toBeGreaterThan(20);
          expect(fov, where).toBeLessThan(75);
          expect(eye.y - floorUnder(eye), where).toBeGreaterThan(0.1);
          // (Over a table is not in it.)
          if (eye.y - floorUnder(eye) < 1)
            expect(inside(eye), where).toBe(false);
          if (last !== null && eye.distanceTo(last) > 0.4) cuts += 1;
          last = eye;
        }
        expect(cuts, id).toBeLessThan(6);
      }
  });

  it("have the family apart from one another, in no wall, each with something to do", () => {
    for (const id of cast)
      for (const since of every(id)) {
        const told = scene(id, since, { by: "kai", suit: "light" });
        const there = heroIds.flatMap((hero) => {
          const one = films[id].cast?.(hero, told) ?? null;
          return one === null ? [] : [{ hero, one }];
        });
        expect(there.length, id).toBeGreaterThan(0);
        for (const { hero, one } of there) {
          const where = `${id} ${hero} ${since.toFixed(1)}`;
          expect(Number.isFinite(one.yaw), where).toBe(true);
          expect(inside(one.at), where).toBe(false);
          for (const { hero: other, one: near } of there)
            if (other !== hero)
              expect(one.at.distanceTo(near.at), where).toBeGreaterThan(0.24);
        }
      }
  });

  it("tell the world what to show, and give every kind of card of the deck its own move", () => {
    const at = (id: FilmId, since: number) =>
      films[id].world?.(scene(id, since));
    // The snake comes up, and stays up while its people go; then they are home.
    expect(at("snake", 2)?.rising).toBe(2);
    expect(at("ancestors", 1)?.letting).toBeGreaterThan(0);
    expect(at("ancestors", 1)?.home).toBeUndefined();
    expect(at("ancestors", 9)?.home).toBeGreaterThan(
      at("ancestors", 6)?.home ?? 9,
    );
    expect(at("jackets", 1)?.home).toBeUndefined();
    expect(at("jackets", films.jackets.lasts)?.home).toBeGreaterThan(2.6);
    for (const id of ["sparky", "family"] as const)
      expect(at(id, 3)?.sparkyAt).toBeInstanceOf(Vector3);
    const pose = (suit: Filmed["suit"]): string =>
      JSON.stringify(
        films.together.cast?.(
          "kai",
          scene("together", 2, { suit: suit ?? "see" }),
        )?.acting,
      );
    expect(new Set([pose("deep"), pose("light"), pose("see")]).size).toBe(3);
  });

  it("dress each of them when their own jacket comes, and all of them shine at the end", () => {
    const { cast: who, lasts } = films.jackets;
    const wearing = (since: number): HeroId[] =>
      heroIds.filter(
        (hero) => who?.(hero, scene("jackets", since))?.jacket === true,
      );
    expect(wearing(1)).toEqual([]);
    const dressed = [...every("jackets")].map((since) => wearing(since).length);
    expect(new Set(dressed)).toEqual(new Set([0, 1, 2, 3, 4]));
    expect(dressed).toEqual([...dressed].sort((a, b) => a - b));
    for (const hero of heroIds)
      expect(who?.(hero, scene("jackets", lasts))?.shine).toBeGreaterThan(0.9);
  });

  it("have their own things in the world, seen only while they play", () => {
    const extras = createExtras((hero) => jacketOf(family.characters, hero));
    const seen = (): string[] => {
      const out: string[] = [];
      extras.group.traverseVisible((one) => {
        if (one !== extras.group && "geometry" in one) out.push(one.uuid);
      });
      return out;
    };
    extras.update(null);
    expect(seen()).toEqual([]);
    for (const id of [
      "sparky",
      "jackets",
      "hologram",
      "grow",
      "kept",
    ] as const) {
      let most = 0;
      for (const since of every(id)) {
        extras.update(scene(id, since, { by: "kai" }));
        most = Math.max(most, seen().length);
      }
      expect(most, id).toBeGreaterThan(0);
      extras.update(null);
      expect(seen(), id).toEqual([]);
    }
    for (const id of ["snake", "family", "together", "ancestors"] as const) {
      extras.update(scene(id, 1));
      expect(seen(), id).toEqual([]);
    }
  });

  it("finish the hug, and bring the hands where they belong", () => {
    for (const id of ids)
      for (const since of [0, films[id].lasts / 2, films[id].lasts])
        expect(() => films[id].after?.(scene(id, since))).not.toThrow();
  });
});

describe("a shot", () => {
  const shots: readonly Shot[] = [
    {
      eye: [
        [0, 1, -9],
        [1, 1, -9],
      ],
      fov: [40, 30],
      look: [
        [0, 1, 0],
        [0, 1, 0],
      ],
      until: 2,
    },
    {
      eye: [
        [5, 1, -15],
        [5, 2, -15],
      ],
      fov: [50, 50],
      look: [
        [0, 1, 0],
        [0, 1, 0],
      ],
      until: 4,
    },
  ];
  it("holds until its time, glides from its beginning to its end, and rides over the ground where it is asked to", () => {
    expect([0, 1.9, 2, 3.9, 9].map((since) => shotAt(shots, since))).toEqual([
      0, 0, 1, 1, 1,
    ]);
    expect(shoot(shots, 0.5).eye.x).toBeLessThan(shoot(shots, 1.5).eye.x);
    expect(shoot(shots, 0.5).fov).toBeGreaterThan(shoot(shots, 1.5).fov);
    const hill = shoot(shots, 3, true).eye.y - shoot(shots, 3).eye.y;
    expect(hill).toBeCloseTo(groundAt(5, -15));
    // Nothing to shoot is still a picture.
    expect(shoot([], 1).fov).toBe(50);
  });

  it("of the hands is close and at the side with room: no wall behind the camera, nobody in the way", () => {
    const lead = {
      at: new Vector3(0, 0, 0),
      height: 1.4,
      hero: "kai",
      yaw: 0,
    } as const;
    const hands = new Vector3(0, 1, 0.35);
    const at = (more: {
      group?: { at: Vector3; height: number; hero: HeroId; yaw: number }[];
      other?: Vector3;
      walls?: { x0: number; x1: number; z0: number; z1: number }[];
    }): number => {
      const { distance, look, stand } = handsShot({
        group: [],
        hands,
        lead,
        walls: [],
        ...more,
      });
      if (stand === null || stand === undefined) throw new Error("no place");
      expect(stand.distanceTo(hands)).toBeLessThan(distance + 0.2);
      expect(look.y).toBeGreaterThan(hands.y);
      return Math.sign(stand.x);
    };
    const wall = (x: number) => ({
      x0: x * 1_000 - 50,
      x1: x * 1_000 + 50,
      z0: -4_000,
      z1: 4_000,
    });
    expect(at({ walls: [wall(0.6)] })).toBe(-1);
    expect(at({ walls: [wall(-0.6)] })).toBe(1);
    const beside = (x: number) => [
      {
        at: new Vector3(x, 0, 0.35),
        height: 1.6,
        hero: "ali" as const,
        yaw: 0,
      },
    ];
    expect(at({ group: beside(0.6) })).toBe(-1);
    expect(at({ group: beside(-0.6) })).toBe(1);
    expect(at({ other: new Vector3(0.6, 1, 0.35) })).toBe(-1);
    // Hanging at the lead's sides between two keys, they are looked for where they will be; and so with no hands to see yet.
    const low = handsShot({
      group: [],
      hands: new Vector3(0, 0.55, 0),
      lead,
      walls: [],
    });
    expect(low.look.y).toBeGreaterThan(0.9);
    expect(
      handsShot({ group: [], hands: null, lead, walls: [] }).look.z,
    ).toBeGreaterThan(0);
  });
});
