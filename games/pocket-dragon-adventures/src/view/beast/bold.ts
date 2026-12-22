import { arrive, frontPaws, hump, wave } from "./shapes.ts";
import { ease, neutral, type Stance } from "./stance.ts";

// The bigger of the dragon's antics (`antics.ts`): the play bow and the growl.

export function play(t: number): Stance {
  const s = neutral();
  // Up on its toes a moment, then down into the bow, its rear in the air.
  const up = hump(t, 0, 0.13);
  const bow = arrive(t, 0.09, 0.2) * (1 - ease((t - 0.9) / 0.1));
  // The wiggle before the pounce, quickening, its hips one way and its tail the other.
  const wiggle =
    Math.sin(Math.PI * 2 * (6 * t + 6 * t * t)) * hump(t, 0.2, 0.56);
  // Three bounces, each lower than the last, squashing as it lands.
  const bounces = [
    [0.5, 0.13, 1],
    [0.65, 0.11, 0.75],
    [0.78, 0.09, 0.45],
  ] as const;
  let air = 0;
  let squash = hump(t, 0.43, 0.53) * 0.9;
  for (const [from, long, high] of bounces) {
    const u = (t - from) / long;
    if (u > 0 && u < 1) air = high * 4 * u * (1 - u);
    squash += 0.7 * high * hump(t, from + long * 0.92, from + long * 1.35);
  }
  s.rear = 0.14 * up - 0.34 * bow + 0.1 * air;
  s.sink = 0.03 * bow + 0.045 * squash - 0.012 * up;
  s.arch = 0.36 * bow - 0.16 * squash;
  s.neck = 0.18 * up + 0.24 * bow + 0.16 * air - 0.18 * squash;
  s.head = 0.2 * bow + 0.14 * air;
  s.headRoll = 0.13 * wave(t, 1.5) * bow + 0.05 * wiggle;
  s.headYaw = 0.18 * wave(t, 1) * bow;
  s.lean = 0.13 * wiggle;
  s.twist = -0.16 * wiggle;
  s.shift = 0.016 * wiggle;
  s.jaw = 0.18 * bow + 0.3 * air;
  s.ears = bow - 0.9 * air + 0.5 * squash;
  s.lids = -0.4 * bow - 0.2 * air;
  s.tailLift = 0.7 * bow;
  s.tailSwing = -0.8 * wiggle + 0.6 * wave(t, 7) * bow * ease((t - 0.45) / 0.1);
  s.lift = 0.085 * air;
  s.wings = 0.25 * bow + 0.55 * air;
  s.flap = 0.35 * air;
  frontPaws(s, (paw, side) => {
    paw.free = Math.min(1, air * 1.6);
    paw.y = 0.045 * air;
    paw.z = 0.065 * bow + 0.03 * air;
    paw.x = 0.012 * bow + 0.008 * (side === 0 ? air : -air);
    paw.pitch = 0.5 * air;
  });
  return s;
}

export function growl(t: number, time: number): Stance {
  const s = neutral();
  // It draws itself up, then sinks and creeps forward, weaving, lips back; one snap at the end.
  const draw = hump(t, 0, 0.2);
  const low = ease((t - 0.08) / 0.24) * (1 - ease((t - 0.9) / 0.1));
  const snap = hump(t, 0.7, 0.84);
  const shudder = Math.sin(time * 47) * 0.03 * low;
  const weave = Math.sin(t * Math.PI * 2 * 1.35) * low;
  s.sink = 0.055 * low - 0.012 * draw;
  s.rear = 0.1 * draw - 0.12 * low - 0.06 * snap;
  s.arch = 0.22 * draw - 0.16 * low;
  s.neck = 0.22 * draw - 0.38 * low + 0.24 * snap;
  s.head = 0.24 * low - 0.1 * snap;
  s.headYaw = 0.26 * weave;
  s.headRoll = -0.1 * weave;
  s.twist = 0.12 * weave;
  s.lean = 0.05 * weave;
  s.jaw = (0.32 + shudder * 2) * low + 0.5 * snap;
  s.lids = 0.45 * low - 0.5 * snap;
  s.ears = 0.4 * draw - low;
  s.shift = shudder * 0.5 - 0.012 * weave;
  s.tailLift = 0.5 * low;
  s.tailSwing = 0.5 * Math.sin(t * Math.PI * 2 * 1.35 - 1) * low - 0.7 * snap;
  s.wings = 0.5 * low + 0.3 * snap;
  s.flap = 0.12 * low;
  frontPaws(s, (paw, side) => {
    // One paw after the other, stalking.
    const step = hump(t, 0.28 + side * 0.17, 0.46 + side * 0.17);
    paw.free = step * 0.9;
    paw.y = 0.03 * step;
    paw.z = 0.035 * ease((t - 0.34 - side * 0.17) / 0.12) * low;
  });
  return s;
}
