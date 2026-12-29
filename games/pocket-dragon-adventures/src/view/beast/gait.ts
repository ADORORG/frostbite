import { ease, neutral, type Stance } from "./stance.ts";

// How the dragon goes on four legs. Slow, it walks, one paw at a time, back paw before front paw on each side; at a walking pace it trots,
// diagonal paws together; running, it gallops, front paws then hind paws, with a moment in the air. The gait is chosen by speed and blended
// smoothly between, and the stride runs on with the ground covered (`strideRate`), so the paws never slide: a paw on the ground moves
// back under the body exactly as fast as the body goes forward. While standing it shifts its weight, breathes, and swings its tail.
interface Gait {
  // How far a paw travels in one stride (metres), the share of the stride it spends on the ground, how high it lifts, and where in the
  // stride each paw starts (front left, front right, hind left, hind right).
  readonly length: number;
  readonly duty: number;
  readonly lift: number;
  readonly offsets: readonly [number, number, number, number];
  // How much the body bobs, rocks and flexes.
  readonly bob: number;
  readonly flex: number;
}

const walk: Gait = {
  bob: 0.009,
  duty: 0.64,
  flex: 0.02,
  length: 0.14,
  lift: 0.035,
  offsets: [0.25, 0.75, 0, 0.5],
};
const trot: Gait = {
  bob: 0.017,
  duty: 0.46,
  flex: 0.05,
  length: 0.28,
  lift: 0.07,
  offsets: [0, 0.5, 0.5, 0],
};
const gallop: Gait = {
  bob: 0.03,
  duty: 0.32,
  flex: 0.2,
  length: 0.38,
  lift: 0.085,
  offsets: [0, 0.1, 0.52, 0.62],
};

// Speeds (metres a second on the grown dragon) where each gait takes over.
const trotFrom = 0.45;
const trotFull = 1.0;
const gallopFrom = 2.2;
const gallopFull = 3.0;

const mixGait = (a: Gait, b: Gait, t: number): Gait => {
  const m = (x: number, y: number): number => x + (y - x) * t;
  return {
    bob: m(a.bob, b.bob),
    duty: m(a.duty, b.duty),
    flex: m(a.flex, b.flex),
    length: m(a.length, b.length),
    lift: m(a.lift, b.lift),
    offsets: [
      m(a.offsets[0], b.offsets[0]),
      m(a.offsets[1], b.offsets[1]),
      m(a.offsets[2], b.offsets[2]),
      m(a.offsets[3], b.offsets[3]),
    ],
  };
};

export function gaitAt(speed: number): Gait {
  if (speed >= gallopFrom)
    return mixGait(
      trot,
      gallop,
      ease((speed - gallopFrom) / (gallopFull - gallopFrom)),
    );
  return mixGait(walk, trot, ease((speed - trotFrom) / (trotFull - trotFrom)));
}

// How fast the stride turns (radians for each metre covered), so paws on the ground keep pace with it.
export const strideRate = (speed: number): number => {
  const gait = gaitAt(speed);
  return (Math.PI * 2 * gait.duty) / gait.length;
};

// How much of the gait shows: none standing still, all of it from a slow walk up.
export const moving = (speed: number): number => ease(speed / 0.25);

// The stance of going at `speed` with the stride at `stride` radians, turning by `lean` (-1 to 1), at `time` seconds.
export function gaitStance(
  speed: number,
  stride: number,
  lean: number,
  time: number,
): Stance {
  const stance = neutral();
  const gait = gaitAt(speed);
  const on = moving(speed);
  const cycle = stride / (Math.PI * 2);
  stance.paws.forEach((paw, i) => {
    const p = (((cycle + (gait.offsets[i] ?? 0)) % 1) + 1) % 1;
    if (p < gait.duty) {
      paw.z = gait.length * (0.5 - p / gait.duty) * on;
    } else {
      const s = (p - gait.duty) / (1 - gait.duty);
      paw.z = gait.length * (ease(s) - 0.5) * on;
      paw.y = gait.lift * Math.sin(Math.PI * s) * on;
      paw.pitch = 0.55 * Math.sin(Math.PI * s) * on;
    }
  });
  const twice = Math.cos(cycle * Math.PI * 4);
  stance.lift = -gait.bob * (0.5 + 0.5 * twice) * on;
  stance.arch = gait.flex * Math.sin(cycle * Math.PI * 2) * on;
  stance.lean =
    (0.05 *
      Math.sin(cycle * Math.PI * 2) *
      (1 - ease((speed - trotFrom) / 1.2)) -
      lean * 0.16) *
    on;
  stance.twist = 0.06 * Math.sin(cycle * Math.PI * 2) * on;
  stance.head = -0.5 * stance.arch + 0.04 * twice * on;
  stance.neck = -0.06 * on;
  stance.tailLift = 0.15 * on + 0.05 * Math.sin(cycle * Math.PI * 4) * on;
  stance.tailSwing =
    0.18 * Math.sin(cycle * Math.PI * 2) * on - lean * 0.35 * on;
  stance.wings = 0.25 + 0.15 * on;
  stance.ears = -0.3 * ease((speed - gallopFrom) / 1.2);
  // Standing: weight shifting from paw to paw, breathing, a slow swing of the tail.
  const still = 1 - on;
  stance.shift = 0.008 * Math.sin(time * 0.7) * still;
  stance.lean += 0.025 * Math.sin(time * 0.7) * still;
  stance.arch += 0.015 * Math.sin(time * 1.9) * still;
  stance.head += 0.03 * Math.sin(time * 1.9 + 0.6) * still;
  stance.tailSwing += 0.22 * Math.sin(time * 1.1) * still;
  stance.tailLift += 0.08 * still;
  return stance;
}
