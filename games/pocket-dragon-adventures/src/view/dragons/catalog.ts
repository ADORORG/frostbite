import { packs } from "./packs.ts";

// The Pocket Dragons, as the carousel shows them: a name, what each is about, and four stats out of ten. Speed comes first because it
// sets how fast each one runs (Lightning fastest; Light and Speed next; then Tiger and Shadow; and so on), and each has its own trail
// for when it moves fast. The stats, blurbs and trails are drafts for the owner.
export type DragonId = keyof typeof packs;
export type Trail =
  | "spark"
  | "streak"
  | "glitch"
  | "static"
  | "warp"
  | "ember"
  | "bubble"
  | "leaf"
  | "frost"
  | "shade";

export interface Dragon {
  readonly id: DragonId;
  readonly name: string;
  readonly blurb: string;
  readonly speed: number;
  readonly fire: number;
  readonly flight: number;
  readonly stealth: number;
  readonly trail: Trail;
}

const tiger: Dragon = {
  blurb: "Fierce little tiger of the forest, all heart.",
  fire: 8,
  flight: 6,
  id: "tiger",
  name: "Tiger",
  speed: 8,
  stealth: 6,
  trail: "ember",
};

export const dragons: readonly Dragon[] = [
  tiger,
  {
    blurb: "Golden and bright-eyed, first into any dungeon.",
    fire: 6,
    flight: 6,
    id: "blinky",
    name: "Blinky",
    speed: 6,
    stealth: 5,
    trail: "spark",
  },
  {
    blurb: "Heart-eyed and kind, braver than she looks.",
    fire: 5,
    flight: 7,
    id: "pinky",
    name: "Pinky",
    speed: 6,
    stealth: 6,
    trail: "spark",
  },
  {
    blurb: "Crackling with static, the fastest of all.",
    fire: 7,
    flight: 8,
    id: "lightning",
    name: "Lightning",
    speed: 10,
    stealth: 4,
    trail: "static",
  },
  {
    blurb: "A glow that outruns its own shadow.",
    fire: 6,
    flight: 9,
    id: "light",
    name: "Light",
    speed: 9,
    stealth: 3,
    trail: "streak",
  },
  {
    blurb: "Never still, leaves a blur where it was.",
    fire: 6,
    flight: 7,
    id: "speed",
    name: "Speed",
    speed: 9,
    stealth: 4,
    trail: "streak",
  },
  {
    blurb: "Slips through the dark without a sound.",
    fire: 6,
    flight: 7,
    id: "shadow",
    name: "Shadow",
    speed: 8,
    stealth: 10,
    trail: "shade",
  },
  {
    blurb: "Two moods, one dragon, flickering between.",
    fire: 7,
    flight: 6,
    id: "twoFace",
    name: "2Face",
    speed: 7,
    stealth: 7,
    trail: "glitch",
  },
  {
    blurb: "Bubbling and bold, never takes no for an answer.",
    fire: 8,
    flight: 5,
    id: "acid",
    name: "Acid",
    speed: 7,
    stealth: 5,
    trail: "bubble",
  },
  {
    blurb: "Half there, half not, and loves a fright.",
    fire: 4,
    flight: 8,
    id: "ghost",
    name: "Ghost",
    speed: 7,
    stealth: 9,
    trail: "shade",
  },
  {
    blurb: "Cool head, cold breath, steady paws.",
    fire: 3,
    flight: 6,
    id: "ice",
    name: "Ice",
    speed: 6,
    stealth: 6,
    trail: "frost",
  },
  {
    blurb: "Wobbly, bouncy and impossible to keep down.",
    fire: 4,
    flight: 5,
    id: "jelly",
    name: "Jelly",
    speed: 6,
    stealth: 5,
    trail: "bubble",
  },
  {
    blurb: "Glowing cracks and a temper to match.",
    fire: 10,
    flight: 5,
    id: "lava",
    name: "Lava",
    speed: 6,
    stealth: 3,
    trail: "ember",
  },
  {
    blurb: "Gentle, round and stronger than anyone.",
    fire: 5,
    flight: 4,
    id: "panda",
    name: "Panda",
    speed: 5,
    stealth: 6,
    trail: "leaf",
  },
  {
    blurb: "Carries the night sky; bends gravity a little.",
    fire: 6,
    flight: 9,
    id: "space",
    name: "Space",
    speed: 7,
    stealth: 7,
    trail: "warp",
  },
  {
    blurb: "Rooted, patient, and grows on everyone.",
    fire: 3,
    flight: 4,
    id: "tree",
    name: "Tree",
    speed: 5,
    stealth: 8,
    trail: "leaf",
  },
  {
    blurb: "Splashes first, asks questions later.",
    fire: 2,
    flight: 6,
    id: "water",
    name: "Water",
    speed: 6,
    stealth: 6,
    trail: "bubble",
  },
];

export const dragonOf = (id: DragonId): Dragon =>
  dragons.find((dragon) => dragon.id === id) ?? tiger;
