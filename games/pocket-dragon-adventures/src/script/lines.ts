// Every word the game says, once: the quest tracker's lines, the prompts, the toasts and the rune stones' clues. A draft for the owner,
// like the milestones; another quest (the jungle, the tundra, the volcano) swaps this file for its own.
import type { Reachable } from "../rules/act.ts";

export const questTitle = {
  escape: "ESCAPE THE COLLAPSE",
  explore: "EXPLORE THE FORGOTTEN DEPTHS",
  hatching: "THE EGGS ARE HATCHING",
  out: "BRING THE EGGS HOME",
} as const;

// The steps of the quest, in the order the tracker offers them while exploring.
export const steps = {
  crossing: "Light the Crossing's four braziers",
  eggs: "Discover rare neon eggs",
  heart: "Take the Heart Egg from the shrine's nest",
  incubator: "Set the eggs in the incubator",
  run: "Run west through the Fire Run",
  runes: "Read the rune stones",
  wait: "Stay close while they hatch",
} as const;

export const prompts: Readonly<Record<Reachable["kind"], string>> = {
  egg: "Lift the neon egg",
  incubator: "Set the eggs in the incubator",
  nest: "Take the Heart Egg",
  rune: "Read the rune stone",
};

// What each rune stone says, read in any order: together they are the way to the shrine.
export const clues: readonly string[] = [
  "Four flames at the Crossing wake the way to the shrine.",
  "Red eyes guard the gallery. Fire puts them to sleep, or roll through between their blinks.",
  "Take the heart and the Depths fall. Run west, roll the blades, hop the molten cracks.",
];

export const toasts = {
  brazier: "The brazier blazes",
  charged: "Plasma charged: unleash a nova",
  crossing: "The Crossing is lit",
  drink: "You drink a potion",
  egg: "A rare neon egg",
  fainted: "Your dragon fainted",
  gate: "The shrine gate sinks away",
  heart: "The Depths are falling",
  hurt: "Ouch",
  nova: "Plasma nova",
  out: "Out under the evening sky",
  portcullis: "The portcullis rises",
  potion: "A healing potion",
  shard: "Crystal shard",
  time: "The torches gutter out",
  trap: "A laser rune goes dark",
  vine: "The vines burn away",
} as const;

export type ToastKey = keyof typeof toasts;
