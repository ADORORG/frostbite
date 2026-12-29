import { Vector3 } from "three";

import { ringBeats, sealBeats } from "./core/clock.ts";
import { ease } from "./beast/stance.ts";

// How the relic core is filmed, close enough to touch. Where the camera is and what it looks at are left in `eye` and `look`, which the
// other moments share.
export const eye = new Vector3();
export const look = new Vector3();

// The core's middle on the gate's face (metres).
const face = { x: 0, y: 2.1, z: -25.7 } as const;

const at = (
  round: number,
  out: number,
  off: number,
  look_: number,
  over = 0,
): void => {
  const x = Math.cos(round);
  const y = Math.sin(round);
  eye.set(
    face.x + x * out - y * over,
    face.y + y * out + x * over,
    face.z + off,
  );
  look.set(face.x + x * look_, face.y + y * look_, face.z + 0.1);
};

// A ring going home: low across its face as it grinds round, sparks coming off it, drifting along its edge; then straight on, jolted back
// as it slams, and slowly in again as the light runs in toward the heart.
export function ringShot(ring: number, s: number): void {
  const middle = ring === 0 ? 0.92 : 0.6;
  if (s < ringBeats.home - 0.12) {
    const t = s / ringBeats.home;
    const round = ring === 0 ? 0.95 - 0.5 * t : 2.3 + 0.55 * t;
    at(round, middle + 0.42 - 0.12 * t, 0.62 - 0.08 * t, middle * 0.62, 0.34);
    return;
  }
  const since = s - ringBeats.home;
  const jolt = since > 0 ? Math.exp(-7 * since) : 0;
  const t = ease(since / 2);
  eye.set(
    face.x + 0.34 - 0.26 * t,
    face.y - 0.3 + 0.24 * t + 0.03 * jolt * Math.sin(since * 60),
    face.z + 2.35 - 0.62 * t + 0.16 * jolt,
  );
  look.set(face.x, face.y - 0.02, face.z);
}

// The last: right up to the heart as its collar grinds home, back as the power floods in and the talons fly open, further back as the fire
// runs out, then wide and high as the gate sinks and the banana bunch pours out.
export function sealShot(s: number): void {
  const { flash, glow, trace, turn } = sealBeats;
  if (s < turn) {
    const t = s / turn;
    at(-0.9 + 0.5 * t, 0.5 - 0.1 * t, 0.86 - 0.1 * t, 0.06, 0.1);
  } else if (s < glow) {
    const t = ease((s - turn) / (glow - turn));
    eye.set(face.x + 0.2 - 0.2 * t, face.y - 0.1, face.z + 1.15 + 0.5 * t);
    look.set(face.x, face.y, face.z);
  } else if (s < trace) {
    const t = ease((s - glow) / (trace - glow));
    const jolt = Math.exp(-6 * (s - glow));
    eye.set(
      face.x - 0.9 * t,
      face.y - 0.1 - 0.1 * t + 0.05 * jolt * Math.sin(s * 70),
      face.z + 1.75 + 1.7 * t + 0.3 * (s < flash ? 1 - jolt : 1),
    );
    look.set(face.x, face.y, face.z);
  } else {
    const t = ease(Math.min(1, (s - trace) / 1.3));
    eye.set(-0.9 - 1.7 * t, 2 + 0.9 * t, -21.95 + 2.35 * t);
    look.set(0, face.y - 1.5 * t, face.z - 0.8 * t);
  }
}
