import { event, mode, type MatchState } from "./rules/match/types.ts";

// The take-down's slow motion. While anyone is being counted down in a pin the match runs at a little over half speed, and slower still
// for a moment when the one underneath kicks out or the three lands, so the camera in close on their faces (`view/takedown.ts`) can
// show every look. Only the pace of the ticks changes, never what a tick does, so the run replays the same. A press in slow motion
// counts in step with the ticks (a little over half of them get through), so fighting free is no easier slowed than at full speed.

export const pinPace = 0.6;
export const burstPace = 0.35;
export const burstSeconds = 1.2;

export interface SlowMo {
  // How fast the match runs now (1 at full speed), from the match and the clock (seconds).
  pace(match: MatchState | null, time: number): number;
  // Hears the match's events: a kick-out or the three slows it further for a moment.
  saw(events: readonly number[], time: number): void;
  // Whether a press goes through at the pace the match runs at now.
  press(): boolean;
}

export function createSlowMo(): SlowMo {
  let burstUntil = -1;
  let now = 1;
  let credit = 0;
  return {
    pace(match, time) {
      now =
        time < burstUntil
          ? burstPace
          : match?.wrestlers.some((w) => w.mode === mode.pinned) === true
            ? pinPace
            : 1;
      return now;
    },
    press() {
      credit += now;
      if (credit < 1 - 1e-9) return false;
      credit -= 1;
      return true;
    },
    saw(events, time) {
      if (
        events.some((code) => {
          const kind = Math.floor(code / 16);
          return kind === event.kickout || kind === event.count3;
        })
      )
        burstUntil = time + burstSeconds;
    },
  };
}
