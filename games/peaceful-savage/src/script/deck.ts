import type { HeroId } from "../rules/constants.ts";

// The family's card game, for feelings: draw a card, somebody in the family answers it first, and then it is your turn, out loud, in your
// head, or not at all. Passing is always a good answer. Nothing is typed, kept or scored. The cards here are a draft for the owner, to be
// changed for the real deck's own.
export type Suit = "deep" | "light" | "see";

export interface PromptCard {
  readonly ask: string;
  // Who of the family answers first, and what they say.
  readonly by: HeroId;
  readonly first: string;
  readonly suit: Suit;
  readonly title: string;
}

export const deckWords = {
  another: "Draw another card",
  does: "A game for getting to know each other. Draw a card, listen, and answer if you want to.",
  draw: "Draw a card",
  look: "Three kinds of card: light, seeing each other, and deep. You can always pass.",
  move: "Do it together",
  name: "ME.SAW.ME.",
  stacked: ["ME.", "SAW.", "ME."],
  pass: "[E] Pass, and put it back",
  suits: {
    deep: "A deep card",
    light: "A light card",
    see: "A seeing card",
  },
  tapPass: "Pass, and put it back",
} as const;

export const promptCards: readonly PromptCard[] = [
  {
    ask: "Show how today felt with one move. Everybody copies it.",
    by: "zora",
    first: "Zora: Mine is a spin, then a flop!",
    suit: "light",
    title: "One move",
  },
  {
    ask: "Pick someone here. Name one thing they did that nobody noticed.",
    by: "heerah",
    first: "Mama: Kai, you left the porch light on for your dad. I saw.",
    suit: "see",
    title: "I saw that",
  },
  {
    ask: "Put a hand where today is sitting in your body. Breathe there, slowly, three times.",
    by: "ali",
    first: "Daddy: Mine's in my shoulders. I didn't know until I looked.",
    suit: "deep",
    title: "Where it sits",
  },
  {
    ask: "What made you laugh this week? Act it out.",
    by: "kai",
    first: "Kai: Zora sneezed glitter. For real.",
    suit: "light",
    title: "Again, again",
  },
  {
    ask: "Look at someone for one slow breath. Then tell them something true and kind.",
    by: "zora",
    first: "Zora: Mama, your voice makes the room warmer.",
    suit: "see",
    title: "One slow breath",
  },
  {
    ask: "What do you need more of just now? A word is enough.",
    by: "heerah",
    first: "Mama: Quiet. And a hug, after the quiet.",
    suit: "deep",
    title: "More of this",
  },
  {
    ask: "Everybody make the sound of your favourite place.",
    by: "ali",
    first: "Daddy: Rain on the porch roof. Tk, tk, tk.",
    suit: "light",
    title: "What it sounds like",
  },
  {
    ask: "When did someone here help you feel safe?",
    by: "kai",
    first:
      "Kai: When my tower fell and Dad just sat down on the floor with me.",
    suit: "see",
    title: "Safe with you",
  },
  {
    ask: "Is there a feeling you usually hide? You can keep it, or give it a colour.",
    by: "ali",
    first: "Daddy: Mine is grey. It's a bit lighter when I say so.",
    suit: "deep",
    title: "A colour for it",
  },
];
