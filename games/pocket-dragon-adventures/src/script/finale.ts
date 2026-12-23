import type { Line } from "./speech.ts";

// What is said on the last flight (so many seconds into it), and what the last title says. Drafts for the owner.
const calm = (text: string): Line => ({ mood: "calm", text });
const urgent = (text: string): Line => ({ mood: "urgent", text });
const old = (text: string): Line => ({ mood: "calm", text, who: "elder" });

export const flightLines: readonly (readonly [number, Line])[] = [
  [0.2, urgent("Hold on tight, everybody!")],
  [4.6, urgent("WOO-HOOOO! We're FLYING!")],
  [7.4, old("Look down. Nothing can grow in all that acid.")],
  [11.3, urgent("Then let's burn it clean! FIRE!")],
  [21.6, old("There. Now something good can grow.")],
  [26, calm("Look! Little lights! Where to now?")],
  [29, old("Home. The long way round.")],
];

export const finaleWords = {
  best: "Your best score yet",
  end: "The End",
  on: ["Press Enter: choose a dragon", "Tap: choose a dragon"],
  safe: "Every egg is safe, Keeper. The land is waking up.",
  score: "Your score",
  thanks: "Thank you for playing. Pocket Dragons artwork, pocketdragons.io",
} as const;
