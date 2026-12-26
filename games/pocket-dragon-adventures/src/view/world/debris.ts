import {
  InstancedMesh,
  Matrix4,
  type MeshStandardMaterial,
  Vector3,
} from "three";

import { ask } from "../../heard.ts";
import { crackedWalls } from "../../rules/secrets.ts";
import { has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { blockShape, blocksOf, into, random } from "./cracked.ts";
import { heightAt } from "./relief.ts";
import { asleep, keep, roundOf, tumble, wake } from "./tumble.ts";

// What a weak wall leaves behind: heavy pieces of rock with a weight to them. They drop where the wall stood, knock one another about and come
// to rest in a heap; and from then on the dragon shoulders them aside as it walks, runs into them and sends them rolling, and the heap
// slumps after them. It is all only to look at: nothing here stops the dragon, and the run knows nothing of it.
export interface Debris {
  readonly mesh: InstancedMesh;
  // Moves it on; returns how hard a wall just coming down shakes the ground.
  update(
    state: PlayState,
    time: number,
    dt: number,
    dust: Particles,
    // Whether the walls already down were down before anybody looked.
    first: boolean,
  ): number;
}

const shoulder = 0.42;
const tall = 0.95;
const metres = (mm: number): number => mm / 1000;
const spare = new Vector3();
const side = new Vector3();
const matrix = new Matrix4();

export function createDebris(stone: MeshStandardMaterial): Debris {
  const blocks = crackedWalls.flatMap((_, wall) => blocksOf(wall));
  const mesh = new InstancedMesh(blockShape(), stone, blocks.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const heaps = crackedWalls.map((_, wall) =>
    blocks.filter((block) => block.wall === wall),
  );
  const downAt = crackedWalls.map(() => Number.NaN);
  const was = new Vector3();
  let clacked = -9;
  let shake = 0;

  // Shoved by the dragon: out of its way, and off with the speed it was struck at.
  const shoved = (state: PlayState, time: number, dt: number): void => {
    const [hx, hz] = [metres(state.x), metres(state.z)];
    side.set(hx - was.x, 0, hz - was.z);
    // (A dragon put down somewhere else has not run there.)
    const ran = side.length() || 1;
    const speed = ran >= 1 ? 0 : ran / Math.max(1e-3, dt);
    was.set(hx, 0, hz);
    if (state.airborne > 0 || state.aloft) return;
    const ground = heightAt(hx, hz);
    const reach = shoulder + (state.rolling > 0 ? 0.16 : 0);
    heaps.forEach((heap, wall) => {
      if (!has(state.broken, wall)) return;
      for (const block of heap) {
        const [dx, dz] = [block.at.x - hx, block.at.z - hz];
        const far = Math.hypot(dx, dz) || 0.01;
        const need = reach + roundOf(block) - far;
        if (need <= 0 || block.at.y > ground + tall + roundOf(block)) continue;
        const [nx, nz] = [dx / far, dz / far];
        block.at.x += nx * need;
        block.at.z += nz * need;
        keep(block);
        wake(block);
        // It goes the way the dragon does, and out to the side it was caught on; lighter ones further.
        const push = Math.min(4.2, speed * 0.62) * (0.24 / roundOf(block));
        const going = block.velocity.x * nx + block.velocity.z * nz;
        if (going < push * 0.7) {
          block.velocity.x += nx * push * 0.55 + (side.x / ran) * push * 0.5;
          block.velocity.z += nz * push * 0.55 + (side.z / ran) * push * 0.5;
          block.velocity.y += Math.min(1.1, push * 0.22);
          if (push > 0.5 && time - clacked > 0.16) {
            ask("kick");
            clacked = time;
          }
        }
      }
    });
  };

  const stands = (wall: number): void => {
    downAt[wall] = Number.NaN;
    for (const block of heaps[wall] ?? []) {
      block.at.copy(block.home);
      block.turn.identity();
      block.velocity.set(0, 0, 0);
      block.delay = 0;
      wake(block);
    }
  };
  // It caves in where it stands: the pieces slump and tumble down, spilling a little to either side, mostly into the nook.
  const falls = (wall: number, time: number, first: boolean): void => {
    downAt[wall] = first ? time - 9 : time;
    const [dx, dz] = into[wall] ?? [0, 0];
    (heaps[wall] ?? []).forEach((block, index) => {
      const way = random(index + 5) < 0.7 ? 1 : -1;
      const out = way * (0.5 + random(index) * 1.7);
      block.velocity.set(
        dx * out + (random(index + 7) - 0.5) * 0.8,
        0.2 + random(index + 3) * 0.9,
        dz * out + (random(index + 9) - 0.5) * 0.8,
      );
      block.delay = random(index + 13) * 0.5 + (block.home.y < 0.8 ? 0 : 0.1);
      block.spin.set(
        random(index + 1) * 6 - 3,
        random(index + 2) * 6 - 3,
        random(index + 4) * 6 - 3,
      );
      wake(block);
    });
    // Down before anybody looked: it has had time to come to rest.
    if (first)
      for (let k = 0; k < 150; k += 1) tumble(heaps[wall] ?? [], 1 / 30);
    else shake = 0.16;
  };
  const cloud = (wall: number, time: number, dust: Particles): void => {
    const box = crackedWalls[wall];
    if (box === undefined || time - (downAt[wall] ?? 0) >= 1.8) return;
    for (let k = 0; k < 3; k += 1) {
      const r = random(time * 97 + k);
      dust.emit(
        spare.set(
          metres(box.x0 + (box.x1 - box.x0) * r),
          0.3 + random(time * 31 + k) * 2.4,
          metres(box.z0 + (box.z1 - box.z0) * (1 - r)),
        ),
        side.set(random(k + time) - 0.5, 0.6, random(k * 3 + time) - 0.5),
        sprays.dust,
        0.5,
      );
    }
  };
  const place = (): void => {
    blocks.forEach((block, index) => {
      // Out of sight until the wall comes down.
      const there = !Number.isNaN(downAt[block.wall] ?? Number.NaN);
      mesh.setMatrixAt(
        index,
        matrix.compose(
          block.at,
          block.turn,
          there ? block.size : spare.setScalar(0),
        ),
      );
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  place();
  let lying = true;
  return {
    mesh,
    update(state, time, dt, dust, first) {
      crackedWalls.forEach((_, wall) => {
        const down = has(state.broken, wall);
        const seen = !Number.isNaN(downAt[wall] ?? Number.NaN);
        // (A new run: the wall stands again.)
        if (!down && seen) stands(wall);
        if (down && !seen) falls(wall, time, first);
        if (down !== seen) lying = false;
        if (down) cloud(wall, time, dust);
      });
      shoved(state, time, dt);
      heaps.forEach((heap, wall) => {
        if (!has(state.broken, wall) || heap.every(asleep)) return;
        lying = false;
        tumble(heap, Math.min(1 / 30, dt));
      });
      if (!lying) place();
      lying = true;
      const now = shake;
      shake *= Math.exp(-6 * dt);
      return now;
    },
  };
}
