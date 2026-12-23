import type { DropName } from "../encore.ts";
import type { Line } from "./speech.ts";

// What is said and written after the end: what the ancient dragon has to say for itself, what the little one makes of what Defu dropped, how
// to pass the time with them, and the credits. Drafts for the owner.
const old = (text: string): Line => ({ mood: "calm", text, who: "elder" });
const calm = (text: string): Line => ({ mood: "calm", text });

export const elderLines: readonly Line[] = [
  old("Little one. I was asleep before there were stars. You woke me."),
  old("Climb up. It is a long way down, and a very long way up."),
  old("Every egg you carried is a light in me now. I feel each of them."),
  old("Your paws are small. Your heart is not."),
  old("I had two whole horns once. That is a story for a rainy age."),
  old("The one in blue was afraid. Fear counts eggs. Love carries them."),
  old("There are more caves than stars. I have seen them. You will too."),
];

export const dropLines: Readonly<Record<DropName, Line>> = {
  codex: calm("Her codex! Page nine is a drawing of ME? With hearts?"),
  mirror: calm("Her mirror. Ooh, who is that handsome dragon?"),
  plans: calm("The rocket plans! We could build a slide out of this."),
  sack: calm("A whole sack of $DUN! Pizza for every hatchling!"),
  teddy: calm("A teddy dragon? Awww. She liked us all along!"),
};
export const dropsDone = calm(
  "That's everything she dropped. I'm keeping the teddy.",
);

// What there is to do, on a keyboard and on a touch screen.
export const encoreHints = {
  bow: ["E: climb onto its head", "Tap: climb onto its head"],
  climb: ["", ""],
  fire: ["", ""],
  laugh: ["", ""],
  fly: ["E: skip", "Tap: skip"],
  rest: [
    "Go up to the ancient dragon. E by its tail: climb its back.",
    "Go up to the ancient dragon. Tap by its tail: climb its back.",
  ],
  ride: [
    "Arrows: walk. Shift: hurry. F: fire. E: climb down. Space: FLY!",
    "Drag: walk. Hold Fire: breathe fire. Tap: climb down. Hop: FLY!",
  ],
  title: ["", ""],
} as const;

export const encoreWords = {
  again: "Play again",
  dragon: "Choose a new dragon",
  surprises: "Surprises found",
} as const;

export const credits = {
  end: "The End",
  game: "Pocket Dragon Adventures",
  quest: "Dungeon Quest",
  run: "Your quest",
  cast: "Starring",
  roles: [
    ["Defu", "who flew home without her shoes on"],
    ["The Ancient One", "every egg you saved"],
    ["Ghost and Acid", "guards, now on holiday"],
    ["Blinky", "who licked the screen"],
    ["Three hatchlings", "themselves"],
  ],
  made: "Made with",
  thanks: [
    "Pocket Dragons artwork",
    "pocketdragons.io/creator-kit",
    "A Pocket Dragons community project",
    "Not an official Pocket Dragons product",
    "Defu and the kind hands begin from the MakeHuman community's body (CC0)",
    "Built for Frostbite",
  ],
  last: "Thank you for playing",
} as const;
