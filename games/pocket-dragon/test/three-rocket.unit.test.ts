import { Color, Fog, Matrix4, Scene, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { countdownTicks } from "../src/rules/woods/constants.ts";
import { sceneTicks } from "../src/rules/woods/scenes.ts";
import type { WoodsState } from "../src/rules/woods/types.ts";
import { burnShare, packedShare } from "../src/screen/rocket.ts";
import {
  flightOf,
  fogFar,
  fogNear,
  makeSky,
  night,
  rocketFoot,
  setSky,
  sunAt,
} from "../src/three/launch.ts";
import {
  cargoCount,
  chuteCurve,
  makeRocket,
  setRocket,
} from "../src/three/rocket.ts";
import { buildWorld } from "../src/three/world.ts";
import { baseOf, inLair, outside } from "./support/woods-outside.ts";

// DeFu's rocket leaving `share` of the way through its scene.
const leaving = (share: number): WoodsState =>
  inLair(
    {},
    {
      outcome: "launched",
      scene: { id: "launch", start: 0 },
      tick: Math.round(share * sceneTicks.launch),
    },
  );
const near = (one: readonly number[], other: readonly number[]): boolean =>
  one.every((value, at) => Math.abs(value - (other[at] ?? NaN)) < 1e-9);

describe("DeFu's rocket in three dimensions", () => {
  it("fills its glass with eggs as the countdown runs, rolls eggs down the tube from the factory while it loads, and shudders nearly full", () => {
    const rocket = makeRocket();
    const show = (state: WoodsState, working = true) =>
      setRocket(rocket, state, baseOf(state), working, 1.3);
    show(outside());
    expect(rocket.cargo.bodies.count).toBe(0);
    expect(rocket.chuteEggs.bodies.visible).toBe(false);
    expect(rocket.shield.visible).toBe(false);
    const half = inLair({}, { tick: countdownTicks / 2 });
    show(half);
    expect(rocket.cargo.bodies.count).toBe(cargoCount / 2);
    expect(rocket.cargo.spots.count).toBe(3 * (cargoCount / 2));
    expect(rocket.chuteEggs.bodies.visible).toBe(true);
    expect(rocket.shield.visible).toBe(true);
    expect(rocket.body.rotation.z).toBeCloseTo(0);
    expect(rocket.glass.scale.x).toBeCloseTo(0.43);
    const placed = new Matrix4();
    rocket.chuteEggs.bodies.getMatrixAt(0, placed);
    const rolling = new Vector3().setFromMatrixPosition(placed);
    expect(
      rolling.distanceTo(chuteCurve.getPoint((1.3 * 0.4) % 1)),
    ).toBeLessThan(1e-6);
    show(half, false);
    expect(rocket.shield.visible).toBe(false);
    show(inLair({}, { tick: countdownTicks - 30 }));
    expect(rocket.cargo.bodies.count).toBe(cargoCount);
    expect(Math.abs(rocket.body.rotation.z)).toBeGreaterThan(0.01);
    expect(rocket.glass.scale.x).toBeGreaterThan(0.43);
    show(inLair({}, { tick: countdownTicks }));
    expect(rocket.chuteEggs.bodies.visible).toBe(false);
  });

  it("lifts off once its last eggs are in, flies to the sun pointing the way it goes, and is gone once it burns up there", () => {
    expect(flightOf(0).at).toEqual(rocketFoot);
    expect(flightOf(packedShare).at).toEqual(rocketFoot);
    expect([flightOf(0).heading[0], flightOf(0).heading[2]]).toEqual([0, 0]);
    expect(near(flightOf(burnShare).at, sunAt)).toBe(true);
    expect(flightOf(0.4).way).toBeGreaterThan(flightOf(0.3).way);
    const rocket = makeRocket();
    const fly = (state: WoodsState) =>
      setRocket(rocket, state, baseOf(state), true, 2);
    fly(leaving(0.05));
    expect(rocket.flame.visible).toBe(false);
    expect(rocket.root.position.toArray()).toEqual([...rocketFoot]);
    expect(Math.abs(rocket.body.rotation.z)).toBeGreaterThan(0.01);
    expect(rocket.shield.visible).toBe(false);
    fly(leaving(packedShare * 0.8));
    expect(rocket.flame.visible).toBe(true);
    const lit = rocket.flame.scale.y;
    fly(leaving(0.4));
    expect(rocket.flame.scale.y).toBeGreaterThan(lit);
    const flight = flightOf(
      Math.round(0.4 * sceneTicks.launch) / sceneTicks.launch,
    );
    expect(near(rocket.root.position.toArray(), flight.at)).toBe(true);
    const pointing = new Vector3(0, 1, 0).applyQuaternion(
      rocket.root.quaternion,
    );
    expect(
      pointing.distanceTo(new Vector3(...flight.heading).normalize()),
    ).toBeLessThan(1e-6);
    expect(rocket.root.visible).toBe(true);
    fly(leaving(burnShare + 0.01));
    expect(rocket.root.visible).toBe(false);
    fly(inLair());
    expect(rocket.root.visible).toBe(true);
    expect(rocket.root.quaternion.w).toBe(1);
  });

  it("shows the sun and stars only while it leaves, the night deepening and the fog lifting, and flashes the sky white as it burns up", () => {
    const scene = new Scene();
    scene.background = new Color(night);
    const fog = new Fog(night, fogNear, fogFar);
    scene.fog = fog;
    const sky = makeSky();
    const brightness = (): number =>
      scene.background instanceof Color
        ? scene.background.r + scene.background.g + scene.background.b
        : NaN;
    const dark = brightness();
    setSky(sky, scene, null, 0);
    expect(sky.root.visible).toBe(false);
    setSky(sky, scene, 0.5, 0);
    expect(sky.root.visible).toBe(true);
    expect(fog.far).toBeGreaterThan(fogFar + 50);
    expect(brightness()).toBeLessThan(dark);
    expect(sky.starPaint.opacity).toBeCloseTo(1);
    expect(sky.sparks.visible).toBe(false);
    setSky(sky, scene, burnShare, 0);
    expect(brightness()).toBeGreaterThan(2);
    expect(sky.sun.scale.x).toBeGreaterThan(1.3);
    setSky(sky, scene, burnShare + 0.1, 0);
    expect(sky.sparks.visible).toBe(true);
    const places = sky.sparks.geometry.getAttribute("position");
    expect(
      Math.hypot(places.getX(0), places.getY(0), places.getZ(0)),
    ).toBeGreaterThan(3);
    setSky(sky, scene, 1, 0);
    expect(brightness()).toBeLessThan(dark);
    expect(sky.sparks.visible).toBe(false);
    setSky(sky, scene, null, 0);
    expect([fog.near, fog.far]).toEqual([fogNear, fogFar]);
  });

  it("is part of the world, whose sky is the rocket's while it leaves and the night's again after", () => {
    const world = buildWorld();
    const { fog } = world.scene;
    const launch = leaving(0.6);
    world.show(launch, baseOf(launch), 1, 0.1);
    expect(fog instanceof Fog && fog.far).toBeGreaterThan(fogFar);
    const back = inLair();
    world.show(back, baseOf(back), 2, 0.1);
    expect(fog instanceof Fog && fog.far).toBe(fogFar);
  });
});
