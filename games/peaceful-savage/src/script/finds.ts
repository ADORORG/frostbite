import { heroIds } from "../rules/constants.ts";
import { relicFacts } from "./relics.ts";
import { clueLines } from "./lines.ts";
import { creationWords } from "./creations.ts";
import { photoWords } from "./photos.ts";
import { deckWords, promptCards } from "./deck.ts";

// Everything that can be held up close and turned: what the lead gathers (and keeps in the backpack), the family's photographs on the wall
// of the hall, and the cards drawn from the family's deck. A draft for the owner.
export const relicFinds = [
  "banneker",
  "mccoy",
  "jones",
  "woods",
  "walker",
  "morgan",
] as const;
export type RelicFind = (typeof relicFinds)[number];
export const clueFinds = [
  "clue0",
  "clue1",
  "clue2",
  "clue3",
  "clue4",
  "clue5",
] as const;
export type ClueFind = (typeof clueFinds)[number];
export const madeFinds = [
  "hologram",
  "masterpiece",
  "song",
  "release",
] as const;
export type MadeFind = (typeof madeFinds)[number];
export const photoFinds = [
  "photo0",
  "photo1",
  "photo2",
  "photo3",
  "photo4",
] as const;
export type PhotoFind = (typeof photoFinds)[number];
export type PromptFind = `prompt${number}`;

export type Find =
  | "deck"
  | "jacket"
  | "thread"
  | ClueFind
  | MadeFind
  | PhotoFind
  | PromptFind
  | RelicFind;

export const isRelic = (find: Find): find is RelicFind =>
  relicFinds.some((relic) => relic === find);
export const isClue = (find: Find): find is ClueFind =>
  clueFinds.some((clue) => clue === find);
export const isMade = (find: Find): find is MadeFind =>
  madeFinds.some((made) => made === find);
export const isPhoto = (find: Find): find is PhotoFind =>
  photoFinds.some((photo) => photo === find);
export const promptOf = (find: Find): number | null =>
  find.startsWith("prompt") ? Number(find.slice("prompt".length)) : null;

// What is written beside it: what kind of thing it is, its name, what it is, and what to look for on it.
export interface FindWords {
  readonly does: string;
  readonly kind: string;
  readonly look: string;
  readonly name: string;
}

const made: Readonly<Record<MadeFind, FindWords>> = {
  hologram: {
    does: "A city of light, built a level at a time. Set down on open ground, it grows as tall as the trees.",
    kind: "Kai made this",
    look: "Every line of it is one of his own. Look for the small moon on top.",
    name: creationWords.hologram.title,
  },
  masterpiece: {
    does: "Every colour Zora has, split and swirled and let go.",
    kind: "Zora made this",
    look: "Turn it to the light: the paint is thick enough to throw a shadow.",
    name: creationWords.masterpiece.title,
  },
  release: {
    does: "What the drawer kept for so long. It was heavy, and now it floats.",
    kind: "Daddy let this go",
    look: "The oldest signs run round its waist.",
    name: creationWords.release.title,
  },
  song: {
    does: "Her song, still going round. Hold it near and the notes light up one after another.",
    kind: "Mama sang this",
    look: "Each ribbon is one long breath out.",
    name: creationWords.song.title,
  },
};

const kept: Readonly<Record<"deck" | "jacket" | "thread", FindWords>> = {
  deck: {
    does: deckWords.does,
    kind: "The family's game",
    look: deckWords.look,
    name: deckWords.name,
  },
  jacket: {
    does: "Woven of maridium by Mama's own hands. It is an instrument: it answers a breath.",
    kind: "The ancestors' weave",
    look: "Each sign in the weave is somebody who came before.",
    name: "Your jacket",
  },
  thread: {
    does: "Maridium: a thread of light, as long as a family and stronger than wire.",
    kind: "For Mama's loom",
    look: "Watch the light run along it. It is never quite still.",
    name: "Maridium thread",
  },
};

export function findWords(find: Find): FindWords {
  if (isRelic(find)) return relicFacts[find];
  if (isMade(find)) return made[find];
  if (isPhoto(find)) return photoWords[find];
  if (isClue(find))
    return {
      does: clueLines[clueFinds.indexOf(find)] ?? "",
      kind: "The ancestors left this",
      look: "Old ink, in a careful hand.",
      name: "A clue",
    };
  const prompt = promptOf(find);
  const card = prompt === null ? undefined : promptCards[prompt];
  if (card !== undefined)
    return {
      does: card.ask,
      kind: deckWords.suits[card.suit],
      look: card.first,
      name: card.title,
    };
  return kept[
    find === "deck" || find === "jacket" ? find : ("thread" as const)
  ];
}

// Who made which, for the order they lie in the backpack.
export const madeBy: Readonly<Record<MadeFind, (typeof heroIds)[number]>> = {
  hologram: "kai",
  masterpiece: "zora",
  release: "ali",
  song: "heerah",
};

export const examineWords = {
  auto: "Hold up what I pick up",
  back: "Put it back",
  hint: [
    "Drag or use the arrows to turn it. Scroll to look closer.",
    "Drag to turn it. Pinch to look closer.",
  ],
  next: "The next one",
  previous: "The one before",
  stash: ["[E] Put it in the backpack", "Put it in the backpack"],
  watch: "See what it does",
} as const;
