import { startState, stepInt } from "@frostbite/game-sdk/seeded";

import { learn, lessonPress, lessonTick, studio } from "./dance.ts";
import type { Drill, RoadState } from "./types.ts";

// The three hometown dojos' drills, each twenty seconds of timing:
//
// - Proof-of-Work Gym, "Hash Lift": a marker sweeps a bar; any button while it is in the zone is a rep. Raises power and toughness.
// - Zero-Knowledge Dojo, "Proof Parry": a cue points one of four ways for a moment; grapple with the stick that way is a parry. Raises
//   speed and technique.
// - Smart Contract Lab, "Combo Compile": a code of buttons; press it in order to compile it. Raises charisma and starts the next match
//   with momentum.
// - The Dance Studio: a dance's steps on the beat (see dance.ts). Raises speed, charisma and technique, and masters the dance.

export const drillTicks = 600;
export const liftSpeed = 22;
export const cueEvery = 40;
export const cueOpen = 24;
export const cueDirections = [0, 2, 4, 6] as const;

const roll = (drill: Drill, below: number): number => {
  const next = stepInt(drill.rng, below);
  drill.rng = next.state;
  return next.value;
};

const codeLength = (score: number): number =>
  4 + Math.min(2, Math.floor(score / 3));

function newCode(drill: Drill): void {
  drill.code = Array.from({ length: codeLength(drill.score) }, () =>
    roll(drill, 3),
  );
  drill.at = 0;
}

export function startDrill(gym: number, seed: number): Drill {
  const drill: Drill = {
    at: 0,
    code: [],
    cue: 0,
    cueAt: 30,
    gym,
    misses: 0,
    rng: startState(seed),
    score: 0,
    tick: 0,
    zone: 0,
  };
  drill.zone = 200 + roll(drill, 600);
  drill.cue = cueDirections[roll(drill, 4)] ?? 0;
  newCode(drill);
  return drill;
}

// Where the Hash Lift's marker is on a tick of the drill, 0 to 1000 and back.
export function liftAt(tick: number): number {
  const phase = (tick * liftSpeed) % 2_000;
  return phase <= 1_000 ? phase : 2_000 - phase;
}

export const liftHalfWidth = (score: number): number =>
  Math.max(60, 170 - score * 10);

export const copyDrill = (drill: Drill): Drill => ({
  ...drill,
  code: [...drill.code],
});

// One tick of a drill: a Proof Parry cue that closes unanswered is a miss, and the next one opens.
export function drillTick(drill: Drill): void {
  drill.tick += 1;
  if (drill.gym === studio) return lessonTick(drill);
  if (drill.gym !== 1 || drill.tick < drill.cueAt + cueEvery) return;
  if (drill.cue >= 0) drill.misses += 1;
  drill.cueAt += cueEvery;
  drill.cue = cueDirections[roll(drill, 4)] ?? 0;
}

export function drillPress(drill: Drill, button: number, stick: number): void {
  if (drill.gym === studio) return lessonPress(drill, button, stick);
  if (drill.gym === 0) {
    if (
      Math.abs(liftAt(drill.tick) - drill.zone) <= liftHalfWidth(drill.score)
    ) {
      drill.score += 1;
      drill.zone = 200 + roll(drill, 600);
    } else drill.misses += 1;
    return;
  }
  if (drill.gym === 1) {
    const open =
      drill.cue >= 0 &&
      drill.tick >= drill.cueAt &&
      drill.tick < drill.cueAt + cueOpen;
    if (open && button === 1 && stick === drill.cue) {
      drill.score += 1;
      drill.cue = -1;
    } else drill.misses += 1;
    return;
  }
  if (drill.code[drill.at] === button) {
    drill.at += 1;
    if (drill.at < drill.code.length) return;
    drill.score += 1;
    newCode(drill);
  } else {
    drill.misses += 1;
    drill.at = 0;
  }
}

const starLines: readonly (readonly [number, number, number])[] = [
  [4, 8, 12],
  [5, 9, 13],
  [2, 5, 8],
  [14, 24, 32],
];

export function starsFor(drill: Drill): number {
  const [one, two, three] = starLines[drill.gym] ?? [99, 99, 99];
  if (drill.score >= three) return 3;
  if (drill.score >= two) return 2;
  return drill.score >= one ? 1 : 0;
}

// What a drill's stars add, each stat's training capped at four.
export function reward(road: RoadState, drill: Drill, stars: number): void {
  const gym = drill.gym;
  const gains: readonly [number, number][] =
    gym === studio
      ? [
          [1, stars >= 1 ? 1 : 0],
          [4, stars >= 2 ? 1 : 0],
          [2, stars >= 3 ? 1 : 0],
        ]
      : gym === 0
        ? [
            [0, stars >= 1 ? 1 : 0],
            [0, stars >= 3 ? 1 : 0],
            [3, stars >= 2 ? 1 : 0],
          ]
        : gym === 1
          ? [
              [1, stars >= 1 ? 1 : 0],
              [2, stars >= 2 ? 1 : 0],
              [2, stars >= 3 ? 1 : 0],
            ]
          : [
              [4, stars >= 1 ? 1 : 0],
              [4, stars >= 3 ? 1 : 0],
            ];
  for (const [stat, gain] of gains)
    road.boost[stat] = Math.min(4, (road.boost[stat] ?? 0) + gain);
  if (gym === 2) road.momentum = Math.min(1_000, road.momentum + stars * 150);
  if (gym === studio) learn(road, drill.zone, stars);
  road.xp += stars * 25;
  road.gyms |= 1 << gym;
}
