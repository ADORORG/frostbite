import { stepInt } from "@frostbite/game-sdk/seeded";

import { danceWindow, noDirection } from "./dance.ts";
import { startDrill } from "./drills.ts";
import type { Drill } from "./types.ts";

// A dance battle at the Dance Studio against one of the town's three battle dancers, call and response over three rounds: they dance a
// phrase (four moves, then five, then six) and the player answers it move for move, each on its beat. A move is a button with the stick
// held one way or let go. Every move answered right on its beat scores; the dancer's own score is set by who they are (8, 10 and 12 of
// the 15), and the player wins by beating it. The first dancer keeps to buttons, the second adds left and right, the third all four
// ways. The drill holds it: zone the dancer, code the fifteen moves, at the next answer due, score the answers landed.

export const battleGym = 9;
export const battleBeat = 15;
export const phrases = [4, 5, 6] as const;
export const answers = 15;
export const rivalScores = [8, 10, 12] as const;
// Two beats to get ready before the first call.
const lead = 2;

const sticksFor: readonly (readonly number[])[] = [
  [noDirection],
  [noDirection, 0, 4],
  [noDirection, 0, 2, 4, 6],
];

// The beats of every call and every answer, in order: each round its call, a beat's rest, then the answer.
function beats(): { readonly calls: number[]; readonly answers: number[] } {
  const calls: number[] = [];
  const replies: number[] = [];
  let start = lead;
  for (const length of phrases) {
    for (let move = 0; move < length; move += 1) {
      calls.push(start + move);
      replies.push(start + length + 1 + move);
    }
    start += length * 2 + 2;
  }
  return { answers: replies, calls };
}

const timing = beats();
// The tick each call is danced on, and each answer is due on.
export const callTicks = timing.calls.map((at) => at * battleBeat);
export const answerTicks = timing.answers.map((at) => at * battleBeat);
// The battle is over two beats after the last answer.
export const battleTicks = ((timing.answers.at(-1) ?? 0) + 2) * battleBeat;

export function startBattle(dancer: number, seed: number): Drill {
  const drill = startDrill(battleGym, seed);
  const sticks = sticksFor[dancer] ?? [noDirection];
  let rng = drill.rng;
  drill.code = Array.from({ length: answers }, () => {
    const stick = stepInt(rng, sticks.length);
    const button = stepInt(stick.state, 3);
    rng = button.state;
    return (sticks[stick.value] ?? noDirection) * 4 + button.value;
  });
  drill.rng = rng;
  drill.zone = dancer;
  drill.at = 0;
  drill.cue = 0;
  drill.cueAt = 0;
  return drill;
}

// One tick of the battle: an answer whose beat has passed unanswered is missed, and the next comes due. True once it is over.
export function battleTick(drill: Drill): boolean {
  drill.tick += 1;
  const due = answerTicks[drill.at];
  if (due !== undefined && drill.tick > due + danceWindow) {
    drill.misses += 1;
    drill.at += 1;
  }
  return drill.tick >= battleTicks;
}

// A move pressed: the answer due, if it is the move called and on its beat.
export function battlePress(drill: Drill, button: number, stick: number): void {
  const due = answerTicks[drill.at];
  if (
    due !== undefined &&
    Math.abs(drill.tick - due) <= danceWindow &&
    drill.code[drill.at] === stick * 4 + button
  ) {
    drill.score += 1;
    drill.at += 1;
  } else drill.misses += 1;
}

export const battleWon = (drill: Drill): boolean =>
  drill.score > (rivalScores[drill.zone] ?? answers);
