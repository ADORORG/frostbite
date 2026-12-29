import { hump, wave } from "./shapes.ts";
import { ease, neutral, type Stance } from "./stance.ts";

// The dragon after its own tail. It sees it over one shoulder, and it is gone; over the other, gone again. So it goes for it, round one
// way, curled up on itself with its paws scrabbling, always half a turn behind; stops dead and looks both ways for where it went; feels it
// flick on the wrong side, and is off again the other way, faster, snapping; gets the end of it for a moment; and then the world goes on
// turning without it.
export const chaseSeconds = 7.6;

// One bout: when it runs, how far round it goes (turns, and which way).
const first = { from: 0.22, to: 0.43, turns: -1.5 } as const;
const second = { from: 0.55, to: 0.83, turns: 2.5 } as const;

const through = (t: number, { from, to }: { from: number; to: number }) =>
  ease((t - from) / (to - from));

// How far round it has turned (radians): out one way and back the other, so it ends as it began but for one whole turn.
export const chaseTurn = (t: number): number =>
  Math.PI *
  2 *
  (first.turns * through(t, first) +
    second.turns * through(t, second) +
    // A little too far each time, and back.
    -0.045 * hump(t, first.to - 0.02, first.to + 0.05) +
    0.06 * hump(t, second.to - 0.02, second.to + 0.06));

export function chase(t: number, time: number): Stance {
  const s = neutral();
  // Which way it is after it: -1 to its right, 1 to its left.
  const looks =
    -hump(t, 0.01, 0.115) +
    hump(t, 0.1, 0.205) -
    0.9 * hump(t, 0.44, 0.5) +
    1 * hump(t, 0.485, 0.565);
  const running =
    hump(t, second.from - 0.03, second.to + 0.03) ** 0.4 -
    hump(t, first.from - 0.035, first.to + 0.03) ** 0.4;
  const pace = Math.abs(running);
  const way = Math.sign(running);
  const after = Math.max(-1, Math.min(1, looks * (1 - pace) + running));
  const crouch = hump(t, 0.17, 0.25) + 0.8 * hump(t, 0.52, 0.58);
  // It snaps at it, and the last time it has it.
  const snaps =
    hump(t, 0.33, 0.37) +
    hump(t, 0.63, 0.665) +
    hump(t, 0.7, 0.735) +
    hump(t, 0.775, 0.84);
  const since = Math.max(0, t - second.to - 0.015);
  const dizzy = since > 0 ? Math.exp(-since * 11) * ease(since / 0.02) : 0;
  const reel = Math.sin(since * 92);
  const late = Math.sin(since * 92 - 1.1);
  // Head and tail bend round to the same side, like a bow drawn; its hips swing out.
  s.headYaw = 1.05 * after + 0.12 * wave(t, 23) * pace + 0.2 * dizzy * reel;
  s.twist = 0.86 * after;
  s.tailSwing =
    -2.1 * after -
    0.55 * wave(t, 11) * (1 - pace) * (1 - dizzy) +
    0.4 * dizzy * reel;
  s.tailCurl = 0.55 * Math.abs(after);
  s.lean = -0.3 * running - 0.12 * dizzy * late;
  s.shift = 0.02 * after + 0.035 * dizzy * late;
  s.neck = 0.12 * Math.abs(looks) - 0.24 * pace - 0.14 * dizzy;
  s.head = 0.14 * Math.abs(looks) - 0.1 * pace + 0.14 * dizzy * late;
  s.headRoll = -0.2 * after + 0.46 * dizzy * reel;
  s.sink = 0.045 * crouch + 0.026 * pace + 0.012 * dizzy;
  s.rear = -0.12 * crouch + 0.07 * snaps;
  s.arch = 0.12 * pace;
  s.jaw = 0.22 * pace + 0.7 * snaps + 0.3 * dizzy;
  s.ears = 0.8 * Math.abs(looks) + 0.35 * pace - 0.8 * dizzy;
  s.lids = -0.45 * Math.max(Math.abs(looks), pace) + 0.6 * dizzy;
  s.tailLift = 0.35 * Math.abs(looks) + 0.45 * pace;
  s.wings = 0.4 * pace + 0.45 * dizzy + 0.2 * crouch;
  s.flap = 0.2 * pace * wave(t, 17);
  // Its paws scrabble: the outer ones reach further than the inner, front ones across and back ones pushing.
  s.paws.forEach((paw, index) => {
    const turn = time * 21 + (index * Math.PI) / 2;
    const up = Math.max(0, Math.sin(turn));
    const across = index % 2 === 0 ? 1 : -1;
    paw.free = up * pace;
    paw.y = 0.055 * up * pace;
    paw.z = 0.05 * Math.cos(turn) * pace;
    paw.x =
      0.035 * Math.cos(turn) * way * pace +
      // Spread, to stop it falling over.
      0.026 * across * dizzy;
  });
  return s;
}
