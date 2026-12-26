import {
  CircleGeometry,
  Color,
  DodecahedronGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  MeshStandardMaterial as Standard,
  Quaternion,
  RepeatWrapping,
  RingGeometry,
  DataTexture,
  Vector2,
  Vector3,
} from "three";

import { groundAt, puddles, stepped } from "../../ground.ts";
import { faced } from "../world/faced.ts";
import { heightAt } from "../world/relief.ts";
import { createPrints } from "./prints.ts";
import type { PlayState } from "../../rules/types.ts";
import { type Particles, sprays } from "./particles.ts";

// The ground answering the dragon's feet: dark still puddles that splash (a ring spreading over the water and droplets thrown up) when it
// steps in them, higher the harder it goes in: a crown of
// water as it lands from a hop, a bow wave as it rolls through, and pebbles kicked ahead of it on stone and gravel, bouncing and rolling to rest.
export interface Ground {
  readonly group: Group;
  update(
    state: PlayState,
    previous: PlayState,
    time: number,
    dt: number,
    dust: Particles,
  ): void;
}

const pebbleCount = 20;
const rippleCount = 12;
const gravity = 9.8;
const hidden = new Matrix4().makeScale(0, 0, 0);

interface Pebble {
  readonly at: Vector3;
  readonly velocity: Vector3;
  readonly turn: Quaternion;
  spin: number;
  size: number;
  age: number;
}

const random = (n: number): number => {
  const s = Math.sin(n * 78.233 + 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

// A small normal map of gentle ripples for the puddles' shiver.
function shiver(): DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const a = (x / size) * Math.PI * 2;
      const b = (y / size) * Math.PI * 2;
      const nx = Math.cos(a * 3 + Math.sin(b * 2)) * 0.5;
      const ny = Math.cos(b * 4 + Math.sin(a * 3)) * 0.5;
      const i = (y * size + x) * 4;
      data[i] = Math.round(128 + nx * 60);
      data[i + 1] = Math.round(128 + ny * 60);
      data[i + 2] = 255;
      data[i + 3] = 255;
    }
  const texture = new DataTexture(data, size, size);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.needsUpdate = true;
  return texture;
}

