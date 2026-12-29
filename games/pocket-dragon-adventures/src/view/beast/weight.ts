import type { Stance } from "./stance.ts";

// What makes the dragon feel heavy and alive, laid over whatever pose the moment asks for. Its head, ears, tail and wings ride damped
// springs, so they lag a little behind a quick move and settle with a wobble; every paw that lands thumps the body down a touch and jogs
// the ears, harder the faster it goes, and a hop lands with a squash. Speeding up tips its nose up and stopping pitches it forward onto its
// front paws. And it breathes: slow, deep breaths that swell its ribs while it stands, turning to quick panting (mouth a little open) after
// a hard run, easing back as it gets its breath.
export interface Weight {
  apply(stance: Stance, speed: number, dt: number): void;
}

interface Spring {
  x: number;
  v: number;
  started: boolean;
}

const spring = (): Spring => ({ started: false, v: 0, x: 0 });

// Moves a spring toward `target` (stiffness `k`, damping `c`) over `dt` seconds, in small steps so it stays steady.
export function follow(
  s: Spring,
  target: number,
  k: number,
  c: number,
  dt: number,
): number {
  if (!s.started) {
    s.started = true;
    s.x = target;
    return target;
  }
  const steps = Math.min(12, Math.max(1, Math.ceil(dt * 240)));
  const h = dt / steps;
  for (let i = 0; i < steps; i += 1) {
    s.v += (k * (target - s.x) - c * s.v) * h;
    s.x += s.v * h;
  }
  return s.x;
}

const clamp = (x: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, x));

// How fast it breathes (breaths a second) at rest and flat out, and how quickly it gets out of breath and back.
const calmRate = 0.28;
const pantRate = 1.6;

export function createWeight(): Weight {
  const head = spring();
  const neck = spring();
  const ears = spring();
  const tail = spring();
  const tailLift = spring();
  const wings = spring();
  const pitch = spring();
  const drop = spring();
  const paws = [0, 0, 0, 0];
  let lastSpeed = 0;
  let accel = 0;
  let lastLift = 0;
  let exertion = 0;
  let phase = 0;
  return {
    apply(s, speed, dt) {
      if (dt <= 0) return;
      // Footfalls: a paw coming down onto the ground thumps the body.
      s.paws.forEach((paw, i) => {
        const was = paws[i] ?? 0;
        paws[i] = paw.y;
        if (was > 0.006 && paw.y <= 0.002 && paw.free < 0.5) {
          const thud = 0.1 + 0.16 * clamp(speed / 3, 0, 1);
          drop.v += thud;
          ears.v -= thud * 9;
          head.v -= thud * 1.5;
        }
      });
      // Landing from a hop: a squash.
      if (lastLift > 0.06 && s.lift < 0.03) {
        drop.v += 0.75;
        ears.v -= 6;
        head.v -= 2;
      }
      lastLift = s.lift;
      s.sink += follow(drop, 0, 170, 17, dt);
      // Speeding up and slowing down.
      accel +=
        (clamp((speed - lastSpeed) / dt, -14, 14) - accel) *
        (1 - Math.exp(-9 * dt));
      lastSpeed = speed;
      s.flip += follow(pitch, clamp(-accel * 0.016, -0.09, 0.11), 70, 11, dt);
      // Springs on what hangs and swings.
      s.head = follow(head, s.head + accel * 0.012, 95, 13, dt);
      s.neck = follow(neck, s.neck, 80, 13, dt);
      s.ears = follow(ears, s.ears, 140, 7, dt);
      s.tailSwing = follow(tail, s.tailSwing, 38, 5.5, dt);
      s.tailLift = follow(tailLift, s.tailLift, 45, 7, dt);
      s.wings = follow(wings, s.wings, 70, 9, dt);
      // Breath: out of breath while running hard, getting it back slowly.
      const effort = clamp((speed - 1.4) / 2.2, 0, 1);
      exertion = clamp(
        exertion + (effort > exertion ? effort * 0.22 : -0.07) * dt,
        0,
        1,
      );
      phase += Math.PI * 2 * (calmRate + (pantRate - calmRate) * exertion) * dt;
      phase %= Math.PI * 200;
      const breath = Math.sin(phase);
      const still = 1 - clamp(speed / 0.6, 0, 1);
      const deep = (0.75 + 0.5 * exertion) * (0.45 + 0.55 * still);
      s.breath += breath * deep;
      s.sink -= 0.0045 * breath * deep;
      s.head += 0.018 * breath * deep * still;
      s.wings += 0.04 * breath * deep * still;
      s.jaw += exertion * (0.16 + 0.08 * breath) * still;
    },
  };
}
