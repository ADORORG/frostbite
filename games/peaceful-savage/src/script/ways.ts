import type { HeroId } from "../rules/constants.ts";
import { type Line, line } from "./speech.ts";

// Where to go next, when the story has stood still: said as the arrows are laid, and again another way if it still does.
export type Next =
  HeroId | "grey" | "hill" | "lamp" | "loom" | "thread" | "tree";
export const wayLines: Readonly<Record<Next, readonly [Line, Line]>> = {
  ali: [
    line(
      "sparky",
      "calm",
      "Daddy's in his office. I think he'd like somebody to come and get him.",
    ),
    line(
      "sparky",
      "smile",
      "Follow the arrows to the room with all the books!",
    ),
  ],
  grey: [
    line(
      "sparky",
      "calm",
      "There's a sly snake along here. Walk up slowly, and answer it true.",
    ),
    line(
      "lead",
      "calm",
      "Another sly snake. They're only scary until you sit down with them.",
    ),
  ],
  heerah: [
    line(
      "sparky",
      "calm",
      "Mama's by the tree in the hall. She's been listening to it all day.",
    ),
    line("sparky", "smile", "Follow the arrows! They all go to Mama."),
  ],
  hill: [
    line(
      "sparky",
      "open",
      "Jackets on, everybody here. It's time to go up the hill, all together.",
    ),
    line("lead", "calm", "The hill's this way. Nobody goes up there alone."),
  ],
  kai: [
    line(
      "sparky",
      "calm",
      "Kai's out on the porch, and his tower's in pieces. Go easy.",
    ),
    line("sparky", "smile", "Out through the front door, and there he is!"),
  ],
  lamp: [
    line(
      "lead",
      "calm",
      "One lamp in the hall never went out. Let's follow the arrows and see why.",
    ),
    line(
      "lead",
      "calm",
      "It's just past the tree. A little gold light, still on.",
    ),
  ],
  loom: [
    line(
      "sparky",
      "open",
      "That's every thread! Mama's loom is waiting in the big bedroom.",
    ),
    line("sparky", "smile", "Six threads, one loom. Follow the arrows!"),
  ],
  thread: [
    line(
      "sparky",
      "calm",
      "There's a thread of light lying on the ground. Let's go and pick it up.",
    ),
    line("sparky", "smile", "See it shine? Follow the arrows to the thread."),
  ],
  tree: [
    line(
      "lead",
      "worry",
      "The ancestor tree's gone so dim. Let's follow the arrows, and put a hand on it.",
    ),
    line(
      "lead",
      "calm",
      "The tree's in the hall, right in the middle of the house.",
    ),
  ],
  zora: [
    line(
      "sparky",
      "calm",
      "Zora's out in the meadow, by the swing. Knock on her cube first.",
    ),
    line(
      "sparky",
      "smile",
      "Out through the front door, and follow the arrows!",
    ),
  ],
};

// About nothing at all, by whoever is there to say it.
export const chatter: readonly Line[] = [
  line(
    "kai",
    "smirk",
    "If we took the roof off, the tree could see the stars. I'm just saying.",
  ),
  line(
    "zora",
    "smile",
    "I named one of the snakes Gerald. He said that's fine.",
  ),
  line("ali", "calm", "Has anybody had any water today? No? Thought not."),
  line(
    "heerah",
    "calm",
    "Walk soft for a minute. I like how the house sounds with you all in it.",
  ),
  line(
    "sparky",
    "smile",
    "I used to be a whisper, you know. Now look at me. I've got a face!",
  ),
  line("zora", "open", "Race you to the end of this sentence. I win!"),
  line(
    "kai",
    "calm",
    "I'm not cold. I'm just standing near you for no reason.",
  ),
  line(
    "ali",
    "smile",
    "I burned the toast this morning, and nobody said a word. That's love.",
  ),
  line(
    "heerah",
    "smile",
    "Zora, that is not where shoes live. You know it isn't.",
  ),
  line("sparky", "calm", "Do you ever just look at a lamp? I do. I'm related."),
];
