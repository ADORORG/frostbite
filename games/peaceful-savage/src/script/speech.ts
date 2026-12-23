import type { HeroId, ZoneId } from "../rules/constants.ts";

// What the family says as you play, in the box low on the screen: a word when something happens, a hand when you are stuck, and now and
// then something about nothing at all. Original words, a draft for the owner. `lead` is whoever you play. Where the words name a key,
// `touch` says it for fingers.
export type Speaker = HeroId | "sparky";
export type Mood = "calm" | "open" | "smile" | "smirk" | "worry";
export interface Line {
  readonly mood: Mood;
  readonly touch?: string;
  readonly who: Speaker | "lead";
  readonly words: string;
}

export const line = (
  who: Line["who"],
  mood: Mood,
  words: string,
  touch?: string,
): Line => ({ mood, who, words, ...(touch === undefined ? {} : { touch }) });

// The first thing said, and what is said the first time something matters.
export const firstLines = {
  act: line(
    "lead",
    "calm",
    "When something's close enough to touch, press E and I'll see to it.",
    "When something's close enough to touch, tap the screen and I'll see to it.",
  ),
  dim: line(
    "lead",
    "worry",
    "My spark's getting low. A slow breath would help, or one of those bubbles of light.",
  ),
  seat: line(
    "lead",
    "smile",
    "Five minutes. The world can hold itself up for five minutes.",
  ),
  start: line(
    "lead",
    "worry",
    "We're home, but all the colour's gone. Walk with the arrow keys, and let's find out why.",
    "We're home, but all the colour's gone. Drag anywhere to walk, and let's find out why.",
  ),
  swing: line("lead", "open", "Higher! I can nearly see over the trees!"),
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
  parents: line(
    "lead",
    "calm",
    "Mama's loom, all strung and nothing on it. It's waiting for its threads.",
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
    "Hush, a moment. There's a sly snake somewhere close by.",
  ),
  sparky: line(
    "sparky",
    "open",
    "Hello! I'm Sparky! I know the way to everywhere that matters. Shall we?",
  ),
  thread: line(
    "lead",
    "calm",
    "A thread of maridium. It's humming, as if it knows me.",
  ),
  touch: line(
    "lead",
    "open",
    "It knows my name! There's gold running through everything. Press Q to see it.",
    "It knows my name! There's gold running through everything. Tap Vision to see it.",
  ),
  tower: line(
    "kai",
    "smile",
    "It's standing! A step at a time, and a breath in the middle. That's the whole trick.",
  ),
};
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