export function buildGround(stone: MeshStandardMaterial): Ground {
  const group = new Group();
  group.name = "ground";
  // Still, dark water with a slow shiver across it, and edges as ragged as the stones it lies on.
  const water = new Standard({
    color: "#1b262d",
    envMapIntensity: 0.55,
    metalness: 0,
    normalMap: shiver(),
    normalScale: new Vector2(0.25, 0.25),
    opacity: 0.8,
    roughness: 0.3,
    transparent: true,
  });
  for (const [index, puddle] of puddles.entries()) {
    const shape = new CircleGeometry(puddle.r / 1000, 40);
    const rim = shape.getAttribute("position");
    for (let i = 1; i < rim.count; i += 1) {
      const a = Math.atan2(rim.getY(i), rim.getX(i));
      const k =
        0.78 +
        0.22 * Math.sin(a * 3 + index) +
        0.1 * Math.sin(a * 7 + index * 2);
      rim.setXY(i, rim.getX(i) * k, rim.getY(i) * k);
    }
    const disc = new Mesh(shape.rotateX(-Math.PI / 2), water);
    const x = puddle.x / 1000;
    const z = puddle.z / 1000;
    disc.position.set(x, heightAt(x, z) + 0.022, z);
    disc.scale.set(1, 1, 0.75 + random(index) * 0.4);
    disc.rotation.y = random(index + 5) * Math.PI;
    disc.receiveShadow = true;
    group.add(disc);
  }
  const ripples = Array.from({ length: rippleCount }, () => {
    const ring = new Mesh(
      new RingGeometry(0.85, 1, 32).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({
        color: new Color("#cfe8ff"),
        depthWrite: false,
        opacity: 0,
        transparent: true,
      }),
    );
    ring.visible = false;
    group.add(ring);
    return { age: 9, ring, size: 1 };
  });
  const pebbleMaterial = stone.clone();
  pebbleMaterial.color = new Color("#6e6a63");
  const mesh = new InstancedMesh(
    faced(new DodecahedronGeometry(1, 0), 0.1),
    pebbleMaterial,
    pebbleCount,
  );
  mesh.castShadow = true;
  group.add(mesh);
  const pebbles: Pebble[] = Array.from({ length: pebbleCount }, () => ({
    age: 99,
    at: new Vector3(),
    size: 0,
    spin: 0,
    turn: new Quaternion(),
    velocity: new Vector3(),
  }));
  let nextPebble = 0;
  const prints = createPrints();
  group.add(prints.group);
  let nextRipple = 0;
  let seenTick = -1;
  const matrix = new Matrix4();
  const scale = new Vector3();
  const axis = new Vector3(1, 0, 0.4).normalize();
  const spin = new Quaternion();
  const foot = new Vector3();
  // Water thrown up where the foot is: a ring of drops leaning outward, a few straight up the middle, and rings spreading over the pool.
  const splash = (power: number, dust: Particles): void => {
    for (let k = 0; k < (power > 2 ? 3 : 1); k += 1) {
      const ripple = ripples[nextRipple % rippleCount];
      nextRipple += 1;
      if (ripple === undefined) continue;
      ripple.age = -0.14 * k;
      ripple.size = 0.7 + 0.45 * power;
      ripple.ring.position.copy(foot);
    }
    const drops = Math.round(11 * power);
    for (let k = 0; k < drops; k += 1) {
      const out = k % 4 === 0 ? 0.25 : 0.9 + 0.5 * random(k + nextRipple);
      dust.emit(
        foot,
        scale.set(
          Math.sin(k * 2.4) * out * Math.sqrt(power),
          (1.5 + 1.1 * random(k * 3 + nextRipple)) * (0.75 + 0.3 * power),
          Math.cos(k * 2.4) * out * Math.sqrt(power),
        ),
        k % 3 === 0 ? sprays.spray : sprays.splash,
        0.15,
      );
    }
  };
  return {
    group,
    update(state, previous, time, dt, dust) {
      // Into the water, harder than a step: down from a hop, or rolling through it.
      if (
        state.tick !== seenTick &&
        state.airborne === 0 &&
        groundAt(state.x, state.z) === "water"
      ) {
        foot.set(state.x / 1000, 0, state.z / 1000);
        foot.y = heightAt(foot.x, foot.z) + 0.02;
        if (previous.airborne > 0) splash(3, dust);
        else if (state.rolling > 0 && state.tick % 3 === 0) splash(1.6, dust);
      }
      if (state.tick !== seenTick && stepped(previous, state)) {
        const kind = groundAt(state.x, state.z);
        const facing = (state.facing * Math.PI) / 8;
        foot.set(
          state.x / 1000 + Math.sin(facing) * 0.35,
          0,
          state.z / 1000 - Math.cos(facing) * 0.35,
        );
        foot.y = heightAt(foot.x, foot.z) + 0.02;
        prints.step(foot, facing, kind === "water");
        if (kind === "water") {
          splash(state.running ? 1.4 : 1, dust);
        } else if (
          (kind === "gravel" || kind === "stone") &&
          random(state.tick) < (kind === "gravel" ? 0.45 : 0.18)
        ) {
          const pebble = pebbles[nextPebble % pebbleCount];
          nextPebble += 1;
          if (pebble !== undefined) {
            const r = random(state.tick + 3);
            pebble.age = 0;
            pebble.size = 0.025 + r * 0.03;
            pebble.spin = 8 + r * 10;
            pebble.at.copy(foot).setY(pebble.size);
            pebble.velocity.set(
              Math.sin(facing) * (1.4 + r * 1.4) + (r - 0.5) * 0.8,
              0.9 + r * 1.2,
              -Math.cos(facing) * (1.4 + r * 1.4) + (r - 0.5) * 0.8,
            );
          }
        }
      }
      seenTick = state.tick;
      prints.update(dt);
      const normal = water.normalMap;
      if (normal !== null) normal.offset.set(time * 0.01, time * 0.007);
      for (const ripple of ripples) {
        ripple.age += dt;
        const k = ripple.age / 0.9;
        ripple.ring.visible = k >= 0 && k < 1;
        if (k < 0 || k >= 1) continue;
        ripple.ring.scale.setScalar(0.12 + 0.8 * k * ripple.size);
        const material = ripple.ring.material;
        if (material instanceof MeshBasicMaterial)
          material.opacity = 0.55 * (1 - k);
      }
      pebbles.forEach((pebble, index) => {
        pebble.age += dt;
        if (pebble.age > 6) {
          mesh.setMatrixAt(index, hidden);
          return;
        }
        if (pebble.velocity.lengthSq() > 1e-4) {
          pebble.velocity.y -= gravity * dt;
          pebble.at.addScaledVector(pebble.velocity, dt);
          const floor = heightAt(pebble.at.x, pebble.at.z) + pebble.size;
          if (pebble.at.y < floor) {
            pebble.at.y = floor;
            pebble.velocity.y *= -0.35;
            pebble.velocity.x *= 0.7;
            pebble.velocity.z *= 0.7;
            pebble.spin *= 0.6;
            if (Math.abs(pebble.velocity.y) < 0.25)
              pebble.velocity.set(0, 0, 0);
          }
          pebble.turn.premultiply(
            spin.setFromAxisAngle(axis, pebble.spin * dt),
          );
        }
        const fade = Math.min(1, (6 - pebble.age) / 0.8);
        matrix.compose(
          pebble.at,
          pebble.turn,
          scale.setScalar(pebble.size * fade),
        );
        mesh.setMatrixAt(index, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      water.roughness = 0.3 + 0.03 * Math.sin(time);
    },
  };
}
