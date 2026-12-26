import { gateOpensAt, ticksPerSecond } from "../../rules/constants.ts";
import { ringMoment } from "../../rules/moments.ts";
import { has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import { sealMoment } from "../../rules/world.ts";
import { ease } from "../beast/stance.ts";

// The relic core's timetable, worked out from the run's state alone. Asleep, its three rings stand askew. Each wandering egg turns one home
// (the outer, then the middle), in a scene of its own; near the gate with the shrine ready, the last turns, the power reaches the heart, the
// talons fly open, and the fire comes back out through every channel as the gate goes down.

// Where each ring stands askew (outer, middle, centre), in radians.
export const askew = [2.2, -2.6, 1.7] as const;
// A ring's own scene: when it starts to move, when it goes home, and when the power has filled it (seconds).
export const ringBeats = { home: 2.55, lit: 3.9, stir: 0.45 } as const;
// The last scene: the centre home, the power at the heart, the great flash over, and the fire out at the rim.
export const sealBeats = {
  flash: 2.65,
  glow: 2.3,
  trace: 4.8,
  turn: 1.6,
} as const;
// How far in the power has run with none, one, two and all of the rings home.
const reaches = [0, 0.31, 0.63, 1] as const;
const heats = [0.24, 0.42, 0.62, 1.15] as const;

const clamp = (value: number): number => Math.max(0, Math.min(1, value));

// How far round a ring has ground from its start (0) to home (1), `u` of the way through: in three heaves, the last let go of hard.
export function heave(u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const k = Math.min(2, Math.floor(u * 3));
  const f = u * 3 - k;
  const pushed = k === 2 ? f * f * f : ease(clamp(f * 1.25));
  return (k + pushed) / 3;
}

export interface CoreNow {
  // Each ring's angle, and how hard it is grinding round (0 to 1).
  readonly angles: readonly [number, number, number];
  readonly grinding: number;
  // The ring that is turning in its own scene, or -1; and how long since it went home (seconds, negative before).
  readonly turning: number;
  readonly since: number;
  readonly reach: number;
  readonly heat: number;
  // How fast the heart beats (beats a second), how bright each ring's runes are, how hard each flashes.
  readonly pulse: number;
  readonly runes: readonly [number, number, number];
  readonly flash: readonly [number, number, number];
  readonly open: number;
  readonly arcs: number;
  // Seconds since the great flash (negative before), and how far out the fire has come (0 at the rim, 1 at the heart, 2 for none).
  readonly shock: number;
  readonly blaze: number;
  // Seconds into the last scene, or -1.
  readonly sealing: number;
}

const three = (
  at: (ring: 0 | 1 | 2) => number,
): readonly [number, number, number] => [at(0), at(1), at(2)];
const from3 = (list: readonly number[], at: number): number => list[at] ?? 0;

export function coreAt(state: PlayState): CoreNow {
  const spent = (state.tick - state.momentAt) / ticksPerSecond;
  const played = (ring: number): boolean =>
    has(state.played, ringMoment + ring);
  const inSeal = state.moment === sealMoment;
  const sealed = has(state.played, sealMoment);
  const own = state.moment - ringMoment;
  const turning = own === 0 || own === 1 ? own : -1;
  const s = inSeal ? spent : -1;
  if (sealed || inSeal) {
    const t = inSeal ? spent : 99;
    const round = heave((t - 0.2) / (sealBeats.turn - 0.2));
    const spun =
      ease(clamp((t - sealBeats.glow) / 0.95)) * Math.PI * (t < 4 ? 2 : 0);
    const gather = clamp(
      (t - sealBeats.turn) / (sealBeats.glow - sealBeats.turn),
    );
    const flash = t < sealBeats.glow ? 0 : Math.exp(-(t - sealBeats.glow) * 4);
    const home = t < sealBeats.turn ? 0 : Math.exp(-(t - sealBeats.turn) * 5);
    return {
      angles: [spun, -spun, askew[2] * (1 - round)],
      arcs:
        t < sealBeats.glow ? 0.25 * round + 0.9 * gather : Math.max(0, flash),
      blaze:
        t < sealBeats.flash
          ? 2
          : 1.02 -
            1.1 *
              clamp(
                (t - sealBeats.flash) / (sealBeats.trace - sealBeats.flash),
              ),
      flash: [flash, flash, Math.max(home, flash)],
      grinding: round > 0 && round < 1 ? 1 : 0,
      heat: 0.62 + 0.75 * gather + 0.8 * flash,
      open: ease(clamp((t - sealBeats.glow) / 0.22)),
      pulse: 0.9 + 1.5 * gather,
      reach: reaches[2] + (reaches[3] - reaches[2]) * ease(gather),
      runes: [1, 1, clamp((t - sealBeats.turn) / 0.4)],
      sealing: s,
      shock: t - sealBeats.glow,
      since: t - sealBeats.turn,
      turning: inSeal ? 2 : -1,
    };
  }
  const home =
    played(1) && turning !== 1 ? 2 : played(0) && turning !== 0 ? 1 : 0;
  const round = heave(
    (spent - ringBeats.stir) / (ringBeats.home - ringBeats.stir),
  );
  const since = turning < 0 ? 99 : spent - ringBeats.home;
  const filled =
    turning < 0 ? 0 : ease(clamp(since / (ringBeats.lit - ringBeats.home)));
  const strain =
    turning >= 0 && spent < ringBeats.stir
      ? 0.012 * Math.sin(spent * 90) * (spent / ringBeats.stir)
      : 0;
  // It goes home hard enough to bounce.
  const bounce =
    since >= 0 && since < 1
      ? 0.035 * Math.exp(-9 * since) * Math.cos(since * 42)
      : 0;
  const lit = (ring: number): number =>
    ring < home ? 1 : ring === turning ? clamp(since / 0.7) : 0;
  const from = from3(reaches, turning < 0 ? home : turning);
  const to = from3(reaches, turning + 1);
  const warm = from3(heats, turning < 0 ? home : turning);
  const warmer = from3(heats, turning + 1);
  return {
    angles: three((ring) =>
      ring === turning
        ? askew[ring] * (1 - round) + strain + bounce
        : ring < home || (turning === 1 && ring === 0)
          ? 0
          : askew[ring],
    ),
    arcs: since >= 0 && since < 0.6 ? 0.5 * (1 - since / 0.6) : 0,
    blaze: 2,
    flash: three((ring) =>
      ring === turning && since >= 0 ? Math.exp(-4 * since) : 0,
    ),
    grinding: turning >= 0 && round > 0 && round < 1 ? 1 : 0,
    heat: turning < 0 ? warm : warm + (warmer - warm) * filled,
    open: 0,
    pulse: turning < 0 ? 0.62 + 0.12 * home : 0.9,
    reach: turning < 0 ? from : from + (to - from) * filled,
    runes: three((ring) => (turning === 1 && ring === 0 ? 1 : lit(ring))),
    sealing: -1,
    shock: -1,
    since,
    turning,
  };
}

// The heart's beat, `phase` beats in: a hard one and a soft one, then a rest.
export function beatAt(phase: number): number {
  const p = phase - Math.floor(phase);
  const thump = (at: number, wide: number): number =>
    Math.exp(-(((p - at) / wide) ** 2));
  return Math.min(1, thump(0.12, 0.055) + 0.6 * thump(0.32, 0.065));
}

// Whether the gate is on its way down in the last scene.
export const sinking = (now: CoreNow): boolean =>
  now.sealing * ticksPerSecond >= gateOpensAt &&
  now.sealing < gateOpensAt / ticksPerSecond + 1.4;
