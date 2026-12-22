import { PerspectiveCamera, Vector3 } from "three";

import { hatchTicks, ticksPerSecond } from "../rules/constants.ts";
import { eggs, incubator } from "../rules/level.ts";
import { momentNames, momentTicks } from "../rules/moments.ts";
import type { PlayState } from "../rules/types.ts";
import { ease } from "./beast/stance.ts";
import { propBetween, pulledIn } from "./camera.ts";

// The Depths' moments on screen, each a short film the rules hold the world still for, then a slow pull back to the dragon: all four
// Crossing braziers blazing (close on one as it catches, a crane up over the hall, then a turn to the shrine gate it wakes); the crypt's
// flames rising and the portcullis lifting; the flute coming together (a slow turn round the dragon); another dragon answering it (low
// ahead of the dragon, looking back at it and up as the helper dives in over it); the Depths shaking as an egg is lifted; the shrine's seal burning open (close on the seal,
// then wide as the gate sinks and the banana bunch pours out). And the ending: from the eggs' going into the incubator, a slow turn
// round its pad that ends on the dragon and its hatchlings, and keeps turning behind the card.
export const backSeconds = 1.6;

const eye = new Vector3();
const look = new Vector3();

const lengthOf = (moment: number): number =>
  (momentTicks[moment] ?? 0) / ticksPerSecond;

// Where the camera is `s` seconds into the moment, for a dragon at `hero` (metres).
export function momentShot(
  moment: number,
  s: number,
  hero: Vector3,
  yaw = 0,
): void {
  const name = momentNames[moment] ?? "none";
  const total = lengthOf(moment);
  const k = total > 0 ? Math.max(0, Math.min(1, s / total)) : 1;
  if (name === "fires") {
    if (s < 1.1) {
      const t = s / 1.1;
      eye.set(2.1 + t * 0.4, 0.85 + t * 0.2, -15.1 - t * 0.3);
      look.set(3.5, 1.15, -16.5);
    } else if (s < 2.6) {
      const t = ease((s - 1.1) / 1.5);
      const round = Math.PI * (0.3 + 0.55 * t);
      const reach = 6.4 - t;
      eye.set(
        Math.cos(round) * reach,
        3 + 2 * t,
        -19.5 + Math.sin(round) * reach,
      );
      look.set(0, 0.8, -20);
    } else {
      const t = ease((s - 2.6) / Math.max(0.1, total - 2.6));
      // Wide of the rune stone's beam, down the hall to the shrine gate it has woken.
      eye.set(2.6 - 0.8 * t, 2.3 - 0.4 * t, -17.6 - 4.4 * t);
      look.set(0, 1.4, -26.6);
    }
  } else if (name === "gate") {
    if (s < 1.2) {
      const t = ease(s / 1.2);
      eye.set(19 + t, 3.4, -19.5);
      look.set(16.5 + 10.5 * t, 1, -15.5);
    } else {
      const t = ease((s - 1.2) / Math.max(0.1, total - 1.2));
      eye.set(25.8 + 1.4 * t, 1.4 + 0.1 * t, -20);
      look.set(30, 1.7 + 0.7 * t, -20);
    }
  } else if (name === "shake") {
    shakeShot(s, hero, yaw);
  } else if (name === "seal") {
    sealShot(s);
  } else if (name === "flute") {
    const round = 0.7 + k * 2.2;
    eye.set(
      hero.x + Math.sin(round) * 1.9,
      hero.y + 0.95,
      hero.z + Math.cos(round) * 1.9,
    );
    look.set(hero.x, hero.y + 0.85, hero.z);
  } else {
    // The call: low ahead of the dragon, looking back at it and up as the helper dives in over it from behind.
    const ahead = { x: Math.sin(yaw), z: -Math.cos(yaw) };
    eye.set(hero.x + ahead.x * 2.1, hero.y + 0.55, hero.z + ahead.z * 2.1);
    look.set(
      hero.x - ahead.x * 0.5,
      hero.y + 0.7 + 0.9 * ease(k),
      hero.z - ahead.z * 0.5,
    );
  }
}

// The Depths shaking as an egg is lifted: close on the dragon's startled face, low beside it looking up at the vault as it cracks and comes
// down, then out in front of it as it says what it thinks of that. Filmed from whichever side of it has room.
const sides = [1.05, -1.05, 1.4, -1.4, 0.8, -0.8, 1.9, -1.9] as const;
export const shakeTalksAt = 2.5;
const from = new Vector3();
const to = new Vector3();
// Whether the way from `from` to a point keeps well clear of the altars' claws, the walls and everything standing.
const inView = (want: Vector3): boolean =>
  pulledIn(from, want).distanceTo(want) < 0.01 &&
  !propBetween(from, want) &&
  eggs.every((egg) => {
    const x = egg.x / 1000 - from.x;
    const z = egg.z / 1000 - from.z;
    const dx = want.x - from.x;
    const dz = want.z - from.z;
    const t = Math.max(
      0,
      Math.min(1, (x * dx + z * dz) / Math.max(1e-6, dx * dx + dz * dz)),
    );
    return Math.hypot(x - dx * t, z - dz * t) > 0.85;
  });
