import {
  BoxGeometry,
  DoubleSide,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { crackedWalls, scrolls } from "../../rules/secrets.ts";
import { blocksOf, crackOf, random, vineOf } from "./cracked.ts";
import { has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import { type Particles, sprays } from "../fx/particles.ts";

// The Depths' secrets drawn: each cracked wall is a wall of heavy blocks with a glowing crack running up it, and when it breaks the
// blocks are thrown into the nook behind in a burst of dust and lie there as rubble; each clue scroll is a rolled parchment on wooden
// rollers, floating and turning in a warm light until it is picked up, when it shrinks away in a spray of sparks.
export interface Secrets {
  readonly group: Group;
  // Moves everything on; returns how hard the ground shakes.
  update(
    state: PlayState,
    time: number,
    dt: number,
    fire: Particles,
    dust: Particles,
  ): number;
}

const gravity = 9.8;
const metres = (mm: number): number => mm / 1000;
// Which way (x, z) each wall's blocks fly when it breaks: into its nook, away from where it was hit.
const into: readonly (readonly [number, number])[] = [
  [-1, 0],
  [0, 1],
  [1, 0],
];

export function buildSecrets(stone: MeshStandardMaterial): Secrets {
  const group = new Group();
  group.name = "secrets";
  const blocks = crackedWalls.flatMap((_, wall) => blocksOf(wall));
  const blockMaterial = stone.clone();
  blockMaterial.color = new Color("#8d877d");
  const mesh = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    blockMaterial,
    blocks.length,
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const glow = new MeshStandardMaterial({
    color: "#2a1006",
    emissive: new Color("#ff6a1a"),
    emissiveIntensity: 1.4,
  });
  const cracks = crackedWalls.map((_, wall) => new Mesh(crackOf(wall), glow));
  const vineGlow = new MeshStandardMaterial({
    color: "#1d4a2a",
    emissive: new Color("#4dffb0"),
    emissiveIntensity: 1.2,
    roughness: 0.6,
    side: DoubleSide,
  });
  const vinesOver = crackedWalls.map(
    (_, wall) => new Mesh(vineOf(wall), vineGlow),
  );
  group.add(mesh, ...cracks, ...vinesOver);
  // The scrolls: parchment on two wooden rollers.
  const parchment = new MeshStandardMaterial({
    color: "#efe2bf",
    emissive: new Color("#ffcf7a"),
    emissiveIntensity: 0.35,
    roughness: 0.85,
  });
  const wood = new MeshStandardMaterial({ color: "#6b4424", roughness: 0.7 });
  const scrollMeshes = scrolls.map((spot) => {
    const roll = new Group();
    const paper = new Mesh(
      new CylinderGeometry(0.06, 0.06, 0.34, 14).rotateZ(Math.PI / 2),
      parchment,
    );
    const knobs = new Mesh(
      mergeGeometries([
        new SphereGeometry(0.035, 8, 6).translate(0.2, 0, 0),
        new SphereGeometry(0.035, 8, 6).translate(-0.2, 0, 0),
        new CylinderGeometry(0.015, 0.015, 0.44, 6).rotateZ(Math.PI / 2),
      ]) ?? new BufferGeometry(),
      wood,
    );
    roll.add(paper, knobs);
    roll.position.set(metres(spot.x), 0.6, metres(spot.z));
    group.add(roll);
    return roll;
  });
  const brokenAt = crackedWalls.map(() => Number.NaN);
  const takenAt = scrolls.map(() => Number.NaN);
  let first = true;
  const matrix = new Matrix4();
  const scale = new Vector3();
  const puff = new Vector3();
  let shake = 0;
  const place = (): void => {
    blocks.forEach((block, index) => {
      matrix.compose(block.at, block.turn, scale.copy(block.size));
      mesh.setMatrixAt(index, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  place();
  return {
    group,
    update(state, time, dt, fire, dust) {
      glow.emissiveIntensity = 1.1 + 0.6 * Math.sin(time * 2.4);
      vineGlow.emissiveIntensity = 1.1 + 0.7 * Math.sin(time * 1.6);
      crackedWalls.forEach((_, wall) => {
        const down = has(state.broken, wall);
        const crack = cracks[wall];
        if (crack !== undefined) crack.visible = !down;
        const vine = vinesOver[wall];
        if (vine !== undefined) vine.visible = !down;
        // A cloud of dust rolls out while it comes down.
        const since = time - (brokenAt[wall] ?? Number.NaN);
        const box = crackedWalls[wall];
        if (down && since < 1.8 && box !== undefined)
          for (let k = 0; k < 3; k += 1) {
            const r = random(time * 97 + k);
            dust.emit(
              puff.set(
                (box.x0 + (box.x1 - box.x0) * r) / 1000,
                0.3 + random(time * 31 + k) * 2.4,
                (box.z0 + (box.z1 - box.z0) * (1 - r)) / 1000,
              ),
              scale.set(
                random(k + time) - 0.5,
                0.6,
                random(k * 3 + time) - 0.5,
              ),
              sprays.dust,
              0.5,
            );
          }
        if (!down) {
          if (!Number.isNaN(brokenAt[wall] ?? 0)) {
            // A new run: the wall stands again.
            brokenAt[wall] = Number.NaN;
            for (const block of blocks)
              if (block.wall === wall) {
                block.at.copy(block.home);
                block.turn.identity();
                block.velocity.set(0, 0, 0);
              }
          }
          return;
        }
        if (!Number.isNaN(brokenAt[wall] ?? 0)) return;
        brokenAt[wall] = first ? time - 9 : time;
        const [dx, dz] = into[wall] ?? [0, 0];
        for (const [index, block] of blocks.entries()) {
          if (block.wall !== wall) continue;
          const kick = first ? 0 : 1;
          // It caves in where it stands: the blocks slump and tumble down, spilling a little to either side, mostly into the nook.
          const side = random(index + 5) < 0.7 ? 1 : -1;
          block.velocity.set(
            (side * dx * (0.4 + random(index) * 1.4) +
              (random(index + 7) - 0.5) * 0.6) *
              kick,
            (0.2 + random(index + 3) * 0.9) * kick,
            (side * dz * (0.4 + random(index) * 1.4) +
              (random(index + 9) - 0.5) * 0.6) *
              kick,
          );
          block.delay = first
            ? 0
            : random(index + 13) * 0.5 + (block.home.y < 0.8 ? 0 : 0.1);
          block.spin.set(
            random(index + 1) * 6 - 3,
            random(index + 2) * 6 - 3,
            random(index + 4) * 6 - 3,
          );
          if (first) {
            // Already down when the view first saw it: lying as rubble.
            block.at.set(
              block.home.x + dx * (0.6 + random(index) * 1.6),
              block.size.y / 2,
              block.home.z + dz * (0.6 + random(index) * 1.6),
            );
          }
        }
        if (!first) shake = 0.16;
      });
      // The thrown blocks fall, bounce and settle.
      const turn = new Quaternion();
      for (const block of blocks) {
        if (!has(state.broken, block.wall)) continue;
        if (block.delay > 0) {
          block.delay -= dt;
          continue;
        }
        if (block.velocity.lengthSq() < 1e-6 && block.at.y <= block.size.y)
          continue;
        block.velocity.y -= gravity * dt;
        block.at.addScaledVector(block.velocity, dt);
        const rest = block.size.y / 2;
        if (block.at.y < rest) {
          block.at.y = rest;
          block.velocity.y *= -0.25;
          block.velocity.x *= 0.6;
          block.velocity.z *= 0.6;
          block.spin.multiplyScalar(0.5);
          if (Math.abs(block.velocity.y) < 0.4) block.velocity.set(0, 0, 0);
        }
        turn.setFromAxisAngle(
          scale.copy(block.spin).normalize(),
          block.spin.length() * dt,
        );
        if (block.spin.lengthSq() > 1e-6) block.turn.premultiply(turn);
      }
      place();
      // The scrolls float and turn, and go when picked up.
      scrollMeshes.forEach((roll, index) => {
        const taken = has(state.scrolls, index);
        if (!taken) {
          takenAt[index] = Number.NaN;
          roll.visible = true;
          roll.scale.setScalar(1);
          roll.position.y = 0.6 + 0.08 * Math.sin(time * 1.8 + index);
          roll.rotation.set(0, time * 0.9 + index, 0.15);
          return;
        }
        if (Number.isNaN(takenAt[index] ?? 0)) {
          takenAt[index] = first ? time - 9 : time;
          if (!first)
            for (let k = 0; k < 10; k += 1)
              fire.emit(
                roll.position,
                scale.set(Math.sin(k) * 1.2, 1.5, Math.cos(k) * 1.2),
                sprays.spark,
                0.1,
              );
        }
        const gone = Math.min(1, (time - (takenAt[index] ?? 0)) / 0.4);
        roll.scale.setScalar(Math.max(0.001, 1 - gone));
        roll.visible = gone < 1;
      });
      first = false;
      const now = shake;
      shake *= Math.exp(-6 * dt);
      return now;
    },
  };
}
