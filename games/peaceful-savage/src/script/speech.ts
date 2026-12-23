import type { HeroId, ZoneId } from "../rules/constants.ts";

// What the family says as you play, in the box low on the screen: a word when something happens, what to do next and what to press
// (press.ts, onward.ts, steps.ts), and what is worth trying (tips.ts). Original words, a draft for the owner. `lead` is whoever you play;
// `guide` is Sparky once he is found, and until then the lead. A key is written in square brackets, and drawn as a gold button; where the
// words name one, `touch` says it for fingers.
export type Speaker = HeroId | "sparky";
export type Mood = "calm" | "open" | "smile" | "smirk" | "worry";
export interface Line {
  readonly mood: Mood;
  // What is said instead when the one who leads is the one it is about ("my drawer", not "Daddy's").
  readonly own?: { readonly who: HeroId; readonly words: string };
  readonly touch?: string;
  readonly who: Speaker | "guide" | "lead";
  readonly words: string;
}

export const line = (
  who: Line["who"],
  mood: Mood,
  words: string,
  touch?: string,
): Line => ({ mood, who, words, ...(touch === undefined ? {} : { touch }) });

export const ownedBy = (who: HeroId, words: string, said: Line): Line => ({
  ...said,
  own: { who, words },
});

// The first thing said, and what is said on sitting down.
export const firstLines = {
  seat: line(
    "lead",
    "smile",
    "Five minutes. Press [E] when you want me back on my feet.",
    "Five minutes. Tap when you want me back on my feet.",
  ),
  start: line(
    "lead",
    "worry",
    "We're home, but all the colour's gone. Press the [arrow keys] and I'll walk.",
    "We're home, but all the colour's gone. Drag on the screen and I'll walk.",
  ),
  swing: line(
    "lead",
    "open",
    "Whee! Press [E] again and again, and I'll go higher!",
    "Whee! Tap again and again, and I'll go higher!",
  ),
} as const satisfies Readonly<Record<string, Line>>;

// Coming into a room for the first time.
export const roomLines: Readonly<Record<ZoneId, Line>> = {
  hall: line(
    "lead",
    "calm",
    "The tree goes right up through the middle of the house. It always has.",
  ),
  kids: line(
    "lead",
    "smile",
    "Two beds, one rocket and a drum. This is the loud room.",
  ),
  kitchen: line(
    "lead",
    "calm",
    "Somebody left in the middle of the pancakes. That's not like us.",
  ),
  meadow: line(
    "lead",
    "calm",
    "Smell that? Even grey, the grass remembers rain.",
  ),
  office: line(
    "lead",
    "calm",
    "All these books. Take one down and read it, if you promise to put it back.",
  ),
  parents: ownedBy(
    "heerah",
    "There's my loom, all strung and nothing on it. It's waiting for its threads.",
    line(
      "lead",
      "calm",
      "Mama's loom, all strung and nothing on it. It's waiting for its threads.",
    ),
  ),
};

// Found again, each in their own words.
export const greetings: Readonly<Record<HeroId, Line>> = {
  ali: line(
    "ali",
    "smile",
    "There you are! I lost a whole day staring at that drawer. Lead on, I'm with you.",
  ),
  heerah: line(
    "heerah",
    "smile",
    "I felt you coming, all the way down in the roots. Let's walk, my love.",
  ),
  kai: line(
    "kai",
    "smirk",
    "Took you long enough. I'm kidding. I'm really glad you came.",
  ),
  zora: line(
    "zora",
    "smile",
    "You knocked! Nobody ever knocks. Okay, what are we doing first?",
  ),
};

// Something made, said by its maker.
export const madeLines: Readonly<Record<HeroId, Line>> = {
  ali: line(
    "ali",
    "smile",
    "I kept it shut away so long, I forgot that it could shine.",
  ),
  heerah: line(
    "heerah",
    "smile",
    "I've been holding that note a long, long time. It feels good to let it go.",
  ),
  kai: line(
    "kai",
    "smirk",
    "Nobody has ever built one of those before. I checked.",
  ),
  zora: line(
    "zora",
    "open",
    "It won't hold still! That's how you know when it's finished.",
  ),
};

// What is said when something happens.
export const newsLines: Readonly<Record<string, Line | undefined>> = {
  bloomed: line(
    "lead",
    "open",
    "Look, it bloomed! Love the land, and it loves you right back.",
  ),
  deck: line(
    "lead",
    "smile",
    "The family cards! There's one in here for every feeling we've got.",
  ),
  drawer: line(
    "ali",
    "calm",
    "It was never really the drawer that was locked. Thank you for knocking.",
  ),
  healed: line(
    "lead",
    "smile",
    "It only wanted somebody to listen. Look, it's gold all the way through.",
  ),
  jackets: line(
    "heerah",
    "smile",
    "Put them on, my loves. There's somebody's name in every stitch.",
  ),
  mirror: line("lead", "calm", "There I am. Hello, me. Steady now."),
  pancakes: line(
    "lead",
    "open",
    "Pancakes! I think the whole kitchen just woke up.",
  ),
  planted: line(
    "lead",
    "smile",
    "Seeds in. Now we let them be, and come back later with some love.",
  ),
  rise: line(
    "sparky",
    "worry",
    "Do you feel that, under the hill? It's time. And it's going to take all of us.",
  ),
  sensed: line(
    "heerah",
    "worry",
    "Hush, a moment. There's a sly snake close by. Press [Q] and look for it.",
    "Hush, a moment. There's a sly snake close by. Tap [Vision] and look for it.",
  ),
  sparky: line(
    "sparky",
    "open",
    "Hello! I'm Sparky! I know the way to everywhere that matters. Shall we?",
  ),
  touch: line(
    "lead",
    "open",
    "It knows my name! It gave me Savage Vision. Press [Q] to see what's hidden.",
    "It knows my name! It gave me Savage Vision. Tap [Vision] to see what's hidden.",
  ),
  tower: line(
    "kai",
    "smile",
    "It's standing! A step at a time, and a breath in the middle. That's the whole trick.",
  ),
};
export const fireLine = line(
  "lead",
  "smile",
  "Oh, that's better. Now anybody out there can see their way home.",
);
export const againLine = line("lead", "calm", "Show us the way, old one.");
export const greyLines: readonly [Line, Line] = [
  line(
    "sparky",
    "worry",
    "Careful! Some of your colour went with that one. Breathe, and answer it true.",
  ),
  line(
    "sparky",
    "worry",
    "You're going grey! A breath, a true word or a looking glass will bring you back.",
  ),
];
