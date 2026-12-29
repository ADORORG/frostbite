import { gardenBeds } from "../rules/layout.ts";
import type { HeroId } from "../rules/constants.ts";
import type { News, PlayState } from "../rules/types.ts";
import { madeWords } from "./creations.ts";

// The words on a share card, made at each turning point of the story: a title and a line. The lit tree's card is the last. Every word
// here is a draft for the owner.
export interface CardWords {
  // Whose picture is on it: one of the family; null for all of them together; or, left out, whoever leads.
  readonly hero?: HeroId | null;
  readonly id: string;
  readonly line: string;
  readonly title: string;
}

const found: Readonly<Record<string, CardWords>> = {
  ali: {
    hero: "ali",
    id: "ali",
    line: "He leads the way, and he is learning it is safe to be soft.",
    title: "Daddy is found",
  },
  heerah: {
    hero: "heerah",
    id: "heerah",
    line: "She senses what is coming, and she is learning to say what she needs.",
    title: "Mama is found",
  },
  kai: {
    hero: "kai",
    id: "kai",
    line: "He can build anything, and he is learning to be kind to his own mind.",
    title: "Kai is found",
  },
  zora: {
    hero: "zora",
    id: "zora",
    line: "She makes and mixes anything, and she is learning to love the land.",
    title: "Zora is found",
  },
};

export function cardFor(news: News, state: PlayState): CardWords | null {
  switch (news.kind) {
    case "sparky":
      return {
        id: "sparky",
        line: "The ancestors' whisper, made visible, grinning out of the light.",
        title: "Sparky is found",
      };
    case "found":
      return found[news.detail] ?? null;
    case "tower":
      return {
        hero: "kai",
        id: "tower",
        line: "Built again a step at a time, with a breath in the middle.",
        title: "Kai's tower stands",
      };
    case "bloomed":
      return state.garden.length === gardenBeds.length &&
        state.garden.every((stage) => stage === 2)
        ? {
            hero: "zora",
            id: "garden",
            line: "Plant it, tend it, love it, and the land loves you back.",
            title: "Zora's garden blooms",
          }
        : null;
    case "made":
      return madeWords(news.detail)?.card ?? null;
    case "drawer":
      return {
        hero: "ali",
        id: "drawer",
        line: "What was handed down in pain is passed on as joy.",
        title: "The drawer is open",
      };
    case "jackets":
      return {
        id: "jackets",
        line: "Six maridium threads, one harp, a whole family in light.",
        title: "The jackets are woven",
      };
    case "lit":
      return {
        hero: null,
        id: "tree",
        line: "The third strand shines gold, the ancestors come home, and the family holds on tight.",
        title: "The tree is lit",
      };
    default:
      return null;
  }
}

// The show's card: the family singing on the stage.
export const showCard: CardWords = {
  hero: null,
  id: "show",
  line: "On a stage under the stars, the family sings and dances with the ancestors.",
  title: "The family sings",
};

// The farewell's last card: the family lifting off.
export const flyingCard: CardWords = {
  hero: null,
  id: "flight",
  line: "Jackets lit, hand in hand, then up and away, one by one.",
  title: "The family flies",
};

// The words every card carries.
export const cardCopy = {
  game: "PEACEFUL SAVAGE",
  led: "Led by",
  name: "LIGHT THE TREE",
  number: "Number",
  play: "Come and play!",
  stats: {
    colour: "Colour",
    final: "Out of 10,000",
    healed: "Healed",
    level: "Level",
    rank: "Rank",
    score: "Score",
    threads: "Threads",
    time: "Time",
  },
} as const;

const passed = "Shared. Thank you for passing the light on.";
// The words round a card held up: each pair is for a keyboard and for a thumb, with the key to press in brackets.
export const panelCopy = {
  blocked: [
    "Right-click the card, copy the picture, and paste it to a friend.",
    "Press and hold the card, then pick Share.",
  ],
  close: ["[E] Close", "Close"],
  following: (left: number) => `Next card (${String(left)})`,
  fresh: "New card!",
  hint: [
    "Click the card to turn it over. Right-click it to copy or save it.",
    "Tap the card to turn it over. Press and hold it to share or save it.",
  ],
  play: ["[E] Keep playing", "Keep playing"],
  saved: [
    "Not in your downloads? Right-click the card and save it.",
    "Not in your downloads? Press and hold the card, then save it.",
  ],
  shared: [passed, passed],
  undrawn: "This browser could not draw the card.",
  yours: "Your cards",
} as const satisfies Record<
  string,
  string | readonly [string, string] | ((left: number) => string)
>;

// Where to play it.
export const playAt = "https://signet.frostfun.app/games";
