import { type Line, line } from "./speech.ts";

// What whoever you play says in the middle of a moment: what to press, and when, at every step of it. These are said quickly and stay up
// until the step is done. A draft for the owner.
const say = (words: string, touch: string, mood: Line["mood"] = "calm") =>
  line("lead", mood, words, touch);

export const beatSteps = {
  first: say(
    "Watch the ring close! Press [E] right as it lands on the gold.",
    "Watch the ring close! Tap right as it lands on the gold.",
  ),
  missed: say(
    "Nearly! Wait until the ring touches the gold, then press [E].",
    "Nearly! Wait until the ring touches the gold, then tap.",
    "smile",
  ),
} as const;
// Each hand-key after the first beat, by its name.
export const keySteps: readonly Line[] = [
  say(
    "Now the Cup, to listen. Press [E] as the ring lands.",
    "Now the Cup, to listen. Tap as the ring lands.",
  ),
  say(
    "Now the Comb, to search. Press [E] as the ring lands.",
    "Now the Comb, to search. Tap as the ring lands.",
  ),
  say(
    "Now the Knot, to hold on. Press [E] as the ring lands.",
    "Now the Knot, to hold on. Tap as the ring lands.",
  ),
  say(
    "Now the Knock, to ask. Press [E] as the ring lands.",
    "Now the Knock, to ask. Tap as the ring lands.",
  ),
  say(
    "Now the Split, to open. Press [E] as the ring lands.",
    "Now the Split, to open. Tap as the ring lands.",
  ),
  say(
    "Now the Let-Go. Press [E] as the ring lands, and let it go.",
    "Now the Let-Go. Tap as the ring lands, and let it go.",
  ),
];

export const breathSteps = {
  in: say(
    "Breathe in with me. Hold [E] down, and don't let go yet.",
    "Breathe in with me. Press and hold, and don't let go yet.",
  ),
  letGo: say("Now! Let go of [E].", "Now! Lift your finger.", "open"),
  missed: say(
    "Not quite. Hold [E], count to four with me, then let go.",
    "Not quite. Hold, count to four with me, then let go.",
    "smile",
  ),
  out: say(
    "And breathe out, nice and slow. You don't have to press anything.",
    "And breathe out, nice and slow. You don't have to tap anything.",
  ),
} as const;
// The counts of the breath in.
export const countSteps: readonly Line[] = [
  say("Keep holding. One...", "Keep holding. One..."),
  say("Keep holding. Two...", "Keep holding. Two..."),
  say("Keep holding. Three...", "Keep holding. Three..."),
  say("Keep holding. Four...", "Keep holding. Four..."),
];

export const chooseSteps = {
  family: say(
    "What should I say? Press [1] or [2]. Pick the one that's kind and true.",
    "What should I say? Tap the one that's kind and true.",
  ),
  giant: say(
    "They want to be heard. Press [1] or [2], and say the kind, true thing.",
    "They want to be heard. Tap the kind, true thing to say.",
  ),
  snake: say(
    "It's trying to trick us. Press [1] or [2], and tell it something true.",
    "It's trying to trick us. Tap the answer that's true.",
    "worry",
  ),
  tricked: say(
    "That one was the trick. Try the other answer.",
    "That one was the trick. Tap the other answer.",
    "worry",
  ),
} as const;

export const centreStep = say(
  "Now look up. Press [E], and look yourself right in the eye.",
  "Now look up. Tap, and look yourself right in the eye.",
);
export const huddleStep = say(
  "Everybody in close! Press [E] for a family huddle.",
  "Everybody in close! Tap for a family huddle.",
  "smile",
);
export const leanStep = say(
  "He doesn't need fixing. Press [E] and I'll just sit with him.",
  "He doesn't need fixing. Tap and I'll just sit with him.",
);
