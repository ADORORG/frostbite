import { Matrix4, PointLight, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { effects } from "../src/audio.ts";
import type { News, PlayState } from "../src/rules/types.ts";
import { createAir } from "../src/view/fx/air.ts";
import { createFlame } from "../src/view/fx/flame.ts";
import { createPrints } from "../src/view/fx/prints.ts";
import { createRipples } from "../src/view/fx/ripples.ts";
import { buildLiving } from "../src/view/living.ts";
import { createTreading, inWater } from "../src/view/treading.ts";
import { burrowAt, breachAt, pace } from "../src/view/world/burrow.ts";
import { bowls } from "../src/view/world/fire.ts";
import { buildFlutter } from "../src/view/world/flutter.ts";
import { groundAt, pond } from "../src/view/world/ground.ts";
import { buildLitter } from "../src/view/world/litter.ts";
import { createRooms } from "../src/view/world/rooms.ts";
import { led } from "./support/states.ts";

const walker = (x: number, z: number, vx = 0, vz = 0) => ({
  vx,
  vz,
  x,
  y: 0,
  z,
});

describe("the air, the ground and the water", () => {
  it("fills with dust, sparks, embers and drops, each gone in its time", () => {
    const air = createAir();
    air.update(0.1);
    expect(air.points.visible).toBe(false);
    air.puff("dust", [0, 0, 0]);
    air.puff("spark", [1, 1, 1], [0, 2, 0], { count: 5, spread: 1 });
    air.puff("ember", [1, 1, 1]);
    air.puff("drop", [1, 1, 1]);
    air.update(0.05);
    expect(air.points.visible).toBe(true);
    const sizes = air.points.geometry.getAttribute("size");
    expect(sizes.getX(0)).toBeGreaterThan(0);
    for (let k = 0; k < 80; k += 1) air.update(0.05);
    expect(sizes.getX(0)).toBe(0);
    air.update(0.05);
    expect(air.points.visible).toBe(false);
  });

  it("keeps the prints of the last steps, gold or wet, and lets them fade; and rings on the water", () => {
    const prints = createPrints();
    prints.step(new Vector3(1, 0, 2), 0.4, true, "gold");
    prints.step(new Vector3(1, 0, 3), 0.4, false, "wet");
    prints.update(0.5);
    const looks = prints.mesh.geometry.getAttribute("look");
    expect(prints.mesh.visible).toBe(true);
    expect(looks.getX(1)).toBeGreaterThan(looks.getX(0));
    for (let k = 0; k < 20; k += 1) prints.update(0.5);
    expect(prints.mesh.visible).toBe(false);
    const ripples = createRipples();
    ripples.ring(new Vector3(0, 0, 0), 1);
    ripples.update(0.2);
    const [ring] = ripples.group.children;
    const wide = ring?.scale.x ?? 0;
    ripples.update(0.4);
    expect(ring?.scale.x).toBeGreaterThan(wide);
    ripples.update(2);
    expect(ring?.visible).toBe(false);
  });

  it("burns with a flame that turns to whoever looks, and is not there when it is out", () => {
    const flame = createFlame(1, 0.7, 1);
    flame.update(new Vector3(3, 1, 0), 1);
    expect(flame.mesh.rotation.y).toBeCloseTo(Math.PI / 2);
    flame.update(null, 0);
    expect(flame.mesh.visible).toBe(false);
  });

  it("knows where each foot comes down, and how lately it was in the water", () => {
    const steps = (
      x: number,
      z: number,
      vx: number,
      seconds: number,
      tread = createTreading(),
    ) => {
      const seen = [];
      for (let k = 0; k < seconds * 30; k += 1) {
        const step = tread(walker(x + (vx * k) / 30, z, vx), 1 / 30);
        if (step !== null) seen.push(step);
      }
      return seen;
    };
    expect(createTreading()(null, 1)).toBeNull();
    expect(createTreading()(walker(0, 0, 50), 1)).toBeNull();
    const walk = steps(-0.5, 9, 0.8, 4);
    expect(walk.length).toBe(4);
    expect(walk.map(({ left }) => left)).toEqual([true, false, true, false]);
    expect(
      walk.every(
        ({ on, running, wet }) => on === "floor" && !running && wet > 6,
      ),
    ).toBe(true);
    expect(steps(0, -3, 0, 1)).toEqual([]);
    expect(steps(0, -3, 2.4, 1)[0]).toMatchObject({
      on: "paved",
      running: true,
    });
    expect(steps(-9, -21, 1, 2)[0]?.on).toBe("turf");
    expect(inWater(pond.x, pond.z)).toBe(true);
    const tread = createTreading();
    expect(steps(pond.x, pond.z, 0.8, 1, tread)[0]).toMatchObject({
      on: "water",
      wet: 0,
    });
    expect(steps(-9, -21, 1, 2, tread)[0]?.wet).toBe(1);
  });
});

const frame = (state: PlayState, time: number, x: number, z: number) => ({
  camera: new Vector3(x, 2, z - 3),
  dt: 1 / 30,
  feet: [{ at: new Vector3(x, 0, z), yaw: 0 }],
  state,
  time,
});

describe("the place answering whoever walks in it", () => {
  const news = (kind: string, tick: number): News =>
    ({ detail: "", kind, tick }) as News;

  it("sends leaves up round the feet, and brings butterflies back with the colour", () => {
    const rooms = createRooms();
    const litter = buildLitter(rooms, 1);
    let sent = 0;
    for (let k = 0; k < 200; k += 1)
      sent += litter.update(
        [walker(-1.6, 1.5 + k * 0.05, 0, 1.5)],
        k / 30,
        1 / 30,
      );
    expect(sent).toBeGreaterThan(2);
    // Now and then one comes down where nobody is; and all come to rest.
    for (let k = 0; k < 600; k += 1)
      litter.update([walker(40, 40)], 7 + k / 30, 1 / 30);
    expect(litter.update([], 40, 0)).toBe(0);
    const flutter = buildFlutter();
    flutter.update(0.08, [], 0, 0.1);
    expect(flutter.mesh.visible).toBe(false);
    const size = () => {
      const matrix = new Matrix4();
      flutter.mesh.getMatrixAt(0, matrix);
      return matrix.getMaxScaleOnAxis();
    };
    for (let k = 0; k < 60; k += 1) flutter.update(0.9, [], k / 10, 0.1);
    expect(size()).toBeGreaterThan(0.1);
    // Come too near, it goes up out of reach.
    const matrix = new Matrix4();
    flutter.mesh.getMatrixAt(0, matrix);
    const at = new Vector3().setFromMatrixPosition(matrix);
    for (let k = 0; k < 20; k += 1) {
      flutter.mesh.getMatrixAt(0, matrix);
      const now = new Vector3().setFromMatrixPosition(matrix);
      flutter.update(0.9, [walker(now.x, now.z)], 6 + k / 10, 0.1);
    }
    flutter.mesh.getMatrixAt(0, matrix);
    expect(new Vector3().setFromMatrixPosition(matrix).y).toBeGreaterThan(at.y);
  });

  it("is heard: blocks knocked, leaves, and a fire catching when it is lit, not when it was already", () => {
    const living = buildLiving(createRooms(), 1, true);
    const [bowl] = bowls;
    if (bowl === undefined) throw new Error("no bowls");
    let time = 0;
    const walk = (
      state: PlayState,
      x: number,
      z: number,
      vx: number,
      frames: number,
    ) => {
      for (let k = 0; k < frames; k += 1)
        living.update(frame(state, (time += 1 / 30), x + (vx * k) / 30, z));
      return living.sounds();
    };
    const cold = led({ touchedTree: true });
    expect(
      walk(cold, -7, 9.25, 1.6, 40).some((one) => one.startsWith("clack")),
    ).toBe(true);
    expect(living.sounds()).toEqual([]);
    walk(cold, -12, -14, 0.9, 40);
    walk(cold, -4.4, -11.5, 2.4, 40);
    const lit = {
      ...cold,
      thingsOn: cold.thingsOn.map((_, k) => k === bowl.index),
    };
    const light = () => {
      let shining = 0;
      living.group.traverse((part) => {
        if (part instanceof PointLight) shining = part.intensity;
      });
      return shining;
    };
    walk(cold, 0, -9, 0, 5);
    expect(light()).toBe(0);
    expect(walk(lit, 0, -9, 0, 60)).toContain("fireCatch");
    expect(light()).toBeGreaterThan(3);
    expect(walk(lit, 0, -9, 0, 60)).not.toContain("fireCatch");
    for (const name of [
      "clackA",
      "bounceB",
      "clodA",
      "rustleB",
      "fireA",
      "fireCatch",
    ] as const)
      expect(effects[name].length).toBeGreaterThan(3);
    // Nobody is there before a run.
    living.update({ ...frame(cold, time, 0, 0), camera: null, feet: [] });
    // A fire already burning when it is first seen does not catch again.
    const later = buildLiving(createRooms(), 0.3, false, false);
    later.update(frame(lit, 0, 0, -9));
    later.update(frame(lit, 0.1, 0, -9));
    expect(later.sounds()).not.toContain("fireCatch");
  });

  it("shakes as the hill breaks open, and when the great snake goes by close under the grass", () => {
    const living = buildLiving(createRooms(), 0.2, false, false);
    const state = led();
    living.update(frame(state, 0, 0, 9));
    expect(living.shaking()).toBe(0);
    const time = 2;
    expect(breachAt(time)).toBeGreaterThan(0.5);
    const snake = burrowAt(time * pace);
    living.update(frame(state, time, snake.x, snake.z));
    const near = living.shaking();
    expect(near).toBeGreaterThan(0.03);
    const risen = { ...state, jackets: true, news: news("rise", 5) };
    living.update(frame(risen, time, 0, -14));
    expect(living.shaking()).toBeGreaterThan(near);
    living.update(frame(risen, time, 0, -14));
    expect(living.shaking()).toBe(0);
    expect(groundAt(0, -18)).toBeGreaterThan(1);
  });
});
