import { Vector3 } from "three";

import { ease, glitchyAt, lostAt, lostBeats as b } from "./beats.ts";

// Where the camera is in the film of the last rocket, what it looks at, and how long its lens is (degrees, the smaller the closer).
export const lostEye = new Vector3();
export const lostLook = new Vector3();

const set = (
  ex: number,
  ey: number,
  ez: number,
  lx: number,
  ly: number,
  lz: number,
): void => {
  lostEye.set(ex, ey, ez).add(lostAt);
  lostLook.set(lx, ly, lz).add(lostAt);
};

export function lostShot(s: number, time: number): number {
  const part = (from: number, to: number): number =>
    ease((s - from) / (to - from));
  if (s < b.close) {
    // In past the ribs, over the eggs, the sun coming up beyond the glass.
    const t = part(b.inside, b.close);
    set(1.5 - 0.7 * t, 1.55 - 0.3 * t, 3.1 - 0.6 * t, 0.05, 0.62, -0.3);
    return 52;
  }
  if (s < b.others) {
    // Close on one of them as it rocks, and cracks, and somebody looks out.
    const t = part(b.close, b.others);
    set(-0.2 - 0.12 * t, 0.92 + 0.06 * t, 1.42 - 0.2 * t, -0.5, 0.6, 0.06);
    return 34;
  }
  if (s < b.comes) {
    const t = part(b.others, b.comes);
    set(0.35 - 0.3 * t, 0.86, 2.15 - 0.12 * t, 0.02, 0.56 + 0.08 * t, 0);
    return 44;
  }
  if (s < b.grabs - 0.1) {
    // Past them, at what is coming together out of nothing.
    const t = part(b.comes, b.grabs);
    set(-0.95 + 0.25 * t, 0.62, 2.0 - 0.15 * t, 0.1, 1.08 - 0.12 * t, -0.8);
    return 48;
  }
  if (s < b.outside) {
    // Close as it gathers them in, and looks round at the sun.
    const t = part(b.grabs, b.goes);
    set(0.75 - 0.4 * t, 1.1 + 0.08 * t, 2.05 - 0.25 * t, 0.06, 1.0, -0.15);
    return 42;
  }
  if (s < b.flies) {
    // Out in the black, the rocket going away into the face of the sun, and somebody small coming the other way.
    const t = part(b.outside, b.flies);
    const { at } = glitchyAt(Math.min(s, b.bursts + 1.9), time);
    set(1.2 - 0.6 * t, 1.5, 4.6, 0, 0, 0);
    lostLook
      .set(6, 4, -60)
      .add(lostAt)
      .lerp(at, 0.22 + 0.2 * t);
    return 50;
  }
  if (s < b.drifts) {
    // Before it as it flies for its life, the blast coming up behind.
    const { at } = glitchyAt(Math.min(s, b.blast), time);
    const t = part(b.flies, b.blast);
    lostEye.set(at.x + 0.75 - 0.5 * t, at.y + 0.72, at.z + 2.5 - 0.35 * t);
    lostLook.set(at.x, at.y + 0.5, at.z);
    return 46;
  }
  if (s < b.hands - 0.3) {
    // Quiet. It turns over, going away from us.
    const { at } = glitchyAt(s, time);
    set(0.4, 0.5, 4.2, 0, 0, 0);
    lostLook.copy(at).setY(at.y + 0.1);
    return 44;
  }
  // The hands: up out of the dark; and close.
  const near = part(b.close2 - 1.2, b.close2 + 1.6);
  const slow = part(b.hands, b.end);
  set(
    0.3 - 0.36 * near - 0.1 * slow,
    1.75 - 0.35 * near,
    2.85 - 0.75 * near - 0.15 * slow,
    0,
    0.3 + 0.04 * near,
    0.5 - 0.06 * near,
  );
  return 40 - 5 * near;
}

// What falls over the picture: the dark between places, and the white of the blast.
export function lostVeil(s: number): {
  readonly dark: number;
  readonly white: number;
} {
  const near = (at: number, wide: number): number =>
    Math.max(0, 1 - Math.abs(s - at) / wide);
  return {
    dark: Math.max(
      near(b.inside, 0.28),
      near(b.outside, 0.12),
      Math.min(ease((s - b.dark + 0.9) / 0.9), 1 - ease((s - b.hands) / 1.3)),
      ease((s - b.fades) / 1.1),
    ),
    white: Math.max(
      0.55 * near(b.dives + 0.25, 0.35),
      Math.min(
        ease((s - b.blast) / 0.12),
        1 - ease((s - b.drifts - 0.1) / 0.9),
      ),
    ),
  };
}
