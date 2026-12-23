import { type Line, line } from "./speech.ts";

// What whoever you play says as they come up to something they could use: which key to press, or what to tap, and what it will do. A key is
// written in square brackets and drawn as a gold button. `first` is for the first of its kind in a run; `again`, shorter, for the next one;
// and `still` for when somebody has stood by it a good while. A draft for the owner.
export interface Prompt {
  readonly again?: Line;
  readonly first: Line;
  readonly still?: Line;
}

const say = (words: string, touch: string, mood: Line["mood"] = "calm") =>
  line("lead", mood, words, touch);

// What the story waits for: said again if you stand there and do nothing.
export const questPresses = {
  ali: {
    first: say(
      "There's Daddy, all by himself in the fog. Press [E] and I'll go to him.",
      "There's Daddy, all by himself in the fog. Tap and I'll go to him.",
      "worry",
    ),
    still: say(
      "He won't ask for help. Press [E] and I'll sit down beside him.",
      "He won't ask for help. Tap and I'll sit down beside him.",
    ),
  },
  bench: {
    first: say(
      "Here's the workbench. Press [E] and we'll build the tower again, one step at a time.",
      "Here's the workbench. Tap and we'll build the tower again, one step at a time.",
    ),
    still: say(
      "All the pieces are here. Press [E] to start building.",
      "All the pieces are here. Tap to start building.",
    ),
  },
  drawer: {
    first: say(
      "This drawer's always been locked. Press [E] and we'll knock.",
      "This drawer's always been locked. Tap and we'll knock.",
    ),
  },
  grey: {
    again: say(
      "Here's another one. Press [E] and I'll hear it out.",
      "Here's another one. Tap and I'll hear it out.",
    ),
    first: say(
      "A sly snake! It's only sad. Press [E] and I'll listen to it.",
      "A sly snake! It's only sad. Tap and I'll listen to it.",
      "worry",
    ),
    still: say(
      "It's waiting for somebody to talk to. Press [E].",
      "It's waiting for somebody to talk to. Tap it.",
    ),
  },
  heerah: {
    first: say(
      "There's Mama. She's gone so quiet. Press [E] and I'll take her hand.",
      "There's Mama. She's gone so quiet. Tap and I'll take her hand.",
      "worry",
    ),
    still: say(
      "Mama's right here. Press [E] to go to her.",
      "Mama's right here. Tap to go to her.",
    ),
  },
  kai: {
    first: say(
      "There's Kai, and his tower's all in pieces. Press [E] and I'll sit with him.",
      "There's Kai, and his tower's all in pieces. Tap and I'll sit with him.",
      "worry",
    ),
    still: say(
      "Kai won't look up on his own. Press [E] to sit with him.",
      "Kai won't look up on his own. Tap to sit with him.",
    ),
  },
  lamp: {
    first: say(
      "It's still glowing! Press [E] and I'll help it along.",
      "It's still glowing! Tap and I'll help it along.",
      "smile",
    ),
    still: say(
      "This little lamp has something to show us. Press [E].",
      "This little lamp has something to show us. Tap it.",
    ),
  },
  loom: {
    first: say(
      "Here's the loom, and we've got all six threads. Press [E] to weave!",
      "Here's the loom, and we've got all six threads. Tap to weave!",
      "smile",
    ),
    still: say(
      "The loom's ready when we are. Press [E].",
      "The loom's ready when we are. Tap it.",
    ),
  },
  rise: {
    first: say(
      "I'm full of light! Press [E] at the tree and I'll get stronger.",
      "I'm full of light! Tap the tree and I'll get stronger.",
      "smile",
    ),
    still: say(
      "The tree's got something for me. Press [E].",
      "The tree's got something for me. Tap it.",
    ),
  },
  thread: {
    again: say(
      "There's the thread. Press [E].",
      "There's the thread. Tap to pick it up.",
    ),
    first: say(
      "Look, it left a thread of light. Press [E] and I'll pick it up.",
      "Look, it left a thread of light. Tap and I'll pick it up.",
      "smile",
    ),
  },
  tree: {
    first: say(
      "This is it. Press [E] and I'll put my hand on the tree.",
      "This is it. Tap and I'll put my hand on the tree.",
    ),
    still: say(
      "Go on, press [E]. Let's see if the old tree wakes up.",
      "Go on, tap the screen. Let's see if the old tree wakes up.",
    ),
  },
  zora: {
    first: say(
      "There's Zora, in that cube of hers. Press [E] and I'll knock first.",
      "There's Zora, in that cube of hers. Tap and I'll knock first.",
      "smile",
    ),
    still: say(
      "She'll open up if we knock. Press [E].",
      "She'll open up if we knock. Tap to knock.",
    ),
  },
} as const satisfies Record<string, Prompt>;