function shakeShot(s: number, hero: Vector3, yaw: number): void {
  const place = (round: number, out: number, up: number): Vector3 =>
    to.set(
      hero.x + Math.sin(yaw + round) * out,
      hero.y + up,
      hero.z - Math.cos(yaw + round) * out,
    );
  from.set(hero.x, hero.y + 0.9, hero.z);
  const side =
    sides.find(
      (round) =>
        inView(place(round, 2.4, 1)) &&
        inView(place(round + Math.sign(round) * 0.3, 2.2, 1)),
    ) ?? sides[0];
  if (s < 1.15) {
    eye.copy(place(side, 1.5 - 0.2 * (s / 1.15), 0.72));
    look.set(hero.x, hero.y + 0.62, hero.z);
  } else if (s < shakeTalksAt) {
    const t = ease((s - 1.15) / (shakeTalksAt - 1.15));
    // Its head stays in the corner of the picture, looking where we look.
    eye.copy(place(side + Math.sign(side) * 0.5, 1.75, 0.38));
    look.copy(place(side + Math.PI, 1.6, 1 + 2.3 * t));
  } else {
    const t = ease((s - shakeTalksAt) / 2.6);
    eye.copy(
      place(side + Math.sign(side) * 0.25 * t, 2.35 - 0.6 * t, 0.95 - 0.12 * t),
    );
    look.set(hero.x, hero.y + 0.62, hero.z);
  }
}

// The seal: close on it as its centre turns true and it glows and flashes, back a little as the fire runs its lines, then wide and high as
// the gate sinks and the banana bunch pours out.
function sealShot(s: number): void {
  const face = { x: 0, y: 2.1, z: -25.72 };
  if (s < 2.1) {
    const t = ease(Math.max(0, s - 1) / 1.1);
    eye.set(0.5 - 0.35 * t, 2.15, -23.3 - 0.6 * t);
    look.set(face.x, face.y, face.z);
  } else if (s < 3.9) {
    const t = ease((s - 2.1) / 1.8);
    eye.set(0.15 - 1.05 * t, 2.15 - 0.15 * t, -23.9 + 1.6 * t);
    look.set(face.x, face.y, face.z);
  } else {
    const t = ease(Math.min(1, (s - 3.9) / 1.3));
    eye.set(-0.9 - 1.7 * t, 2 + 0.9 * t, -22.3 + 2.7 * t);
    look.set(0, face.y - 1.5 * t, face.z - 0.8 * t);
  }
}

// The ending's turn round the incubator's pad, `s` seconds after the eggs went in.
export function endingShot(s: number, hero: Vector3): void {
  const pad = { x: incubator.x / 1000, z: incubator.z / 1000 };
  // From the north-east (the grown dragon stands east of the pad, the hatchlings look at it), round toward the north, away from the
  // tubes' glow to the south.
  const centre = { x: (pad.x * 2 + hero.x) / 3, z: (pad.z * 2 + hero.z) / 3 };
  const round = -0.8 - 0.12 * s;
  const reach = 4.6 - 1 * ease(s / (hatchTicks / ticksPerSecond));
  eye.set(
    centre.x + Math.cos(round) * reach,
    1.6 + 0.3 * Math.sin(s * 0.3),
    centre.z + Math.sin(round) * reach,
  );
  look.set(centre.x, 1.05, centre.z);
}

const aimer = { eye, look };
const turn = new PerspectiveCamera();

// Where the moment (or the ending) puts the camera and how much of it (0 to 1, easing back to the rig's own shot after a moment filmed from
// afar), or null when neither is playing.
export function momentAim(
  state: PlayState,
  alpha: number,
  hero: Vector3,
): {
  readonly eye: Vector3;
  readonly look: Vector3;
  readonly blend: number;
} | null {
  if (
    state.phase === "hatching" ||
    (state.ended && state.cause === "hatched")
  ) {
    const s = (state.tick - state.hatchAt + alpha) / ticksPerSecond;
    endingShot(s, hero);
    return { ...aimer, blend: ease(s / 1.2) };
  }
  // What it reads is seen through its own eyes (`eyes.ts`).
  const kind = momentNames[state.moment];
  if (state.moment === 0 || kind === "read" || kind === "scroll") return null;
  const total = lengthOf(state.moment);
  const s = (state.tick - state.momentAt + alpha) / ticksPerSecond;
  // Each moment cuts in; the flute's and the call's, filmed close to the dragon, cut back too, and the others ease back to the dragon.
  const close = state.moment === 3 || state.moment === 4;
  if (s >= total + (close ? 0 : backSeconds)) return null;
  momentShot(
    state.moment,
    Math.min(s, total - 0.001),
    hero,
    (state.facing * Math.PI) / 8,
  );
  // In the escape the camera stays west of the collapse's front, as the rig keeps it.
  if (state.phase === "escape")
    eye.x = Math.min(eye.x, state.front / 1000 - 0.8);
  const blend = s < total ? 1 : 1 - ease((s - total) / backSeconds);
  return { ...aimer, blend };
}

// Turns the camera toward a moment's shot (already placed by the rig for play); true while it does.
export function aimMoment(
  camera: PerspectiveCamera,
  state: PlayState,
  alpha: number,
  hero: Vector3,
): boolean {
  const aim = momentAim(state, alpha, hero);
  if (aim === null || aim.blend <= 0) return false;
  turn.position.copy(aim.eye);
  turn.lookAt(aim.look);
  camera.position.lerp(aim.eye, aim.blend);
  camera.quaternion.slerp(turn.quaternion, aim.blend);
  return true;
}
