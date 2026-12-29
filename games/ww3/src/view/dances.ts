import { danceCount, tierOf } from "../rules/road/dance.ts";
import type { Act } from "./body/animate.ts";

// The sixty-nine dances as moves: each a loop of key poses hit on the beat, with a bounce, and for the harder ones a spin or a slide.
// The famous ones move the way their names say (the floss, the dab, the robot, the running man); the rest are built from the same key
// poses in their own orders, so no two dance alike.

export const dancePoses = [
  "danceUp",
  "danceRoof",
  "danceDabL",
  "danceDabR",
  "danceFlossA",
  "danceFlossB",
  "danceRobotA",
  "danceRobotB",
  "danceWaveA",
  "danceWaveB",
  "danceSquat",
  "danceKickL",
  "danceKickR",
  "discoUp",
  "discoDown",
  "danceRunA",
  "danceRunB",
  "danceClap",
  "danceBang",
  "danceLean",
  "danceBow",
  "danceSplit",
  "danceSpin",
] as const;

// The dances whose names say how they go.
const named: Readonly<Record<number, readonly string[]>> = {
  5: ["danceRoof", "danceUp", "danceRoof", "danceClap"],
  9: ["danceFlossA", "danceFlossB"],
  10: ["danceDabL", "danceDabR"],
  11: ["danceRunA", "danceRunB"],
  12: ["danceRobotA", "danceRobotB"],
  13: ["danceRoof", "danceUp"],
  16: ["danceWaveA", "danceWaveB"],
  20: ["discoUp", "discoDown"],
  23: ["danceLean", "stand"],
  29: ["danceBang", "stance"],
  41: ["danceBow", "stand"],
  50: ["danceSplit", "danceSpin"],
};

export interface Dance {
  readonly poses: readonly string[];
  // Beats a minute; how high each beat bounces (metres); turns per bar; how far it slides side to side (metres).
  readonly tempo: number;
  readonly bounce: number;
  readonly spin: number;
  readonly slide: number;
}

export function danceOf(dance: number): Dance {
  const index = ((dance % danceCount) + danceCount) % danceCount;
  const tier = tierOf(index);
  const pick = (at: number): string =>
    dancePoses[(index * 7 + at * 5 + tier) % dancePoses.length] ?? "danceUp";
  const length = tier === 1 ? 2 : 4;
  const poses = named[index] ?? Array.from({ length }, (_, at) => pick(at));
  return {
    bounce: 0.04 + (index % 4) * 0.025,
    poses,
    slide: tier >= 2 && index % 3 === 0 ? 0.35 : 0,
    spin: tier === 3 && index % 2 === 0 ? 1 : 0,
    tempo: tier === 3 ? 150 : 120,
  };
}

export interface Step {
  readonly act: Act;
  // Extra turn (radians) and a slide to the side (metres) on top of where they stand.
  readonly turn: number;
  readonly shift: number;
}

// Where in a dance someone is, `seconds` into it.
export function danceAt(dance: number, seconds: number): Step {
  const move = danceOf(dance);
  const beats = (seconds * move.tempo) / 60;
  const beat = Math.floor(beats);
  const into = beats - beat;
  const snap = Math.min(1, into * 3);
  const from = move.poses[beat % move.poses.length] ?? "stand";
  const to = move.poses[(beat + 1) % move.poses.length] ?? "stand";
  const bar = beats / move.poses.length;
  return {
    act: {
      face: "proud",
      lift: Math.abs(Math.sin(into * Math.PI)) * move.bounce,
      mix: snap * snap * (3 - 2 * snap),
      next: to,
      pose: from,
      snap: 3,
    },
    shift: Math.sin(bar * Math.PI) * move.slide,
    turn: move.spin * bar * Math.PI * 2,
  };
}
