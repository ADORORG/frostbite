import { Quaternion, Vector3 } from "three";

import { noise } from "../palette.ts";

// What lies about loose, and has a weight: blocks, balls and clods of earth that are shouldered aside by whoever walks through them, tumble,
// knock one another about and come to rest where they end up, ever after. Only to look at: the rules never read it, so a run scores the
// same with it or without.
export interface Loose {
  // How freely it goes on once it is moving (0 stops dead, 1 rolls on), and whether it comes to rest flat on one of six faces.
  readonly roll: number;
  readonly size: number;
  readonly square: boolean;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Piece {
  readonly at: Vector3;
  readonly speed: Vector3;
  readonly spin: Vector3;
  still: number;
  readonly turn: Quaternion;
  readonly weight: number;
  readonly what: Loose;
}

export interface Walker {
  readonly vx: number;
  readonly vz: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Knock {
  readonly hard: number;
  readonly which: number;
}

export interface Rubble {
  readonly pieces: readonly Piece[];
  // Moves everything on, `walkers` pushing through it. Answers how hard things knocked together (0 to 1) and which was knocked hardest, for
  // a sound.
  update(walkers: readonly Walker[], dt: number): Knock;
}

export interface Ground {
  readonly floor: (x: number, z: number) => number;
  // A place put back out of any wall it is in, for something this far across its half.
  readonly keep: (
    x: number,
    z: number,
    half: number,
  ) => readonly [number, number];
}

const pull = 9.8;
const asleep = 0.6;
const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];

export function createRubble(
  loose: readonly Loose[],
  { floor, keep }: Ground,
  seed = 3,
): Rubble {
  const random = noise(seed);
  const pieces = loose.map((what): Piece => {
    const turn = new Quaternion().setFromAxisAngle(
      new Vector3(0, 1, 0),
      random() * Math.PI * 2,
    );
    return {
      at: new Vector3(what.x, floor(what.x, what.z) + what.y, what.z),
      speed: new Vector3(),
      spin: new Vector3(),
      still: asleep + 1,
      turn,
      weight: 0.7 + random() * 0.6,
      what,
    };
  });
  const [way, up, near] = [new Vector3(), new Vector3(), new Vector3()];
  const more = new Quaternion();
  const half = (piece: Piece): number => piece.what.size / 2;
  // Shouldered aside: out of the way, the way the walker goes and out to the side it was caught on, a light one further than a heavy one.
  const shove = (piece: Piece, walker: Walker): number => {
    if (piece.at.y > walker.y + 1.1 || piece.at.y < walker.y - 0.6) return 0;
    const [dx, dz] = [piece.at.x - walker.x, piece.at.z - walker.z];
    const far = Math.hypot(dx, dz) || 0.01;
    const need = 0.27 + half(piece) - far;
    if (need <= 0) return 0;
    const speed = Math.hypot(walker.vx, walker.vz);
    const push = Math.min(4, speed * 1.05) / piece.weight;
    piece.at.x += (dx / far) * need;
    piece.at.z += (dz / far) * need;
    piece.still = 0;
    const going = (piece.speed.x * dx + piece.speed.z * dz) / far;
    if (going >= push * 0.7) return 0;
    const share = speed > 0.01 ? 1 / speed : 0;
    piece.speed.x += (dx / far) * push * 0.55 + walker.vx * share * push * 0.6;
    piece.speed.z += (dz / far) * push * 0.55 + walker.vz * share * push * 0.6;
    piece.speed.y += Math.min(1.5, push * 0.4);
    return Math.min(1, push / 2.4);
  };
  // On the floor it rolls the way it goes; a block at rest lies down on the nearest of its faces.
  const settle = (piece: Piece, dt: number): void => {
    let best = -2;
    for (const axis of axes) {
      way.copy(axis).applyQuaternion(piece.turn);
      if (Math.abs(way.y) <= best) continue;
      best = Math.abs(way.y);
      near.copy(way);
    }
    up.set(0, near.y < 0 ? -1 : 1, 0);
    more.setFromUnitVectors(near, up);
    more.slerp(new Quaternion(), Math.exp(-14 * dt));
    piece.turn.premultiply(more).normalize();
  };
  const fall = (piece: Piece, dt: number): number => {
    const { at, speed, spin, what } = piece;
    let knock = 0;
    speed.y -= pull * dt;
    at.addScaledVector(speed, dt);
    const [x, z] = keep(at.x, at.z, half(piece));
    if (x !== at.x) speed.x *= -0.35;
    if (z !== at.z) speed.z *= -0.35;
    at.x = x;
    at.z = z;
    const low = floor(x, z) + half(piece) * (what.square ? 1 : 0.94);
    const down = at.y <= low;
    if (down) {
      at.y = low;
      if (speed.y < -1) knock = Math.min(1, -speed.y / 5);
      speed.y = speed.y < -0.8 ? -speed.y * 0.32 : 0;
      const rub = Math.exp(-(1 - what.roll) * 6.5 * dt - 0.35 * dt);
      speed.x *= rub;
      speed.z *= rub;
      spin.set(speed.z / half(piece), spin.y * rub, -speed.x / half(piece));
    }
    const rate = spin.length();
    if (rate > 0.01)
      piece.turn
        .premultiply(
          more.setFromAxisAngle(way.copy(spin).divideScalar(rate), rate * dt),
        )
        .normalize();
    const slow = Math.hypot(speed.x, speed.y, speed.z) < 0.22;
    if (down && slow && what.square) settle(piece, dt);
    piece.still = down && slow ? piece.still + dt : 0;
    return knock;
  };
  // Pieces in one another's way push apart, so a heap is a heap.
  const part = (a: Piece, b: Piece): void => {
    way.copy(b.at).sub(a.at);
    const far = way.length() || 0.01;
    const over = (half(a) + half(b)) * 1.02 - far;
    if (over <= 0) return;
    way.multiplyScalar(Math.min(0.05, over / 2) / far);
    a.at.sub(way);
    b.at.add(way);
    if (over < 0.012) return;
    a.still = Math.min(a.still, asleep / 2);
    b.still = Math.min(b.still, asleep / 2);
    const hit =
      (b.speed.x - a.speed.x) * way.x + (b.speed.z - a.speed.z) * way.z;
    if (hit >= 0) return;
    const share = (hit / way.lengthSq()) * 0.5;
    a.speed.addScaledVector(way, share);
    b.speed.addScaledVector(way, -share);
  };
  return {
    pieces,
    update(walkers, dt) {
      const step = Math.min(1 / 30, dt);
      let hard = 0;
      let which = 0;
      const heard = (knock: number, k: number): void => {
        if (knock <= hard) return;
        hard = knock;
        which = k;
      };
      pieces.forEach((piece, k) => {
        for (const walker of walkers) heard(shove(piece, walker), k);
        if (piece.still < asleep) heard(fall(piece, step), k);
      });
      pieces.forEach((a, k) => {
        for (const b of pieces.slice(k + 1))
          if (
            (a.still < asleep || b.still < asleep) &&
            Math.abs(a.at.x - b.at.x) < 1 &&
            Math.abs(a.at.z - b.at.z) < 1
          )
            part(a, b);
      });
      return { hard, which };
    },
  };
}
