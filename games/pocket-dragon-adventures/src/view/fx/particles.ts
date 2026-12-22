import { Color, Vector3 } from "three";

import type { Glows } from "./glow.ts";

// Short-lived bits that fly: tongues of the dragon's fire and of the statues' jets, sparks, embers, the pixels of light the dragon arrives
// in, dust. Each moves on its own velocity, slows, rises or falls, grows and fades over its life, and is written into a glow pool each frame
// after the steady glows.
interface Bit {
  readonly at: Vector3;
  readonly velocity: Vector3;
  readonly from: Color;
  readonly to: Color;
  age: number;
  life: number;
  size: number;
  grow: number;
  strength: number;
  rise: number;
  drag: number;
  kind: 0 | 1;
  seed: number;
}

export interface Spray {
  readonly from: Color;
  readonly to: Color;
  readonly life: number;
  readonly size: number;
  readonly grow: number;
  readonly strength: number;
  // Metres a second squared upward (negative falls), and how much of its speed it keeps each second (0 to 1).
  readonly rise: number;
  readonly drag: number;
  readonly kind: 0 | 1;
}

export interface Particles {
  emit(at: Vector3, velocity: Vector3, spray: Spray, jitter?: number): void;
  // Moves every bit on by `dt` seconds and writes them into the pool from `start`; returns how many it wrote.
  update(dt: number, pool: Glows, start: number): number;
  clear(): void;
}

const colour = new Color();

export function createParticles(
  capacity: number,
  random: () => number = Math.random,
): Particles {
  const bits: Bit[] = [];
  return {
    clear() {
      bits.length = 0;
    },
    emit(at, velocity, spray, jitter = 0) {
      if (bits.length >= capacity) bits.shift();
      bits.push({
        age: 0,
        at: at
          .clone()
          .add(
            new Vector3(
              (random() - 0.5) * jitter,
              (random() - 0.5) * jitter,
              (random() - 0.5) * jitter,
            ),
          ),
        drag: spray.drag,
        from: spray.from,
        grow: spray.grow,
        kind: spray.kind,
        life: spray.life * (0.75 + random() * 0.5),
        rise: spray.rise,
        seed: random(),
        size: spray.size * (0.8 + random() * 0.4),
        strength: spray.strength,
        to: spray.to,
        velocity: velocity.clone(),
      });
    },
    update(dt, pool, start) {
      let written = 0;
      for (let i = bits.length - 1; i >= 0; i -= 1) {
        const bit = bits[i];
        if (bit === undefined) continue;
        bit.age += dt;
        if (bit.age >= bit.life) {
          bits.splice(i, 1);
          continue;
        }
        bit.velocity.multiplyScalar(Math.pow(bit.drag, dt));
        bit.velocity.y += bit.rise * dt;
        bit.at.addScaledVector(bit.velocity, dt);
        const t = bit.age / bit.life;
        if (start + written >= pool.size) continue;
        colour.copy(bit.from).lerp(bit.to, t);
        const fade = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
        pool.set(
          start + written,
          bit.at,
          bit.size * (1 + bit.grow * t),
          colour,
          bit.strength * fade,
          bit.kind,
          t,
          bit.seed,
        );
        written += 1;
      }
      return written;
    },
  };
}

// The sprays the game uses.
export const sprays = {
  breath: {
    drag: 0.4,
    from: new Color("#ffb347"),
    grow: 2.8,
    kind: 1,
    life: 0.55,
    rise: 1.4,
    size: 0.24,
    strength: 0.5,
    to: new Color("#c42a08"),
  },
  // Real fire, in layers: a white-hot core at the mouth, the orange body of the flame, cinders that fall glowing, and smoke that rolls up
  // from where it lands.
  cinder: {
    drag: 0.4,
    from: new Color("#fff0a0"),
    grow: -0.7,
    kind: 0,
    life: 1.1,
    rise: -3.2,
    size: 0.045,
    strength: 2.2,
    to: new Color("#ff4a0a"),
  },
  core: {
    drag: 0.25,
    from: new Color("#ffe3a0"),
    grow: 1.6,
    kind: 1,
    life: 0.16,
    rise: 0.6,
    size: 0.12,
    strength: 0.55,
    to: new Color("#ff8a1a"),
  },
  dust: {
    drag: 0.5,
    from: new Color("#6f6a63"),
    grow: 2.5,
    kind: 0,
    life: 1.6,
    rise: 0.25,
    size: 0.9,
    strength: 0.45,
    to: new Color("#3d3a36"),
  },
  ember: {
    drag: 0.6,
    from: new Color("#ffb347"),
    grow: -0.5,
    kind: 0,
    life: 1.4,
    rise: 0.8,
    size: 0.06,
    strength: 1.6,
    to: new Color("#ff3d0a"),
  },
  jet: {
    drag: 0.5,
    from: new Color("#ffe08a"),
    grow: 1.8,
    kind: 1,
    life: 0.5,
    rise: 1.5,
    size: 0.36,
    strength: 0.75,
    to: new Color("#ff2a08"),
  },
  pixel: {
    drag: 0.7,
    from: new Color("#9ffcff"),
    grow: -0.6,
    kind: 0,
    life: 1.3,
    rise: 0.6,
    size: 0.07,
    strength: 2.2,
    to: new Color("#1fd8ff"),
  },
  smoke: {
    drag: 0.55,
    from: new Color("#3a3430"),
    grow: 3.2,
    kind: 0,
    life: 2.2,
    rise: 0.9,
    size: 0.5,
    strength: 0.55,
    to: new Color("#1a1816"),
  },
  // Droplets thrown up from a puddle.
  // The finer water flung about with the drops.
  spray: {
    drag: 0.12,
    from: new Color("#dff1ff"),
    grow: 1.6,
    kind: 0,
    life: 0.42,
    rise: -3.5,
    size: 0.1,
    strength: 0.3,
    to: new Color("#8fb4cf"),
  },
  splash: {
    drag: 0.2,
    from: new Color("#e6f4ff"),
    grow: -0.4,
    kind: 0,
    life: 0.55,
    rise: -9,
    size: 0.05,
    strength: 0.9,
    to: new Color("#7fa6c4"),
  },
  spark: {
    drag: 0.25,
    from: new Color("#fff1b0"),
    grow: -0.8,
    kind: 0,
    life: 0.5,
    rise: -6,
    size: 0.05,
    strength: 2.4,
    to: new Color("#ff8a1a"),
  },
  // Specks spat off something red hot, right in front of the camera.
  spit: {
    drag: 0.4,
    from: new Color("#ffd27a"),
    grow: -0.6,
    kind: 0,
    life: 0.35,
    rise: -2.4,
    size: 0.008,
    strength: 2,
    to: new Color("#ff5a0a"),
  },
} as const satisfies Record<string, Spray>;