// Everything else worth a word: each kind the first time only (and what can be gathered, shorter, after).
export const sidePresses = {
  books: {
    first: say(
      "Press [E] to take a book down, and [E] again to turn the page.",
      "Tap to take a book down, and tap again to turn the page.",
    ),
  },
  clue: {
    again: say(
      "Another scroll! Press [E] to read it.",
      "Another scroll! Tap to read it.",
    ),
    first: say(
      "There's a scroll here! Press [E] and I'll read it to us.",
      "There's a scroll here! Tap and I'll read it to us.",
      "smile",
    ),
  },
  deck: {
    first: say(
      "The family cards! Press [E] and I'll bring them along.",
      "The family cards! Tap and I'll bring them along.",
      "smile",
    ),
  },
  fire: {
    again: say(
      "And here's the other one. Press [E]!",
      "And here's the other one. Tap it!",
    ),
    first: say(
      "This fire bowl's stone cold. Press [E] and I'll light it.",
      "This fire bowl's stone cold. Tap and I'll light it.",
    ),
  },
  hologram: {
    first: say(
      "The tower's just the start. Press [E] and let's build it out of light!",
      "The tower's just the start. Tap and let's build it out of light!",
      "smile",
    ),
  },
  light: {
    first: say(
      "It's dark over here. Press [E] and I'll switch the lamp on.",
      "It's dark over here. Tap and I'll switch the lamp on.",
    ),
  },
  masterpiece: {
    first: say(
      "The canvas is all ready. Press [E] and let's mix a masterpiece!",
      "The canvas is all ready. Tap and let's mix a masterpiece!",
      "smile",
    ),
  },
  mirror: {
    first: say(
      "A mirror! Press [E], take a breath, and I'll get my spark back.",
      "A mirror! Tap it, take a breath, and I'll get my spark back.",
    ),
  },
  plant: {
    first: say(
      "Bare earth! Press [E] and we'll plant something in it.",
      "Bare earth! Tap and we'll plant something in it.",
      "smile",
    ),
  },
  release: {
    first: say(
      "What's in the drawer is ready to be let go. Press [E].",
      "What's in the drawer is ready to be let go. Tap it.",
    ),
  },
  relic: {
    again: say(
      "Another inventor's treasure! Press [E] for a closer look.",
      "Another inventor's treasure! Tap for a closer look.",
    ),
    first: say(
      "Somebody brilliant made that. Press [E] and I'll hold it up.",
      "Somebody brilliant made that. Tap and I'll hold it up.",
      "smile",
    ),
  },
  seat: {
    first: say(
      "Want to rest a minute? Press [E] and I'll sit down.",
      "Want to rest a minute? Tap and I'll sit down.",
    ),
  },
  song: {
    first: say(
      "There's a song waiting here, by the tree. Press [E] to sing it!",
      "There's a song waiting here, by the tree. Tap to sing it!",
      "smile",
    ),
  },
  stove: {
    first: say(
      "The batter's still in the bowl! Press [E] and I'll make pancakes.",
      "The batter's still in the bowl! Tap and I'll make pancakes.",
      "smile",
    ),
  },
  swing: {
    first: say(
      "The swing! Press [E] to hop on, and [E] again to go higher.",
      "The swing! Tap to hop on, and tap again to go higher.",
      "open",
    ),
  },
  tend: {
    first: say(
      "They've come up! Press [E] and give them some water.",
      "They've come up! Tap and give them some water.",
      "smile",
    ),
  },
  thing: {
    first: say(
      "Nearly everything in here does something. Press [E] and see!",
      "Nearly everything in here does something. Tap and see!",
    ),
  },
} as const satisfies Record<string, Prompt>;

export type QuestPress = keyof typeof questPresses;
export type SidePress = keyof typeof sidePresses;
export type PressKind = QuestPress | SidePress;
export const isQuest = (kind: PressKind): kind is QuestPress =>
  kind in questPresses;
export const pressOf = (kind: PressKind): Prompt =>
  isQuest(kind) ? questPresses[kind] : sidePresses[kind];
