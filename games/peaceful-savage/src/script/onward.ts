import type { HeroId } from "../rules/constants.ts";
import { type Line, line } from "./speech.ts";

// What to do next, in the words of whoever you play: said once, as soon as the last thing is done ("Maybe I should go check on Daddy").
// A draft for the owner.
export type Next =
  HeroId | "grey" | "hill" | "lamp" | "loom" | "thread" | "tree";

const mine = (mood: Line["mood"], words: string): Line =>
  line("lead", mood, words);

export const nextLines: Readonly<
  Record<HeroId, Readonly<Partial<Record<Next, Line>>>>
> = {
  ali: {
    grey: mine(
      "calm",
      "There's a sly snake about. I'd better go and hear what it has to say.",
    ),
    heerah: mine(
      "worry",
      "I should go check on Mama. She's been standing by that tree all day.",
    ),
    hill: mine(
      "calm",
      "Everybody got their jacket? Good. We're going up that hill together.",
    ),
    kai: mine(
      "worry",
      "I should go check on Kai. He was building something out on the porch.",
    ),
    lamp: mine(
      "calm",
      "There's one lamp still burning, just past the tree. I should take a look.",
    ),
    loom: mine(
      "smile",
      "Six threads, all accounted for. Now let's get them to Mama's loom.",
    ),
    thread: mine(
      "calm",
      "That snake let something fall. Let me go and pick it up.",
    ),
    tree: mine(
      "worry",
      "The family tree's almost gone dark. I should go and put my hand on it.",
    ),
    zora: mine(
      "worry",
      "I should go check on Zora. She's out in the meadow, over by the swing.",
    ),
  },
  heerah: {
    ali: mine(
      "worry",
      "Maybe I should go check on Daddy. He's been in that office all day long.",
    ),
    grey: mine(
      "calm",
      "I can feel a sly snake close by. Let me go and sit with it a while.",
    ),
    hill: mine(
      "smile",
      "Jackets on, my loves. It's time we all went up the hill together.",
    ),
    kai: mine(
      "worry",
      "Maybe I should go check on Kai. He's out on the porch with that tower of his.",
    ),
    lamp: mine(
      "calm",
      "One lamp never went out. It's just past the tree. Let me go and see to it.",
    ),
    loom: mine(
      "smile",
      "That's all six threads. My loom is waiting for me in the bedroom.",
    ),
    thread: mine(
      "smile",
      "That sly snake left me a thread. Let me go and pick it up.",
    ),
    tree: mine(
      "worry",
      "The ancestor tree's gone so dim. Maybe I should go and lay my hand on it.",
    ),
    zora: mine(
      "worry",
      "Maybe I should go check on Zora. She went out to the meadow, by the swing.",
    ),
  },
  kai: {
    ali: mine(
      "worry",
      "Maybe I should go check on Dad. He's been shut in his office all day.",
    ),
    grey: mine(
      "calm",
      "There's a sly snake around here. I should go and hear it out.",
    ),
    heerah: mine(
      "worry",
      "I should go find Mama. She'll be by the big tree in the hall.",
    ),
    hill: mine("smirk", "Jackets on. Okay. Let's all go up the hill."),
    lamp: mine(
      "calm",
      "One little lamp's still on, past the tree. Let's see what's keeping it going.",
    ),
    loom: mine(
      "smirk",
      "Six threads. That's all of them. Let's take them to Mama's loom.",
    ),
    thread: mine(
      "calm",
      "That snake dropped something shiny. I should go pick it up.",
    ),
    tree: mine(
      "worry",
      "The big tree's nearly out. Maybe I should go put a hand on it.",
    ),
    zora: mine(
      "worry",
      "Where's Zora? I should go check on her. She'll be out by the swing.",
    ),
  },
  zora: {
    ali: mine(
      "worry",
      "Daddy's been in his office forever. Let's go and get him!",
    ),
    grey: mine(
      "calm",
      "There's a snake who needs a friend. Let's go and find it!",
    ),
    heerah: mine(
      "worry",
      "I want Mama. She's by the big tree in the hall. Come on!",
    ),
    hill: mine("open", "Everybody's got a jacket! Up the hill we go!"),
    kai: mine(
      "smile",
      "I bet Kai's on the porch with his tower. Let's go check on him!",
    ),
    lamp: mine(
      "open",
      "There's one teeny lamp still on, past the tree! Let's go and see!",
    ),
    loom: mine("open", "We got all six threads! Let's run to Mama's loom!"),
    thread: mine(
      "open",
      "The snake left a sparkly thread! Let's go and get it!",
    ),
    tree: mine(
      "worry",
      "Ooh, the tree looks so sad. I'm going to go and give it a pat!",
    ),
  },
};

// Still on the way, or lost: said as the arrows are laid, by Sparky once he is found, and until then by whoever you play.
export const arrowLines: Readonly<Record<Next, Line>> = {
  ali: line(
    "guide",
    "calm",
    "Follow the gold arrows to the office. It's the room with all the books.",
  ),
  grey: line(
    "guide",
    "calm",
    "Follow the gold arrows. Can't see the snake? Press [Q] and look again.",
    "Follow the gold arrows. Can't see the snake? Tap [Vision] and look again.",
  ),
  heerah: line(
    "guide",
    "calm",
    "Follow the gold arrows down the hall. Mama's right beside the tree.",
  ),
  hill: line(
    "guide",
    "calm",
    "Follow the gold arrows over the meadow and up the hill.",
  ),
  kai: line(
    "guide",
    "calm",
    "Follow the gold arrows to the porch. It's just outside the front door.",
  ),
  lamp: line(
    "guide",
    "calm",
    "Follow the gold arrows past the tree, to the little light that's still on.",
  ),
  loom: line(
    "guide",
    "calm",
    "Follow the gold arrows to the big bedroom. That's where the loom is.",
  ),
  thread: line(
    "guide",
    "calm",
    "Follow the gold arrows to the thread. It's the thing that's glowing.",
  ),
  tree: line(
    "guide",
    "calm",
    "See the gold arrows? Use the [arrow keys] and follow them to the tree.",
    "See the gold arrows? Drag to walk, and follow them to the tree.",
  ),
  zora: line(
    "guide",
    "calm",
    "Follow the gold arrows out to the meadow. Zora's by the swing.",
  ),
};

// Each thread picked up, by how many there are now: what it is for, and how many more.
export const threadLines: readonly Line[] = [
  mine("smile", "One thread! We need six of them to weave the jackets."),
  mine("smile", "Two threads! Four more, and the weaving can start."),
  mine("open", "Halfway! Three threads down, and three to go."),
  mine("smile", "That's four threads. Only two more snakes to hear out."),
  mine("open", "Five! One more thread, and we've got them all."),
  mine("open", "Six threads! That's every one of them. We did it!"),
];
// Each sly snake healed after the first.
export const healedLines: readonly Line[] = [
  mine("smile", "There. It just needed somebody to hear it."),
  mine("smile", "Gold again! That's another one feeling better."),
];
