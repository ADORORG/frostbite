import type { Folk } from "./folk-types.ts";
import { scatter } from "./scatter.ts";

// What the townsfolk say, in a small bubble over whoever is speaking near the player: chat between friends, a few words for the player, and
// what each of the four with a place of their own always has to say. Lines are short, kind and made up here.

const chat = [
  "Did you catch the match last night?",
  "My cousin rode the bowl. Fell twice.",
  "The café's doing rings today!",
  "I walked up WAGMI. My legs are gone.",
  "He pinned him with one arm!",
  "You should see the pier at sunset.",
  "I'm learning the wave dance.",
  "Three to the left, then spin.",
  "I bought a ticket already!",
  "The tram was packed this morning.",
  "Stones on the hill hum at night.",
  "She trains harder than anyone.",
  "Meet you by the tower?",
  "I swam out to the last post.",
  "Best seats are behind the ropes.",
  "No way. Say that again?",
  "The lighthouse is lit already.",
  "I'm saving up for a board.",
] as const;
const hello = [
  "Hey! Looking strong!",
  "There you are!",
  "Morning, champ!",
  "Big match soon?",
  "Nice moves!",
  "We're rooting for you!",
] as const;
const fans = [
  "It's really you!",
  "You were amazing out there!",
  "Can you sign my ticket?",
  "Best in the whole ring!",
  "My kids do your entrance!",
] as const;
const theirs: readonly (readonly string[])[] = [
  [
    "Ringside seats! Going quick!",
    "I'm Nova. I run, I sell, I win.",
    "Your face looks good on a poster.",
  ],
  [
    "Cedric. The arcade's mine.",
    "Somebody inside wants a word.",
    "Mind the cabinets. They cost money.",
  ],
  [
    "Sit down, baby. Coffee's hot.",
    "I'm Augusta. I've seen champs come and go.",
    "Breathe first. Then swing.",
  ],
  [
    "Dex! You ride, or just look?",
    "Bowl's open. Always is.",
    "Bend your knees. That's all it is.",
  ],
];

const of = (list: readonly string[], n: number): string =>
  list[n % list.length] ?? "";

// What somebody is saying now, or nothing if they are not speaking.
export function lineOf(one: Folk, now: number, fame: number): string | null {
  const beat = Math.floor(now / 3.7) + one.id * 5;
  const own = theirs[one.id];
  if (one.eyes === -2 && one.errand.kind !== "talk")
    return own !== undefined
      ? of(own, beat)
      : of(fame > 0.5 ? fans : hello, Math.floor(one.greeted) + one.id);
  if (!one.speaking) return null;
  return of(chat, Math.floor(scatter(beat, 97) * chat.length));
}
