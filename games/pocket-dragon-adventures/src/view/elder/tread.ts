import { Vector3 } from "three";

import { ease } from "../beast/stance.ts";

// How the ancient dragon walks: each great foot stays where it was put until its turn comes, then is lifted, swung to where the body will be,
// and set down with all that weight behind it. One foot at a time, hind then fore on one side and then on the other, as heavy things walk.
// Standing still, a foot that has been left behind is brought home.
export interface Foot {
  // Where the ball of it is, against its body (its left +x, ahead +z, metres), and how far it is tipped, toes down (radians).
  readonly at: Vector3;
  tip: number;
}
export interface Steps {
  // Fore left, fore right, hind left, hind right.
  readonly feet: readonly [Foot, Foot, Foot, Foot];
  // How its body goes with them: up and down (metres), and over to its left (radians).
  readonly bob: number;
  readonly roll: number;
  // Which feet came down this moment (in the world), and how hard.
  readonly falls: readonly Vector3[];
}
export interface Tread {
  // `stand` how far up off its haunches it is (0 to 1), and `off` how far off the ground.
  update(
    at: Vector3,
    face: number,
    stand: number,
    off: number,
    dt: number,
  ): Steps;
  // Its feet are wherever it is now.
  settle(): void;
}

const sitting = [
  [1.17, 1.15],
  [-1.17, 1.15],
  [1.5, 0.1],
  [-1.5, 0.1],
] as const;
const standing = [
  [1.08, 1.0],
  [-1.08, 1.0],
  [1.22, -1.05],
  [-1.22, -1.05],
] as const;
// When in a stride each is lifted, and for how much of it it is off the ground.
const turns = [0.25, 0.75, 0, 0.5] as const;
const swing = 0.3;

export function createTread(): Tread {
  const feet = [0, 1, 2, 3].map(() => ({
    at: new Vector3(),
    from: new Vector3(),
    // How far through a step (1 once it is down), and how long the step takes.
    t: 1,
    long: 0.5,
    tip: 0,
    to: new Vector3(),
    world: new Vector3(),
  }));
  let settled = false;
  let phase = 0;
  let wasFace = 0;
  const was = new Vector3();
  const spare = new Vector3();
  const home = (
    k: number,
    at: Vector3,
    face: number,
    stand: number,
    into: Vector3,
  ): Vector3 => {
    const [sx, sz] = sitting[k] ?? [0, 0];
    const [ux, uz] = standing[k] ?? [0, 0];
    const x = sx + (ux - sx) * stand;
    const z = sz + (uz - sz) * stand;
    const [c, s] = [Math.cos(face), Math.sin(face)];
    return into.set(at.x + x * c + z * s, at.y, at.z - x * s + z * c);
  };
  const out = feet.map(() => ({ at: new Vector3(), tip: 0 }));
  return {
    settle() {
      settled = false;
    },
    update(at, face, stand, off, dt) {
      const falls: Vector3[] = [];
      if (!settled) {
        settled = true;
        was.copy(at);
        wasFace = face;
        feet.forEach((foot, k) => {
          home(k, at, face, stand, foot.world);
          foot.t = 1;
        });
      }
      const step = Math.max(dt, 1e-3);
      const [vx, vz] = [(at.x - was.x) / step, (at.z - was.z) / step];
      const spin = Math.atan2(
        Math.sin(face - wasFace),
        Math.cos(face - wasFace),
      );
      const turning = spin / step;
      was.copy(at);
      wasFace = face;
      const speed = Math.hypot(vx, vz);
      const pace = speed + 1.1 * Math.abs(turning);
      const stride = 1.5 + 0.62 * pace;
      const rate = pace > 0.12 ? pace / stride : 0;
      const before = phase;
      phase = (phase + rate * dt) % 1;
      feet.forEach((foot, k) => {
        const lifts = turns[k] ?? 0;
        const passed =
          rate > 0 && (phase - lifts + 1) % 1 < (before - lifts + 1) % 1;
        home(k, at, face, stand, spare);
        const left = Math.hypot(foot.world.x - spare.x, foot.world.z - spare.z);
        const another = feet.some((one, j) => j !== k && one.t < 0.7);
        if (
          foot.t >= 1 &&
          (passed || (rate === 0 && left > 0.22 && !another))
        ) {
          foot.t = 0;
          foot.from.copy(foot.world);
          foot.long = rate > 0 ? swing / rate : 0.5;
        }
        if (foot.t < 1) {
          foot.t = Math.min(1, foot.t + dt / foot.long);
          // To where its place will be when it lands, and half of what the body will then go over it.
          const ahead = (1 - foot.t) * foot.long;
          const over = rate > 0 ? ((1 - swing) / rate) * 0.5 : 0;
          home(
            k,
            spare.set(
              at.x + vx * (ahead + over),
              at.y,
              at.z + vz * (ahead + over),
            ),
            face + turning * (ahead + over * 0.8),
            stand,
            foot.to,
          );
          const t = ease(foot.t);
          foot.world.lerpVectors(foot.from, foot.to, t);
          foot.world.y =
            at.y + (k < 2 ? 0.5 : 0.42) * Math.sin(Math.PI * t) ** 0.8;
          foot.tip = 0.7 * Math.sin(Math.PI * Math.min(1, foot.t * 1.25));
          if (foot.t >= 1) {
            foot.world.y = at.y;
            foot.tip = 0;
            if (off < 0.05) falls.push(foot.world);
          }
        } else foot.world.y = at.y;
        const seen = out[k];
        if (seen === undefined) return;
        const [dx, dz] = [foot.world.x - at.x, foot.world.z - at.z];
        const [c, s] = [Math.cos(face), Math.sin(face)];
        seen.at.set(dx * c - dz * s, foot.world.y - at.y, dx * s + dz * c);
        seen.tip = foot.tip;
      });
      const much = Math.min(1, pace / 1.5) * stand;
      const [a, b, c, d] = out;
      if (
        a === undefined ||
        b === undefined ||
        c === undefined ||
        d === undefined
      )
        throw new Error("it has four feet");
      return {
        bob: 0.07 * much * Math.cos(phase * Math.PI * 4),
        falls,
        feet: [a, b, c, d],
        roll: 0.045 * much * Math.sin(phase * Math.PI * 2),
      };
    },
  };
}
