import { visionLevels } from "../rules/constants.ts";
import {
  airHopsOf,
  dashesOf,
  flightLevelOf,
  flyMaxOf,
  visionFor,
} from "../rules/powers.ts";
import type { PlayState } from "../rules/types.ts";
import type { SkillName } from "../script/lines.ts";

// The dragon's skills as the page shows them, read from the run's state: its flight level (every ten hops; each flies further and longer),
// how many hops and dashes it may make in the air (more with rolls), and its dragon vision's level (each use lasts longer).
export const skillNames: readonly SkillName[] = [
  "flight",
  "airHops",
  "dashes",
  "vision",
];

export function skillLevel(state: PlayState, skill: SkillName): number {
  switch (skill) {
    case "flight":
      return flightLevelOf(state);
    case "airHops":
      return airHopsOf(state);
    case "dashes":
      return dashesOf(state);
    case "vision":
      return Math.min(visionLevels, state.visions);
  }
}

// One line for each skill in the backpack: its level and what it gives now (seconds of flight and of vision).
export function skillLines(state: PlayState): readonly string[] {
  const seconds = (ticks: number): string => `${(ticks / 30).toFixed(1)}s`;
  return [
    `Lv ${String(flightLevelOf(state))} · fly ${seconds(flyMaxOf(state))}`,
    `${String(airHopsOf(state))}`,
    `${String(dashesOf(state))}`,
    `Lv ${String(Math.min(visionLevels, state.visions))} · ${seconds(visionFor(state))}`,
  ];
}
