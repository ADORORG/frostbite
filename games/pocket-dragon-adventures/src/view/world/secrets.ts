import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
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

import { type RoomId, roomIds } from "../../rules/level.ts";
import { crackedWalls, scrolls } from "../../rules/secrets.ts";
import { has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { smooth } from "../paint.ts";
import { blockShape, blocksOf, into, random } from "./cracked.ts";
import { faultThrough } from "./fault.ts";
import { heights, type Stretch, stretchesOf } from "./halls.ts";
import { ivyOver } from "./ivy.ts";
import { surfacing } from "./stone.ts";
import { reliefWall } from "./walling.ts";

// The Depths' secrets drawn: each weak wall is the hall's own rock with a fault through it, light of every colour running in its cracks,
// and when it breaks it comes down as heavy pieces of rock into the nook behind, in a burst of dust, and lies there as rubble; each clue
// scroll is a rolled parchment on wooden rollers, floating and turning in a warm light until it is picked up, when it shrinks away in a
// spray of sparks.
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
// The stretch of hall wall each weak wall fills: the way into its nook, as seen from the hall.
const nooks: readonly RoomId[] = ["beamNook", "cryptNook", "shrineNook"];
export function weakWalls(): readonly (Stretch & { height: number })[] {
  return nooks.map((nook) => {
    const found = roomIds
      .flatMap((id) => (id === nook ? [] : stretchesOf(id)))
      .find((stretch) => stretch.opening === nook);
    if (found === undefined) throw new Error(`no way into ${nook}`);
    return { ...found, height: heights[nook] };
  });
}

// How near the dragon is to a wall's middle: 0 far off, 1 at its foot.
const closeTo = (state: PlayState, at: Vector3): number =>
  1 - smooth(1.8, 11, Math.hypot(state.x / 1000 - at.x, state.z / 1000 - at.z));

export function buildSecrets(stone: MeshStandardMaterial): Secrets {
  const group = new Group();
  group.name = "secrets";
  const blocks = crackedWalls.flatMap((_, wall) => blocksOf(wall));
  const mesh = new InstancedMesh(blockShape(), stone, blocks.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  // Whole, each is the hall's own wall run through by a fault, with ivy hanging over its edges.
  const hall = new MeshStandardMaterial({ ...surfacing("wall") });
  const leaves = new MeshStandardMaterial({
    roughness: 0.72,
    side: DoubleSide,
    vertexColors: true,
  });
  const whole = weakWalls().map(({ a, b, height, out }, wall) => {
    const from = new Vector3(metres(a[0]), 0, metres(a[1]));
    const to = new Vector3(metres(b[0]), 0, metres(b[1]));
    const at = from.clone().lerp(to, 0.5).setY(1.3);
    const fault = faultThrough(hall, at, out[0] === 0);
    const face = new Mesh(
      reliefWall({ a, b, bottom: 0, out, top: height }, 0.125),
      fault.material,
    );
    face.receiveShadow = true;
    const ivy = new Mesh(
      ivyOver(from, to, new Vector3(-out[0], 0, -out[1]), height, wall + 1),
      leaves,
    );
    ivy.castShadow = true;
    const standing = new Group();
    standing.add(face, ivy);
    group.add(standing);
    return { at, fault, standing };
  });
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
      // Out of sight until the wall comes down.
      const there = !Number.isNaN(brokenAt[block.wall] ?? Number.NaN);
      matrix.compose(
        block.at,
        block.turn,
        there ? scale.copy(block.size) : scale.setScalar(0),
      );
      mesh.setMatrixAt(index, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  place();
  return {
    group,
    update(state, time, dt, fire, dust) {
      for (const [wall, { at, fault }] of whole.entries()) {
        if (has(state.broken, wall)) continue;
        const close = closeTo(state, at);
        fault.time.value += dt * (0.7 + 1.1 * close);
        fault.power.value = state.vision > 0 ? 1.6 : 0.3 + 0.95 * close;
      }
      crackedWalls.forEach((_, wall) => {
        const down = has(state.broken, wall);
        const standing = whole[wall]?.standing;
        if (standing !== undefined) standing.visible = !down;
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
