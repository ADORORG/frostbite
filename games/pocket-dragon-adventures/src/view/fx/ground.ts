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
  RingGeometry,
  Vector3,
} from "three";

import { groundAt, puddles, stepped } from "../../ground.ts";
import type { PlayState } from "../../rules/types.ts";
import { type Particles, sprays } from "./particles.ts";

// The ground answering the dragon's feet: dark still puddles that splash (a ring spreading over the water and droplets thrown up) when it
// steps in them, and pebbles kicked ahead of it on stone and gravel, bouncing and rolling to rest.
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
const rippleCount = 8;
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

export function buildGround(stone: MeshStandardMaterial): Ground {
  const group = new Group();
  group.name = "ground";
  const water = new Standard({
    color: "#25343d",
    metalness: 0.35,
    opacity: 0.62,
    roughness: 0.1,
    transparent: true,
  });
  for (const [index, puddle] of puddles.entries()) {
    const disc = new Mesh(
      new CircleGeometry(puddle.r / 1000, 28).rotateX(-Math.PI / 2),
      water,
    );
    disc.position.set(puddle.x / 1000, 0.012, puddle.z / 1000);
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
    return { age: 9, ring };
  });
  const pebbleMaterial = stone.clone();
  pebbleMaterial.color = new Color("#6e6a63");
  const mesh = new InstancedMesh(
    new DodecahedronGeometry(1, 0),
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
  let nextRipple = 0;
  let seenTick = -1;
  const matrix = new Matrix4();
  const scale = new Vector3();
  const axis = new Vector3(1, 0, 0.4).normalize();
  const spin = new Quaternion();
  const foot = new Vector3();
  return {
    group,
    update(state, previous, time, dt, dust) {
      if (state.tick !== seenTick && stepped(previous, state)) {
        const kind = groundAt(state.x, state.z);
        const facing = (state.facing * Math.PI) / 8;
        foot.set(
          state.x / 1000 + Math.sin(facing) * 0.35,
          0.02,
          state.z / 1000 - Math.cos(facing) * 0.35,
        );
        if (kind === "water") {
          const ripple = ripples[nextRipple % rippleCount];
          nextRipple += 1;
          if (ripple !== undefined) {
            ripple.age = 0;
            ripple.ring.position.copy(foot);
          }
          for (let k = 0; k < 6; k += 1)
            dust.emit(
              foot,
              scale.set(Math.sin(k * 2.1) * 0.9, 1.8, Math.cos(k * 2.1) * 0.9),
              sprays.splash,
              0.15,
            );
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
      for (const ripple of ripples) {
        ripple.age += dt;
        const k = ripple.age / 0.9;
        ripple.ring.visible = k < 1;
        if (k >= 1) continue;
        ripple.ring.scale.setScalar(0.12 + 0.8 * k);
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
          if (pebble.at.y < pebble.size) {
            pebble.at.y = pebble.size;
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
      water.roughness = 0.06 + 0.02 * Math.sin(time);
    },
  };
}
