import { Color, Vector3 } from "three";

import { type Particles, type Spray, sprays } from "../fx/particles.ts";

// What comes off a rocket that is about to go: cold white vapour rolling down its sides and out across the floor, a vent that lets go with
// a hiss now here, now there, steam boiling up out of the pit round its pilot flames; and, once it goes, fire and billows of smoke rolling
// out from under it.
const vapour: Spray = {
  drag: 0.35,
  from: new Color("#dfe8f0"),
  grow: 2.2,
  kind: 0,
  life: 3,
  rise: -0.12,
  size: 0.9,
  strength: 0.34,
  to: new Color("#aebccb"),
};
const steam: Spray = {
  ...vapour,
  from: new Color("#d9cfc6"),
  grow: 2.6,
  life: 2.6,
  rise: 0.75,
  size: 1.1,
  strength: 0.42,
  to: new Color("#8d8a90"),
};
const hiss: Spray = {
  ...vapour,
  drag: 0.12,
  grow: 6,
  life: 0.9,
  rise: 0.3,
  size: 0.3,
  strength: 0.55,
};
const billow: Spray = {
  drag: 0.3,
  from: new Color("#b9a795"),
  grow: 2.6,
  kind: 1,
  life: 3.4,
  rise: 0.5,
  size: 2.6,
  strength: 0.92,
  to: new Color("#5d5552"),
};
const at = new Vector3();
const push = new Vector3();
const chance = (k: number): number => {
  const v = Math.sin(k * 91.7 + 13.3) * 43758.5453;
  return v - Math.floor(v);
};

// How many of a thing that comes `rate` times a second fall between two moments.
const many = (time: number, dt: number, rate: number, seed: number): number =>
  Math.floor(time * rate + seed) - Math.floor((time - dt) * rate + seed);

export interface Launch {
  // Where the rocket stands, how hard it burns, how far off the ground, how near it is to going (0 to 1), and which floor is watching.
  readonly foot: Vector3;
  readonly thrust: number;
  readonly near: number;
  readonly stage: 1 | 2 | 3;
}

export function launchSmoke(
  { foot, near, stage, thrust }: Launch,
  time: number,
  dt: number,
  dust: Particles,
  fire: Particles,
): void {
  const n = Math.floor(time * 60);
  const round = (r: number, k: number): number => {
    const a = chance(n + k) * Math.PI * 2;
    at.set(foot.x + Math.cos(a) * r, 0, foot.z + Math.sin(a) * r);
    push.set(Math.cos(a), 0, Math.sin(a));
    return a;
  };
  if (thrust > 0) {
    for (
      let k = 0;
      k < many(time, dt, 34 * Math.min(1, thrust * 2), 0);
      k += 1
    ) {
      round(1.6 + 1.6 * chance(n + k + 9), k * 3);
      at.y = Math.max(foot.y - 2.4, 0.5);
      push.multiplyScalar(7 + 6 * thrust).setY(0.7 + 2 * chance(n + k));
      dust.emit(at, push, billow, 1.2);
    }
    return;
  }
  // Vapour off the frosted tank: down its side, and away over the floor.
  const lift = foot.y;
  for (let k = 0; k < many(time, dt, stage === 1 ? 7 : 4, 0.3); k += 1) {
    round(2.5, k + 40);
    at.y = lift + (stage === 1 ? 5.4 : stage === 2 ? 10.6 : 20.6);
    push.multiplyScalar(0.7).setY(-1.15);
    dust.emit(at, push, vapour, 0.5);
  }
  if (stage === 1) {
    for (let k = 0; k < many(time, dt, 8 + 8 * near, 0.6); k += 1) {
      round(2.3 + 1.2 * chance(n + k + 5), k + 70);
      at.y = -0.7;
      push.multiplyScalar(1.5).setY(1.1);
      dust.emit(at, push, steam, 0.8);
    }
    for (let k = 0; k < many(time, dt, 9, 0.1); k += 1) {
      round(1.4, k + 90);
      at.y = -0.6;
      push.multiplyScalar(2.6).setY(4.5);
      fire.emit(at, push, sprays.cinder, 0.6);
    }
  }
  // A vent: open for a second or so, then another somewhere else.
  const turn = Math.floor(time / 2.3);
  if (time / 2.3 - turn < 0.45)
    for (let k = 0; k < many(time, dt, 26, 0); k += 1) {
      const a = chance(turn * 7 + 1) * Math.PI * 2;
      at.set(
        foot.x + Math.cos(a) * 2.35,
        lift +
          (stage === 1 ? 3.6 + 1.6 * chance(turn) : stage === 2 ? 11.4 : 21.4),
        foot.z + Math.sin(a) * 2.35,
      );
      push.set(Math.cos(a) * 6.5, 0.4, Math.sin(a) * 6.5);
      dust.emit(at, push, hiss, 0.12);
    }
}
