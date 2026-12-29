import { Mesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { effects } from "../src/audio.ts";
import { walls } from "../src/rules/layout.ts";
import { things } from "../src/rules/things.ts";
import { buildLiving } from "../src/view/living.ts";
import {
  buildCurtain,
  type Fall,
  hangs,
  hung,
} from "../src/view/world/curtain.ts";
import { createRooms } from "../src/view/world/rooms.ts";
import { antics } from "../src/view/world/toy-antics.ts";
import { buildToys, chest } from "../src/view/world/toys.ts";
import { led } from "./support/states.ts";

const tone = { value: 1 };
const still: Fall = { drawn: 0, push: 0, pushAt: 0, time: 0, trail: 0 };
const walker = (x: number, z: number, vx = 0, vz = 0) => ({
  vx,
  vz,
  x,
  y: 0,
  z,
});
const inWall = ({ x, z }: { x: number; z: number }): boolean =>
  walls.some(
    (box) =>
      x * 1_000 > box.x0 + 20 &&
      x * 1_000 < box.x1 - 20 &&
      z * 1_000 > box.z0 + 20 &&
      z * 1_000 < box.z1 - 20,
  );

describe("the toy chest", () => {
  it("lets its toys leap out one after another as the lid goes up; they come to rest on the floor, on their feet, clear of the walls", () => {
    const toys = buildToys(tone);
    const seen = (): Vector3[] =>
      toys.group.children
        .filter(({ visible }) => visible)
        .map(({ position }) => position.clone());
    toys.update(false, [], 0, 0.03);
    expect(seen()).toHaveLength(0);
    let highest = 0;
    let leaps = 0;
    let landed = 0;
    let time = 0;
    const run = (open: boolean, seconds: number): void => {
      for (let t = 0; t < seconds; t += 0.03) {
        time += 0.03;
        const { hard, leapt } = toys.update(open, [], time, 0.03);
        if (leapt) leaps += 1;
        landed = Math.max(landed, hard);
        highest = Math.max(highest, ...seen().map(({ y }) => y));
      }
    };
    run(true, 0.9);
    // Some are out already, and some are not.
    expect(seen().length).toBeGreaterThan(1);
    expect(seen().length).toBeLessThan(toys.group.children.length);
    run(true, 14);
    expect(leaps).toBe(toys.group.children.length);
    expect(highest).toBeGreaterThan(1.1);
    expect(landed).toBeGreaterThan(0.2);
    const rest = seen();
    expect(rest).toHaveLength(toys.group.children.length);
    for (const at of rest) {
      expect(at.y).toBeGreaterThan(0.05);
      expect(at.y).toBeLessThan(0.2);
      expect(at.z).toBeGreaterThan(chest.front);
      expect(inWall(at)).toBe(false);
    }
    // Upright, all but the top, which has run down and gone over.
    const leaning = toys.group.children.map(
      (toy) => new Vector3(0, 1, 0).applyQuaternion(toy.quaternion).y,
    );
    expect(leaning.filter((up) => up > 0.97)).toHaveLength(leaning.length - 1);
    // Done with what they do, they stay where they are.
    run(true, 1);
    seen().forEach((at, k) => {
      expect(at.distanceTo(rest[k] ?? new Vector3())).toBeLessThan(0.02);
    });
  });

  it("has them kicked about by whoever walks through them, and leaping home when the lid is shut", () => {
    const toys = buildToys(tone);
    let time = 0;
    const run = (open: boolean, seconds: number, x?: Vector3): void => {
      for (let t = 0; t < seconds; t += 0.03) {
        time += 0.03;
        const feet =
          x === undefined ? [] : [walker(x.x - 0.35 + t * 1.6, x.z, 1.6, 0)];
        toys.update(open, feet, time, 0.03);
      }
    };
    run(true, 13);
    const [first] = toys.group.children;
    if (first === undefined) throw new Error("no toys");
    const before = first.position.clone();
    run(true, 0.5, before);
    run(true, 3);
    expect(first.position.distanceTo(before)).toBeGreaterThan(0.15);
    run(false, 3);
    expect(toys.group.children.some(({ visible }) => visible)).toBe(false);
    // And out they come again.
    run(true, 2);
    expect(first.visible).toBe(true);
  });

  it("gives each toy something to do that dies away", () => {
    for (const antic of Object.values(antics))
      for (const t of [-0.3, 0, 1, 3, 5, 7, 9, 99]) {
        const { by, high, lean, on, turn } = antic(t, t, 0.1);
        for (const value of [by, high, lean, on, turn])
          expect(Number.isFinite(value)).toBe(true);
        expect(high).toBeGreaterThan(0.05);
        expect(Math.hypot(by, on)).toBeLessThan(1.3);
      }
    expect(antics.spin(2, 2, 0.1).lean).toBeLessThan(0.1);
    expect(antics.spin(20, 20, 0.1).lean).toBeGreaterThan(1);
    expect(antics.march(20, 20, 0.1).lean).toBeCloseTo(0);
    expect(antics.march(20, 20, 0.1).on).toBe(antics.march(30, 30, 0.1).on);
  });
});

describe("the curtains", () => {
  it("cover the whole sliding window down to the floor when drawn to, and gather at the ends when opened", () => {
    const way = { from: 6.5, to: 8.1 };
    expect(hung.x - hung.side).toBeLessThan(way.from - 0.5);
    expect(hung.x + hung.side).toBeGreaterThan(way.to + 0.5);
    const [inner, low] = hangs(0, 0, still);
    expect(Math.abs(inner)).toBeLessThan(0.03);
    expect(low).toBeLessThan(0.08);
    expect(hangs(1, 1, still)[1]).toBeGreaterThan(2.9);
    const open = { ...still, drawn: 1 };
    expect(hangs(0, 0.5, open)[0]).toBeGreaterThan(way.to - hung.x + 0.3);
    // The cloth is as long as ever: the folds are deeper, for being closer together.
    const deep = (fall: Fall): number =>
      Math.max(
        ...Array.from({ length: 200 }, (_, k) =>
          Math.abs(hangs(k / 199, 0.2, fall)[2]),
        ),
      );
    expect(deep(open)).toBeGreaterThan(deep(still));
    // The hem trails, and the rings do not.
    const swinging = { ...still, trail: 0.3 };
    expect(hangs(0.5, 0, swinging)[0] - hangs(0.5, 0, still)[0]).toBeCloseTo(
      0.3,
    );
    expect(hangs(0.5, 1, swinging)[0]).toBeCloseTo(hangs(0.5, 1, still)[0]);
    // Whoever goes through parts it where they are, and not at the far end.
    const brushed = { ...still, push: 1, pushAt: 0.2 };
    expect(hangs(0.2, 0, brushed)[0]).toBeGreaterThan(hangs(0.2, 0, still)[0]);
    expect(hangs(1, 0, brushed)[0]).toBeCloseTo(hangs(1, 0, still)[0], 2);
  });

  it("run along the pole on their rings, faster and slower, with the hem behind them, and rest", () => {
    const curtain = buildCurtain(tone);
    const cloth = (): number => {
      const [mesh] = curtain.group.children.filter(
        (one): one is Mesh => one instanceof Mesh,
      );
      const place = mesh?.geometry.getAttribute("position");
      return place === undefined ? Number.NaN : Math.abs(place.getX(0));
    };
    curtain.update(false, [], 0, 0.03);
    const shut = cloth();
    expect(shut).toBeLessThan(0.05);
    let time = 0;
    const paces: number[] = [];
    for (; time < 4; time += 0.03)
      paces.push(curtain.update(true, [walker(7, 12)], time, 0.03));
    expect(Math.max(...paces)).toBeGreaterThan(0.5);
    expect(paces.at(-1)).toBeLessThan(0.05);
    expect(cloth()).toBeGreaterThan(1.1);
    // Shut again, and somebody comes through the middle of them.
    for (; time < 9; time += 0.03) curtain.update(false, [], time, 0.03);
    expect(cloth()).toBeLessThan(0.06);
    curtain.update(false, [walker(7.35, 13.75), walker(2, 2)], time, 0.03);
    expect(cloth()).toBeGreaterThan(0.1);
  });
});

describe("the place that answers", () => {
  it("opens the chest and the curtains as the run says they are touched, and is heard", () => {
    const living = buildLiving(createRooms(), 0.1, false);
    const on = things.map(({ id }) => ["curtain", "toychest"].includes(id));
    const heard: string[] = [];
    for (let k = 0; k < 60; k += 1) {
      living.update({
        camera: null,
        dt: 0.05,
        feet: [{ at: new Vector3(-7.5, 0, 9), yaw: 0 }],
        state: led({ thingsOn: on, x: -7_500, z: 9_000 }),
        time: 1 + k * 0.05,
      });
      heard.push(...living.sounds());
    }
    expect(heard.filter((name) => name.startsWith("leap"))).toHaveLength(6);
    expect(heard.some((name) => name.startsWith("clack"))).toBe(true);
    for (const name of heard) expect(effects).toHaveProperty(name);
    const toys = living.group.getObjectByName("toys");
    expect(toys?.children.every(({ visible }) => visible)).toBe(true);
    expect(living.group.getObjectByName("curtain")).toBeDefined();
  });
});
