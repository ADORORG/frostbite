import {
  marksOf,
  type EmblemName,
  type Metal,
} from "@frostbite/game-sdk/emblems";

// The medallion each of Pocket Dragon's badges is struck as when it is earned (`@frostbite/game-sdk/badges`): an emblem that fits what it
// is for and a metal for how hard it is, silver for the first steps, gold for the big ones, ice for the cold and the close calls, and the
// iris of a rainbow for the whole quest's best.
export const markNames: Readonly<Record<string, readonly [EmblemName, Metal]>> =
  {
    "cheer-5": ["people", "silver"],
    "eggs-60": ["egg", "gold"],
    "fire-breath": ["flame", "gold"],
    "first-egg": ["egg", "silver"],
    "golden-egg": ["egg", "gold"],
    "golden-eggs-3": ["crown", "gold"],
    "guild-castle": ["crown", "silver"],
    "guild-charm": ["diamond", "iris"],
    "guild-eggs": ["moon", "gold"],
    "guild-favourite": ["heart", "gold"],
    "guild-first-friend": ["heart", "silver"],
    "guild-full": ["people", "gold"],
    "guild-gear": ["shield", "silver"],
    "guild-level-5": ["star", "gold"],
    "guild-never-napped": ["lightning", "gold"],
    "guild-swift": ["hourglass", "gold"],
    "hills-clear": ["mountain", "gold"],
    "hills-guards": ["moon", "silver"],
    "hills-no-bumps": ["shield", "gold"],
    "hills-rocket-eggs": ["rocket", "silver"],
    "ice-melter": ["snowflake", "ice"],
    "masterful-charm": ["diamond", "gold"],
    "metaplasma-300": ["atom", "ice"],
    "quest-all-eggs": ["egg", "iris"],
    "quest-all-hearts": ["heart", "iris"],
    "quest-all-secrets": ["key", "iris"],
    "quest-clear": ["crown", "gold"],
    "quest-one-heart": ["heart", "ice"],
    "quest-swift": ["hourglass", "iris"],
    "secret-charm": ["diamond", "ice"],
    "woods-all-clues": ["star", "silver"],
    "woods-allies": ["key", "silver"],
    "woods-chests-5": ["chest", "gold"],
    "woods-defused": ["rocket", "gold"],
    "woods-escape": ["leaf", "silver"],
    "woods-factory": ["lightning", "silver"],
    "woods-frozen-chest": ["chest", "ice"],
    "woods-lanterns": ["lantern", "gold"],
    "woods-launcher": ["egg", "ice"],
    "woods-swift": ["hourglass", "silver"],
  };
export const pocketMarks = marksOf(markNames);
