// Every word the game says, once: the quest tracker's lines, the prompts, the toasts and the rune stones' clues. A draft for the owner,
// like the milestones; another quest (the jungle, the tundra, the volcano) swaps this file for its own.
import type { Reachable } from "../rules/act.ts";
import type { Cue } from "../rules/guide.ts";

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
  bananas: "Blast the banana bunch",
  wait: "Stay close while they hatch",
} as const;

export const prompts: Readonly<Record<Reachable["kind"] | "lift", string>> = {
  egg: "Lift the neon egg",
  incubator: "Set the eggs in the incubator",
  nest: "Take the Heart Egg",
  rune: "Read the rune stone",
  vines: "Climb the vines",
  riddle: "Read the riddle",
  answer: "Choose this answer",
  door: "Open the door",
  lift: "Ride the lift up",
};

// What each rune stone says, read in any order: together they are the way to the shrine.
export const clues: readonly string[] = [
  "Four flames at the Crossing wake the way to the shrine.",
  "Red eyes guard the gallery. Fire puts them to sleep, or roll through between their blinks.",
  "Take the heart and the Depths fall. Run west, roll the blades, hop the molten cracks.",
];

export const toasts = {
  slam: "The gate slams shut: blast it open",
  smashed: "The gate is smashed",
  snare: "The gate is falling: get out",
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
  wall: "A cracked wall gives way",
  bunch: "The whole banana bunch, sent flying",
  satchel: "A satchel of $DUN",
} as const;

// What the clue scrolls say: three lie in the open, one in each nook behind a cracked wall.
export const scrollClues: readonly string[] = [
  "Cracked stone glows where it is weak. Hold your fire to charge a blast, then let it fly.",
  "The Crossing's four braziers and the three rune stones open the shrine. So do the violet and the cyan eggs.",
  "Laser runes blink in turn. Burn one and it sleeps for good.",
  "Behind the Beam Hall's west wall: a quiet place to remember the way. Vision slows the world; leap clear when rocks fall.",
  "The crypt's three flames lift the portcullis. A nova lights them all at once.",
  "When the Heart Egg leaves its nest the Depths will fall. Follow the glowing arrows west and never stop.",
];

// What is written along the Dragon Flute, to be read once its four pieces are one.
export const inscription =
  "Blow softly, little dragon. A friend will fly to you and guard you with fire. Then let me rest.";

// The escape's cues: what to do about the next danger, and the key or button that does it.
export const cueWords: Readonly<Record<Cue, string>> = {
  blast: "BLAST THE GATE",
  dodge: "GET CLEAR OF THE ROCK",
  fly: "FLY OVER THE DROP",
  hop: "HOP THE GAP",
  roll: "ROLL THROUGH",
  run: "RUN THIS WAY",
};
export const cueKeys: Readonly<Record<Cue, readonly [string, string]>> = {
  blast: ["HOLD B", "HOLD BLAST"],
  dodge: ["MOVE · B", "MOVE · BLAST"],
  fly: ["HOLD SPACE + SHIFT", "HOLD HOP"],
  hop: ["SPACE", "HOP"],
  roll: ["C", "ROLL"],
  run: ["SHIFT", "DRAG FAR"],
};

// Running the wrong way: dragon vision turns the dragon round, if it is rested.
export const lostWords = {
  resting: ["TURN", "TURN", "THE OTHER WAY"],
  seeing: ["V", "TAP THE EYE", "TURN TO THE WAY OUT"],
} as const;

// What the potion says when it is wanted: on a keyboard, and on a touch screen.
export const drinkWords = ["Q: drink", "Drink me"] as const;

// The skills, as the backpack and the skill-up toasts name them, and a combo's toast.
export const skillWords = {
  airHops: "Hops in the air",
  dashes: "Dashes in the air",
  flight: "Flight",
  vision: "Dragon vision",
} as const;
export type SkillName = keyof typeof skillWords;
export const skillUp = "skill up";
export const comboWord = "COMBO";
export const bestComboWord = "Best combo";

// The backpack's own words.
export const packWords = {
  clues: "Clues found",
  none: "No clues yet: look for glowing scrolls.",
  secrets: "Secret walls broken",
  skills: "Skills",
} as const;

export type ToastKey = keyof typeof toasts;
