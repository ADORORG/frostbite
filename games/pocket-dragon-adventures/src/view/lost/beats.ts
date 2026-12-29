import { Vector3 } from "three";

// When each part of the film of the last rocket comes, in seconds since it lit: through the roof and away; inside it, among the eggs, as they
// hatch in the light of the sun; Glitchy, out of nowhere, taking up the little ones; out, as it dives; the blast, and Glitchy curled round
// them; the long drift; and the hands.
export const lostBeats = {
  inside: 6.1,
  close: 8.6,
  crack: 10.2,
  others: 12.0,
  afraid: 13.2,
  comes: 14.7,
  whole: 15.9,
  grabs: 16.7,
  held: 17.4,
  goes: 18.5,
  outside: 18.9,
  bursts: 19.3,
  dives: 22.2,
  flies: 22.9,
  curls: 24.0,
  blast: 24.7,
  drifts: 25.0,
  dark: 30.0,
  hands: 30.6,
  lands: 33.8,
  close2: 35.6,
  holds: 36.2,
  fades: 41.8,
  end: 43,
} as const;

// All of it happens a long way from the Lair, round this place.
export const lostAt = new Vector3(0, 0, -900);

export const ease = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
// How far it is between two beats (0 to 1), smoothly.
export const between = (s: number, from: number, to: number): number =>
  ease((s - from) / (to - from));

// Which set it is on.
export type LostSet = "inside" | "outside" | "hands" | null;
export const lostSet = (s: number): LostSet =>
  s < lostBeats.inside
    ? null
    : s < lostBeats.outside
      ? "inside"
      : s < lostBeats.hands - 0.3
        ? "outside"
        : "hands";

// Where the sun is, and how big it looks (its radius), as they get nearer to it, and once they are thrown clear of it.
const sunWay = new Vector3(46, 30, -300);
export const sunSpot = new Vector3().copy(lostAt).add(sunWay);
export const sunSize = (s: number): number =>
  s < lostBeats.outside
    ? 62 + 34 * between(s, lostBeats.inside, lostBeats.outside)
    : s < lostBeats.drifts
      ? 150
      : 150 - 108 * between(s, lostBeats.drifts, lostBeats.dark);

// The last of the rocket's way (0 to 1 along it): past the camera, and round into the face of the sun.
const way = [
  new Vector3(-12, -5.5, -21),
  new Vector3(12, 5, -44),
  new Vector3(40, 27, -230),
] as const;
export function rocketAt(t: number, at: Vector3, along: Vector3): void {
  const u = Math.max(0, Math.min(1, t));
  const v = 1 - u;
  const [a, b, c] = way;
  along
    .copy(b)
    .sub(a)
    .multiplyScalar(v)
    .addScaledVector(c, u)
    .addScaledVector(b, -u)
    .normalize();
  at.copy(a)
    .multiplyScalar(v * v)
    .addScaledVector(b, 2 * u * v)
    .addScaledVector(c, u * u)
    .add(lostAt);
}

// Where Glitchy is, which way it faces (round from +z, nose down +, and rolled), and how much of it is here.
export interface GlitchyAt {
  readonly at: Vector3;
  readonly turn: readonly [number, number, number];
  readonly here: number;
  readonly glitch: number;
}
const spot = new Vector3();
const from = new Vector3();
export function glitchyAt(s: number, time: number): GlitchyAt {
  const b = lostBeats;
  if (s < b.outside) {
    // Out of nothing, before the glass; down to the eggs; up, turning to the sun; and gone.
    const down = between(s, b.whole + 0.1, b.grabs);
    const up = between(s, b.grabs + 0.25, b.held + 0.3);
    spot.set(
      0.1 - 0.05 * down,
      1.1 - 0.72 * down + 0.2 * up + 0.05 * Math.sin(time * 3),
      -1.25 + 1.15 * down - 0.1 * up,
    );
    const goes = between(s, b.goes - 0.35, b.goes);
    return {
      at: spot.add(lostAt),
      glitch: Math.max(
        1 - between(s, b.whole - 0.3, b.whole + 0.35),
        goes,
        0.7 * Math.max(0, 1 - Math.abs(s - b.grabs) * 6),
      ),
      here: Math.min(
        between(s, b.comes, b.whole),
        1 - between(s, b.goes - 0.3, b.goes),
      ),
      turn: [0.25 * down * (1 - up), 0.12 * Math.sin(time * 1.3), 0],
    };
  }
  if (s < b.flies) {
    // Out through the side of it, and past the camera.
    const t = Math.max(0, s - b.bursts);
    from.set(-5, -1.2, -25);
    spot.set(
      from.x + 1.35 * t + 0.6 * Math.sin(t * 2.4),
      from.y + 0.95 * t - 0.12 * t * t,
      from.z + 3.2 * t + 1.6 * t * t,
    );
    return {
      at: spot.add(lostAt),
      glitch: 1 - between(s, b.bursts, b.bursts + 0.6),
      here: between(s, b.bursts - 0.1, b.bursts + 0.35),
      turn: [0.25, 0.25 + 0.2 * Math.sin(t * 2), -0.35 * Math.sin(t * 2.4)],
    };
  }
  if (s < b.drifts) {
    const t = s - b.flies;
    const thrown = Math.max(0, s - b.blast);
    spot.set(
      0.12 * Math.sin(time * 2.2),
      0.1 * Math.sin(time * 3.1),
      0.5 * t + 9 * thrown,
    );
    return {
      at: spot.add(lostAt),
      glitch: between(s, b.blast - 0.05, b.blast + 0.1),
      here: 1,
      turn: [0.1, 0.1 * Math.sin(time * 1.7), 0.12 * Math.sin(time * 2.6)],
    };
  }
  // Thrown clear, turning over and over, slower and slower.
  const t = s - b.drifts;
  const spun = 5.2 * (1 - Math.exp(-t * 0.55));
  spot.set(-1.2 + 0.42 * t, 0.7 - 0.2 * t, 1.6 - 0.95 * t);
  return {
    at: spot.add(lostAt),
    // It sputters, now and then.
    glitch: 0.75 * Math.exp(-t * 1.6) + (Math.sin(t * 5.3) > 0.93 ? 0.5 : 0),
    here: 1,
    turn: [0.5 + spun * 0.75, 0.6 + spun * 0.35, 0.3 + spun * 0.5],
  };
}
