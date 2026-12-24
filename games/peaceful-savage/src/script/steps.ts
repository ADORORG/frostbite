import { type Line, line } from "./speech.ts";

// What whoever you play says in the middle of a moment: what to press, and when, at every step of it. These are said quickly and stay up
// until the step is done. A draft for the owner.
const say = (words: string, touch: string, mood: Line["mood"] = "calm") =>
  line("lead", mood, words, touch);

export const beatSteps = {
  first: say(
    "Press [E] when the ring touches the gold.",
    "Tap when the ring touches the gold.",
  ),
  // Missed again and again: the ring waits longer each time, and nobody has to stay.
  leave: say(
    "It gets easier. Or walk away, and it'll wait for us.",
    "It gets easier. Or drag to walk away. It'll wait for us.",
    "smile",
  ),
  missed: say(
    "So close! Wait for the gold, then [E].",
    "So close! Wait for the gold, then tap.",
    "smile",
  ),
} as const;
// Each hand-key after the first beat, by its name.
export const keySteps: readonly Line[] = [
  say(
    "The Cup, to listen. [E] on the gold.",
    "The Cup, to listen. Tap on the gold.",
  ),
  say(
    "The Comb, to search. [E] on the gold.",
    "The Comb, to search. Tap on the gold.",
  ),
  say(
    "The Knot, to hold on. [E] on the gold.",
    "The Knot, to hold on. Tap on the gold.",
  ),
  say(
    "The Knock, to ask. [E] on the gold.",
    "The Knock, to ask. Tap on the gold.",
  ),
  say(
    "The Split, to open. [E] on the gold.",
    "The Split, to open. Tap on the gold.",
  ),
  say("And the Let-Go. [E] on the gold.", "And the Let-Go. Tap on the gold."),
];

export const breathSteps = {
  in: say(
    "Breathe in with me. Hold [E] down.",
    "Breathe in with me. Press and hold.",
  ),
  letGo: say("Now let go of [E].", "Now lift your finger.", "open"),
  missed: say(
    "Once more. Hold [E], and count to four.",
    "Once more. Hold, and count to four.",
    "smile",
  ),
  out: say("And breathe out, slow.", "And breathe out, slow."),
} as const;
// The counts of the breath in.
export const countSteps: readonly Line[] = [
  say("One...", "One..."),
  say("Two...", "Two..."),
  say("Three...", "Three..."),
  say("Four...", "Four..."),
];

export const chooseSteps = {
  family: say(
    "[1] or [2]? Say what's kind and true.",
    "Tap what's kind and true.",
  ),
  giant: say(
    "They want to be heard. [1] or [2]?",
    "They want to be heard. Tap what's true.",
  ),
  snake: say(
    "It's a trick. Tell it what's true: [1] or [2]?",
    "It's a trick. Tap what's true.",
    "worry",
  ),
  tricked: say(
    "That was the trick. Try the other one.",
    "That was the trick. Tap the other one.",
    "worry",
  ),
} as const;

export const centreStep = say(
  "Now look up, right in the eye. [E].",
  "Now look up, right in the eye. Tap.",
);
export const huddleStep = say(
  "Everybody in close! Press [E].",
  "Everybody in close! Tap.",
  "smile",
);
export const leanStep = say(
  "Press [E], and just sit with him.",
  "Tap, and just sit with him.",
);
