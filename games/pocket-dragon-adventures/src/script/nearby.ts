import type { Line } from "./speech.ts";

// What the dragon says as it comes up to something it can use: which key, or which button on a touch screen (`touch`), and what it will do.
// `first` is for the first of its kind in a run; `again`, shorter, for the next one; and `still` for when somebody has stood by it a good
// while. A draft for the owner.
export interface Prompt {
  readonly first: Line;
  readonly again?: Line;
  readonly still?: Line;
}
const say = (mood: Line["mood"], text: string, touch: string): Line => ({
  mood,
  text,
  touch,
});

export const nearLines = {
  // The Forgotten Depths.
  brazier: {
    again: say(
      "calm",
      "Another cold one. Hold F!",
      "Another cold one. Hold Fire!",
    ),
    first: say(
      "calm",
      "Cold as stone. Hold F and I'll light it!",
      "Cold as stone. Hold Fire and I'll light it!",
    ),
    still: say(
      "calm",
      "Hold F and I'll breathe fire on it!",
      "Hold Fire and I'll breathe on it!",
    ),
  },
  crack: {
    again: say(
      "calm",
      "More cracks! Hold B to blast them.",
      "More cracks! Hold Blast.",
    ),
    first: say(
      "calm",
      "This wall is weak! Hold B to charge a blast, then let go!",
      "This wall is weak! Hold Blast to charge up, then let go!",
    ),
    still: say(
      "calm",
      "Hold B! I can blast this wall to bits.",
      "Hold Blast! I can smash this wall to bits.",
    ),
  },
  drop: {
    first: say(
      "worried",
      "That's a big drop! Hold Space and Shift to fly over.",
      "That's a big drop! Hold Hop to fly over.",
    ),
  },
  egg: {
    again: say(
      "calm",
      "Another egg! Press E to lift it.",
      "Another egg! Tap to lift it.",
    ),
    first: say(
      "calm",
      "There it is! Press E and I'll lift it, nice and easy.",
      "There it is! Tap and I'll lift it, nice and easy.",
    ),
    still: say(
      "calm",
      "Press E and I'll lift the egg.",
      "Tap anywhere and I'll lift the egg.",
    ),
  },
  gap: {
    first: say(
      "worried",
      "Mind the gap! Press Space to hop it.",
      "Mind the gap! Tap Hop to jump it.",
    ),
  },
  gate: {
    first: say(
      "worried",
      "The gate's shut! Hold B to blast it open!",
      "The gate's shut! Hold Blast to smash it open!",
    ),
  },
  hose: {
    again: say("calm", "Another hose! Press Space.", "Another hose! Tap Hop!"),
    first: say(
      "calm",
      "These hoses are fat! Press Space to hop over them.",
      "These hoses are fat! Tap Hop to jump over them.",
    ),
  },
  incubator: {
    first: say(
      "calm",
      "Press E to tuck the eggs in.",
      "Tap anywhere to tuck the eggs in.",
    ),
    still: say(
      "calm",
      "Nice and warm in there! Press E, and watch them hatch.",
      "Nice and warm in there! Tap, and watch them hatch.",
    ),
  },
  laser: {
    again: say(
      "worried",
      "Another eye! Hold F to burn it.",
      "Another eye! Hold Fire to burn it.",
    ),
    first: say(
      "worried",
      "Laser eyes! Hold F to burn them, or press C to roll past.",
      "Laser eyes! Hold Fire to burn them, or tap Roll.",
    ),
    still: say(
      "calm",
      "When the laser blinks off, press C to roll past!",
      "When the laser blinks off, tap Roll!",
    ),
  },
  nest: {
    first: say(
      "calm",
      "Press E to take the Heart Egg. Then get ready to run!",
      "Tap anywhere to take the Heart Egg. Then get ready to run!",
    ),
  },
  rune: {
    again: say("calm", "More writing! Press E.", "More writing! Tap to read."),
    first: say(
      "calm",
      "Old writing! Press E and I'll read it to you.",
      "Old writing! Tap and I'll read it to you.",
    ),
    still: say(
      "calm",
      "Press E and I'll read it out loud.",
      "Tap anywhere and I'll read it out loud.",
    ),
  },
  vine: {
    again: say("calm", "Vines again. Hold F!", "Vines again. Hold Fire!"),
    first: say(
      "calm",
      "Dry vines! Hold F and I'll burn right through.",
      "Dry vines! Hold Fire and I'll burn right through.",
    ),
    still: say(
      "calm",
      "Hold F! These vines will burn in one breath.",
      "Hold Fire! These vines will burn in one breath.",
    ),
  },
  // The vines to the secret garden, and back down.
  climb: {
    first: say(
      "calm",
      "Press E and up we climb!",
      "Tap anywhere and up we climb!",
    ),
  },
  down: {
    first: say(
      "calm",
      "Press E here when you want to climb back down.",
      "Tap here when you want to climb back down.",
    ),
  },
  // Defu's Lair.
  acid: {
    first: say(
      "worried",
      "Acid! That burns! Press Space to hop over it.",
      "Acid! That burns! Tap Hop to jump over it.",
    ),
  },
  answer: {
    again: say(
      "calm",
      "Is it this one? Press E to pick it.",
      "Is it this one? Tap to pick it.",
    ),
    first: say(
      "calm",
      "An answer stone! Press E to pick this one.",
      "An answer stone! Tap to pick this one.",
    ),
  },
  core: {
    again: say(
      "urgent",
      "Another core! Hold F to break it!",
      "Another core! Hold Fire to break it!",
    ),
    first: say(
      "urgent",
      "A power core! Hold F until it breaks!",
      "A power core! Hold Fire until it breaks!",
    ),
  },
  door: {
    first: say(
      "calm",
      "Press E to open the big door!",
      "Tap to open the big door!",
    ),
  },
  guard: {
    again: say(
      "worried",
      "Here's another! Hold F!",
      "Here's another! Hold Fire!",
    ),
    first: say(
      "worried",
      "He's under a spell! Hold F to burn it off him!",
      "He's under a spell! Hold Fire to burn it off him!",
    ),
  },
  lamp: {
    again: say("calm", "Hold F to light this one.", "Hold Fire to light it."),
    first: say(
      "calm",
      "Is this the right lamp? Hold F to light it.",
      "Is this the right lamp? Hold Fire to light it.",
    ),
  },
  lift: {
    first: say(
      "calm",
      "Press E to ride the lift up!",
      "Tap to ride the lift up!",
    ),
  },
  pump: {
    again: say(
      "calm",
      "Here's a pump! Hold F to burn it out.",
      "Here's a pump! Hold Fire to burn it out.",
    ),
    first: say(
      "calm",
      "This pump feeds the rocket! Hold F and burn it out!",
      "This pump feeds the rocket! Hold Fire and burn it out!",
    ),
  },
  riddle: {
    again: say(
      "calm",
      "Press E to hear the riddle again.",
      "Tap to hear the riddle again.",
    ),
    first: say(
      "calm",
      "A riddle! Press E and I'll read it out.",
      "A riddle! Tap and I'll read it out.",
    ),
  },
  rocket: {
    first: say(
      "urgent",
      "Hold F! Let's crack this rocket open!",
      "Hold Fire! Let's crack this rocket open!",
    ),
  },
} as const satisfies Record<string, Prompt>;
export type NearKey = keyof typeof nearLines;
