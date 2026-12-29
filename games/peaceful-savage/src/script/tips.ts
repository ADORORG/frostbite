import { type Line, line, ownedBy } from "./speech.ts";

// Help with the hands (how to walk, run, jump and look), and the things worth doing that the story does not wait for. Whoever you play says
// them, each once, when there is nothing more pressing. A draft for the owner.
const say = (mood: Line["mood"], words: string, touch?: string): Line =>
  line("lead", mood, words, touch);

export const handTips = {
  dim: say(
    "worry",
    "My spark's getting low. Press [7], then hold [E], and I'll take a slow breath.",
    "My spark's getting low. Tap [Practise], then hold, and I'll take a slow breath.",
  ),
  hug: say(
    "smile",
    "I could use a hug. Press [H] and I'll get one from whoever's with me.",
    "I could use a hug. Tap where there's nothing to touch and I'll get one.",
  ),
  jump: say(
    "smirk",
    "Press [Space] and I'll jump. No reason. It just feels good.",
    "Tap [Jump] and I'll jump. No reason. It just feels good.",
  ),
  practise: say(
    "calm",
    "Press [1] to [6] and we'll practise our hand-keys. It makes us stronger.",
    "Tap [Practise] and we'll work on our hand-keys. It makes us stronger.",
  ),
  rise: say(
    "smile",
    "I've gathered so much light! Let's take it back to the big tree.",
  ),
  run: say(
    "smile",
    "In a hurry? Hold [Shift] and I'll run.",
    "In a hurry? Drag a little further and I'll run.",
  ),
  walk: say(
    "calm",
    "I'm ready when you are. Press the [arrow keys] and I'll go that way.",
    "I'm ready when you are. Drag on the screen and I'll go that way.",
  ),
} as const;

// Something hidden is close: one for a clue, one for a sly snake.
export const visionTips = {
  clue: say(
    "calm",
    "Somebody left a scroll in this room. Press [Q] and it'll show itself.",
    "Somebody left a scroll in this room. Tap [Vision] and it'll show itself.",
  ),
  grey: say(
    "worry",
    "I feel cold. There's a snake we can't see. Press [Q] and look around.",
    "I feel cold. There's a snake we can't see. Tap [Vision] and look around.",
  ),
} as const;

// The things worth doing that the story does not wait for.
export const sideTips = {
  deck: say(
    "smile",
    "ME.SAW.ME., our family card game, is in the hall, right by the tree.",
  ),
  drawer: ownedBy(
    "ali",
    "That drawer of mine, in the office. I think I'm ready to open it.",
    say(
      "calm",
      "Daddy's drawer is still locked. We could go to his desk and knock.",
    ),
  ),
  hologram: ownedBy(
    "kai",
    "My tower's up. Now I want to make it shine. Back to my workbench!",
    say(
      "smile",
      "Kai's tower could really shine. Let's go back to his workbench.",
    ),
  ),
  masterpiece: ownedBy(
    "zora",
    "My easel's out by the swing, and I've got the best idea for it!",
    say(
      "smile",
      "Zora's easel is out by the swing, and there's not a thing on it yet.",
    ),
  ),
  mirror: say(
    "calm",
    "A look in a mirror would steady me. There's one in almost every room.",
  ),
  pancakes: say(
    "smile",
    "You know what would help? Pancakes. The bowl's still in the kitchen.",
  ),
  plant: ownedBy(
    "zora",
    "There are three bare beds out in the meadow. Let's plant them all!",
    say(
      "smile",
      "Zora's garden is still bare. We could plant it, out in the meadow.",
    ),
  ),
  release: ownedBy(
    "ali",
    "My drawer's open. There's a treasure in it I should have let go long ago.",
    say(
      "calm",
      "Daddy's drawer is open. Maybe he's ready to let that treasure go.",
    ),
  ),
  relics: say(
    "calm",
    "There's a real inventor's treasure in every room. Let's keep an eye out.",
  ),
  song: ownedBy(
    "heerah",
    "I've had a tune in my head all day. I want to sing it, by the tree.",
    say(
      "smile",
      "Mama hums the same tune by the tree. I bet there's a whole song in it.",
    ),
  ),
  tend: say(
    "open",
    "Our seeds must be up by now! Let's go and give them some water.",
  ),
  tower: ownedBy(
    "kai",
    "My tower's still in pieces, out on the porch. I could build it again.",
    say(
      "calm",
      "Kai's tower is still in pieces. We could build it again, on the porch.",
    ),
  ),
} as const satisfies Record<string, Line>;
export type SideKind = keyof typeof sideTips;
