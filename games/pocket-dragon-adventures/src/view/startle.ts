import { momentNames } from "../rules/moments.ts";
import { ticksPerSecond } from "../rules/constants.ts";
import type { PlayState } from "../rules/types.ts";
import type { Stance } from "./beast/stance.ts";
import { ease } from "./beast/stance.ts";
import { shakeTalksAt } from "./moments.ts";

// How the dragon takes it when the Depths shake: it flinches low with its eyes wide and its ears flat, throws its head up to look at the
// vault coming apart, casts about it, and turns to say so, its jaw going with the words.
export interface Startle {
  // How frightened it is, how far its head is thrown up, and how much it is talking (0 to 1 each).
  alarm: number;
  up: number;
  talk: number;
}

export function startleOf(state: PlayState, alpha: number): Startle {
  if (momentNames[state.moment] === "shake") {
    const s = (state.tick - state.momentAt + alpha) / ticksPerSecond;
    if (s < 5.6)
      return {
        alarm: ease(s / 0.12) * (1 - 0.35 * ease((s - 4.4) / 1)),
        talk: ease((s - shakeTalksAt) / 0.25) * (1 - ease((s - 4.9) / 0.4)),
        up: ease((s - 0.7) / 0.4) * (1 - ease((s - shakeTalksAt + 0.2) / 0.4)),
      };
  }
  if (state.phase === "escape") {
    const s = (state.tick - state.escapeAt + alpha) / ticksPerSecond;
    if (s < 1.6) return { alarm: 1, talk: ease((s - 0.25) / 0.2), up: 0 };
  }
  return { alarm: 0, talk: 0, up: 0 };
}

// Eases what it shows toward what it feels, and lays it over its stance.
export function createStartled(): (
  stance: Stance,
  feels: Startle,
  time: number,
  dt: number,
  // How far round to its left the camera is, which it turns to as it speaks.
  toward: number,
) => void {
  const now: Startle = { alarm: 0, talk: 0, up: 0 };
  return (stance, feels, time, dt, toward) => {
    const quick = 1 - Math.exp(-14 * dt);
    now.alarm += (feels.alarm - now.alarm) * quick;
    now.up += (feels.up - now.up) * (1 - Math.exp(-8 * dt));
    now.talk += (feels.talk - now.talk) * quick;
    const { alarm, talk, up } = now;
    if (alarm < 0.01) return;
    const tremble = Math.sin(time * 53) * 0.012 * alarm;
    stance.sink += 0.05 * alarm * (1 - 0.5 * talk);
    stance.shift += tremble;
    stance.neck += -0.16 * alarm + 0.42 * up + 0.24 * talk;
    stance.head += 0.5 * up + 0.05 * talk * Math.sin(time * 9);
    stance.headYaw +=
      alarm * (1 - talk) * (0.34 * Math.sin(time * 3.4)) +
      talk *
        (0.12 * Math.sin(time * 4.1) +
          0.85 * Math.max(-1.1, Math.min(1.1, toward)));
    stance.headRoll += 0.09 * talk * Math.sin(time * 5.3);
    stance.ears = stance.ears * (1 - alarm) - 0.85 * alarm + 0.3 * talk;
    stance.lids = Math.min(stance.lids, -0.7 * alarm);
    stance.wings += 0.35 * alarm;
    stance.tailLift -= 0.35 * alarm;
    stance.jaw = Math.max(
      stance.jaw,
      0.22 * alarm,
      talk *
        (0.12 +
          0.55 *
            Math.abs(Math.sin(time * 11.5)) *
            (0.6 + 0.4 * Math.sin(time * 3.7))),
    );
  };
}
