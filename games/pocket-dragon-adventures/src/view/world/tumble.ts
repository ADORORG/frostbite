import { Quaternion, Vector3 } from "three";

import { rooms } from "../../rules/level.ts";
import { fixedSolids } from "../../rules/world.ts";
import type { Block } from "./cracked.ts";
import { heightAt } from "./relief.ts";

// How pieces of rock tumble: each falls, rolls the way it goes, knocks the others aside, comes down flat on whichever of its sides is nearest
// under it and lies still, until something wakes it.
const gravity = 9.8;
const quiet = 0.3;
// How far into one another they may lie, being corners and hollows and not balls; which is how a heap stands.
const nested = 0.05;
// No piece goes nearer a wall than this.
const margin = 0.14;
const metres = (mm: number): number => mm / 1000;
const floors = Object.values(rooms).map((room) => ({
  x0: metres(room.x0) + margin,
  x1: metres(room.x1) - margin,
  z0: metres(room.z0) + margin,
  z1: metres(room.z1) - margin,
}));
const axes = {
  x: new Vector3(1, 0, 0),
  y: new Vector3(0, 1, 0),
  z: new Vector3(0, 0, 1),
} as const;
const spare = new Vector3();
const level = new Vector3();
const turn = new Quaternion();
const none = new Quaternion();

// How high the middle of a piece stands over what it lies on, the way it is turned.
function standsAt({ size, turn: { w, x, y, z } }: Block): number {
  const a = Math.abs(2 * (x * y + w * z)) * size.x;
  const b = Math.abs(1 - 2 * (x * x + z * z)) * size.y;
  const c = Math.abs(2 * (y * z - w * x)) * size.z;
  return ((a + b + c) / 2) * 0.88;
}

// As round as it is, for knocking together.
export const roundOf = ({ size }: Block): number =>
  Math.cbrt(size.x * size.y * size.z) * 0.5;
// How long each has lain still (seconds); once it has a while, it is left alone.
const still = new WeakMap<Block, number>();
export const asleep = (block: Block): boolean =>
  (still.get(block) ?? 0) > quiet;
export const wake = (block: Block): void => void still.set(block, 0);

// Keeps a piece on some floor (the nearest there is to it), and out of what stands there.
export function keep({ at, size }: Block): void {
  let [least, x, z] = [Number.POSITIVE_INFINITY, at.x, at.z];
  for (const { x0, x1, z0, z1 } of floors) {
    const px = Math.max(x0, Math.min(x1, at.x));
    const pz = Math.max(z0, Math.min(z1, at.z));
    const off = Math.hypot(px - at.x, pz - at.z);
    if (off < least) [least, x, z] = [off, px, pz];
  }
  at.set(x, at.y, z);
  const near = Math.min(size.x, size.y, size.z) * 0.5;
  for (const solid of fixedSolids) {
    const [x0, x1] = [metres(solid.x0) - near, metres(solid.x1) + near];
    const [z0, z1] = [metres(solid.z0) - near, metres(solid.z1) + near];
    if (at.x <= x0 || at.x >= x1 || at.z <= z0 || at.z >= z1) continue;
    const least = Math.min(at.x - x0, x1 - at.x, at.z - z0, z1 - at.z);
    if (least === at.x - x0) at.x = x0;
    else if (least === x1 - at.x) at.x = x1;
    else if (least === at.z - z0) at.z = z0;
    else at.z = z1;
  }
}

// Moves a heap on.
export function tumble(heap: readonly Block[], dt: number): void {
  for (const block of heap) {
    if (block.delay > 0) {
      block.delay -= dt;
      continue;
    }
    if (asleep(block)) continue;
    const { at, velocity } = block;
    const [x, z] = [at.x, at.z];
    velocity.y -= gravity * dt;
    at.addScaledVector(velocity, dt);
    const floor = heightAt(at.x, at.z) + standsAt(block);
    const landed = at.y <= floor;
    if (landed) {
      at.y += (floor - at.y) * Math.min(1, dt * 26);
      velocity.y = velocity.y < -1.4 ? velocity.y * -0.2 : 0;
    }
    keep(block);
    const [mx, mz] = [at.x - x, at.z - z];
    const gone = Math.hypot(mx, mz);
    if (landed) {
      const slows = Math.exp(-4.6 * dt);
      velocity.x *= slows;
      velocity.z *= slows;
      // It rolls as it goes; and slowing, it comes down flat on whichever side is nearest under it.
      if (gone > 1e-5)
        block.turn.premultiply(
          turn.setFromAxisAngle(
            spare.set(mz / gone, 0, -mx / gone),
            gone / (roundOf(block) * 1.15),
          ),
        );
      if (gone / dt < 1.1) {
        let [best, most] = [axes.y, -2];
        for (const axis of [axes.x, axes.y, axes.z]) {
          const high = spare.copy(axis).applyQuaternion(block.turn).y;
          if (Math.abs(high) > most) [best, most] = [axis, Math.abs(high)];
        }
        spare.copy(best).applyQuaternion(block.turn);
        turn.setFromUnitVectors(
          spare,
          level.set(0, Math.sign(spare.y) || 1, 0),
        );
        block.turn
          .premultiply(turn.slerp(none.identity(), Math.exp(-7 * dt)))
          .normalize();
      }
    } else {
      turn.setFromAxisAngle(
        spare.copy(block.spin).normalize(),
        block.spin.length() * dt,
      );
      if (block.spin.lengthSq() > 1e-6) block.turn.premultiply(turn);
    }
    const slow =
      landed && velocity.x ** 2 + velocity.z ** 2 < 0.004 && gone / dt < 0.07;
    still.set(block, slow ? (still.get(block) ?? 0) + dt : 0);
  }
  // They knock one another aside, and those above ride on those below.
  heap.forEach((one, k) => {
    if (one.delay > 0) return;
    for (let j = k + 1; j < heap.length; j += 1) {
      const other = heap[j];
      if (other === undefined || other.delay > 0) continue;
      if (asleep(one) && asleep(other)) continue;
      const both = (roundOf(one) + roundOf(other)) * 0.92;
      spare.copy(other.at).sub(one.at);
      const off = spare.lengthSq();
      if (off >= both * both) continue;
      const far = Math.sqrt(off) || 0.01;
      const deep = both - far - nested;
      if (deep <= 0) continue;
      spare.multiplyScalar(1 / far);
      // (Two dead level part along the floor.)
      const share = Math.min(0.5, 22 * 0.016) * deep;
      one.at.addScaledVector(spare, -share);
      other.at.addScaledVector(spare, share);
      const closing =
        (other.velocity.x - one.velocity.x) * spare.x +
        (other.velocity.y - one.velocity.y) * spare.y +
        (other.velocity.z - one.velocity.z) * spare.z;
      if (closing < 0) {
        one.velocity.addScaledVector(spare, closing * 0.55);
        other.velocity.addScaledVector(spare, -closing * 0.55);
      }
      // Rock grips rock.
      level
        .copy(other.velocity)
        .sub(one.velocity)
        .multiplyScalar((1 - Math.exp(-5 * dt)) / 2);
      one.velocity.add(level);
      other.velocity.sub(level);
      if (deep > 0.012) {
        wake(one);
        wake(other);
      }
    }
  });
}
