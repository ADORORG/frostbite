// The Lair's riddles, in the game's own words: the one on the stone outside, which says what to light and in what order, and the five the
// hall may ask, each with the three answers its stones show. Which stone is right is in the rules (`rules/riddles.ts`). Drafts for the owner.
export type Sign =
  | "book"
  | "candle"
  | "cloud"
  | "egg"
  | "fish"
  | "key"
  | "mirror"
  | "moon"
  | "shadow"
  | "star"
  | "stone"
  | "sun"
  | "tree";

export const signWords: Readonly<Record<Sign, string>> = {
  book: "a book",
  candle: "a candle",
  cloud: "a cloud",
  egg: "an egg",
  fish: "a fish",
  key: "a key",
  mirror: "a mirror",
  moon: "the moon",
  shadow: "a shadow",
  star: "a star",
  stone: "a stone",
  sun: "the sun",
  tree: "a tree",
};

// The signs on the four lamps, from the west round to the east.
export const lampSigns: readonly Sign[] = ["cloud", "star", "sun", "moon"];

export const lampRiddle =
  "Light the one that wakes the day. Then the one that pulls the sea. Last, the one you wish upon.";

export const riddles: readonly {
  readonly ask: string;
  readonly signs: readonly Sign[];
}[] = [
  {
    ask: "I have a spine but no bones, and leaves but no branches. What am I?",
    signs: ["tree", "book", "fish"],
  },
  {
    ask: "Something small waits inside me. I must break before it can say hello. What am I?",
    signs: ["egg", "candle", "key"],
  },
  {
    ask: "I follow you all day, but I run away when the lamp goes out. What am I?",
    signs: ["cloud", "fish", "shadow"],
  },
  {
    ask: "One of me can light a hundred more, and still burn just as bright. What am I?",
    signs: ["candle", "mirror", "stone"],
  },
  {
    ask: "I have teeth but never bite. I open doors but never knock. What am I?",
    signs: ["fish", "key", "book"],
  },
];
// Every riddle's words, in the order of their moments: the stone's outside, then the hall's.
export const riddleWords: readonly string[] = [
  lampRiddle,
  ...riddles.map((riddle) => riddle.ask),
];
