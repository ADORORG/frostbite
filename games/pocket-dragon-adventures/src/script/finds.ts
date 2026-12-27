import { relicNames, type Relic } from "../rules/relics.ts";
import { relicWords } from "./relics.ts";

// Everything the player can hold up close: the thirteen relics and the whole Dragon Flute, the gems, the potion, the eggs, the satchel of
// $DUN, the sky garden's gifts and the three keys to Defu's Lair; and what is written beside each. Names and lines are drafts for the owner.
export type Find =
  | Relic
  | "egg0"
  | "egg1"
  | "flute"
  | "keyDrop"
  | "keyMoon"
  | "keyStar"
  | "life"
  | "potion"
  | "satchel"
  | "shard"
  | "star";

interface FindWords {
  readonly kind: string;
  readonly name: string;
  readonly does: string;
  // What a closer look shows.
  readonly look: string;
}

const looks: Readonly<Record<Relic, string>> = {
  mouthpiece: "Old bone, bound in gold, worn smooth by somebody's breath.",
  body: "A bronze dragon winds round it, tail first.",
  stops: "Three finger-stops, each set with a stone that hums.",
  bell: "The dragon's open jaws. This is where the music comes out.",
  lens: "Seas, golden shores, and an eye that looks back at you.",
  chart: "A dragon made of stars, laid over a dial of night.",
  shell: "Hold it close. It remembers every drip in the Depths.",
  feather: "Light enough to fall upwards.",
  ember: "Still warm. Something is burning in the middle of it.",
  root: "It has grown since you picked it up.",
  tide: "The water inside leans toward the moon.",
  scale: "Shed by a dragon much bigger than you.",
  heart: "A ruby caged in golden thorns, and it is beating.",
};
const relicKind = "Relic";
const giftKind = "Garden gift";
const keyKind = "Lair key";
const eggKind = "Neon egg";
const eggDoes = "Carry it to the incubator";

const others: Readonly<Record<Exclude<Find, Relic>, FindWords>> = {
  egg0: {
    does: eggDoes,
    kind: eggKind,
    look: "Pink light runs round and round the shell. Something inside is dreaming.",
    name: "Rose Egg",
  },
  egg1: {
    does: eggDoes,
    kind: eggKind,
    look: "Blue light runs round and round the shell. It just kicked.",
    name: "Sky Egg",
  },
  flute: {
    does: "Press Z or tap it: a dragon comes to help",
    kind: relicKind,
    look: "All four pieces, whole again. The writing lights when it is played.",
    name: "The Dragon Flute",
  },
  keyDrop: {
    does: "Opens one lock on the Lair's door",
    kind: keyKind,
    look: "Green glass, and the acid in it never stops turning.",
    name: "The Drop Key",
  },
  keyMoon: {
    does: "Opens one lock on the Lair's door",
    kind: keyKind,
    look: "Cold silver, bright on the side that faces the sky.",
    name: "The Moon Key",
  },
  keyStar: {
    does: "Opens one lock on the Lair's door",
    kind: keyKind,
    look: "Cut from the gold of an old star chart.",
    name: "The Star Key",
  },
  life: {
    does: "If you faint, you get up again, once",
    kind: giftKind,
    look: "It beats in time with yours.",
    name: "A Second Heart",
  },
  potion: {
    does: "Press Q or tap the flask to feel better",
    kind: "Potion",
    look: "Red as a sunset, and it smells of warm berries.",
    name: "Healing Potion",
  },
  satchel: {
    does: "It counts toward your score, and only in this game",
    kind: "Treasure",
    look: "Coins, a crown and a goblet or two. Somebody packed in a hurry.",
    name: "Satchel of $DUN",
  },
  shard: {
    does: "Find them all to open the secret garden",
    kind: "Shard",
    look: "Turn it, and every colour takes a turn.",
    name: "Crystal Shard",
  },
  star: {
    does: "Your fire burns twice as hot",
    kind: giftKind,
    look: "A flame that fell from very high up and never went out.",
    name: "Star Fire",
  },
};

const isRelic = (find: Find): find is Relic =>
  relicNames.some((name) => name === find);

export const findWords = (find: Find): FindWords =>
  isRelic(find)
    ? { ...relicWords[find], kind: relicKind, look: looks[find] }
    : others[find];

export const examineWords = {
  auto: "Show me each new find",
  hint: [
    "Drag to turn it, scroll to look closer",
    "Drag to turn it, pinch to look closer",
    "The stick turns it. Shift and X pick a button, Space presses it",
  ],
  next: "Next find",
  previous: "Last find",
  stash: ["Stash in backpack (E)", "Stash in backpack"],
} as const;
