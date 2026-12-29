import {
  marksOf,
  type EmblemName,
  type Metal,
} from "@frostbite/game-sdk/emblems";

// The medallion each of Floe Run's badges is struck as when it is earned (`@frostbite/game-sdk/badges`): an emblem for what it is for and a
// metal for how hard it is. Silver for the first steps and the moves, gold for a round swept and for each hero's win, ice for the cold
// close calls and frost vision, and the iris of an aurora for a run that misses nothing.
export const markNames: Readonly<Record<string, readonly [EmblemName, Metal]>> =
  {
    "close-shave": ["leaf", "ice"],
    "crate-cracker": ["chest", "gold"],
    "crown-clear": ["crown", "gold"],
    "double-spark": ["diamond", "gold"],
    "first-crystal": ["diamond", "silver"],
    "first-egg": ["egg", "silver"],
    "first-key": ["key", "silver"],
    "floe-clear": ["snowflake", "gold"],
    "frost-sight": ["moon", "ice"],
    "heads-down": ["shield", "silver"],
    "hop-scotch": ["butterfly", "silver"],
    "island-hopper": ["mountain", "silver"],
    "perfect-haul": ["star", "iris"],
    "snow-crusher": ["rocket", "gold"],
    "sound-clear": ["wave", "gold"],
    "swift-floe": ["hourglass", "gold"],
    "untouched-floe": ["heart", "ice"],
    "wall-breaker": ["box", "ice"],
    "win-as-hrimm": ["mountain", "gold"],
    "win-as-lumen": ["lantern", "gold"],
    "win-as-nib": ["flame", "gold"],
    "win-as-pip": ["heart", "gold"],
    "win-as-volt": ["lightning", "gold"],
  };
export const floeMarks = marksOf(markNames);
