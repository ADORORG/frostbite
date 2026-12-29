import { questPractice } from "./practice-words.ts";
import { questWords } from "./town-words.ts";

// What the player's wrestler says to themselves about the quest showing now, when they have stood about for a while: what they feel like
// doing, then what to press. (The arrows point the way as they say it.)

const byQuest: Readonly<Record<string, string>> = {
  [questPractice.runway]:
    "My walk needs work. The Dance Studio has a runway: press [J] at its door!",
  [questPractice.danceClass]:
    "My feet are itching. There's a dance class on, so press [J] at the studio!",
  [questPractice.battle]:
    "Somebody at the Dance Studio thinks they can out-dance me. We'll see about that!",
  [questPractice.game]:
    "I hear wheels! The Hover Park is that way. Hop on the board with [K].",
  [questWords.spar]:
    "I should spar before anybody hits me for real. The outdoor rings are out there.",
  [questWords.climb]:
    "That mountain keeps looking at me. Let's climb it! Press [J] at the trailhead.",
  [questWords.meditate]:
    "Deep breath. Hodl Park is the place to sit down: press [J] by the stones.",
  [questWords.underground]:
    "I've never ridden the metro here. The stairs down are that way!",
  [questWords.sleep]: "I'm beat. Home, and bed, and [J] to sleep.",
  [questWords.mainEvent]:
    "This is it. Genesis Mania! The shuttle's humming, so get on with [J].",
};

export const hintFor = (quest: string): string =>
  byQuest[quest] ?? `Next stop: ${quest}! Follow the arrows, then press [J].`;

// How a week opens, from the HUSS triplets, who turn up whether they were asked or not.
export const hussWeeks: readonly string[] = [
  "New face on the island! Set your alarm, rookie. It's HUSS time!",
  "Week two! Who's bigger than yesterday? You are! What time is it?",
  "Week three, and the brackets smell funny. Good thing we can't read!",
  "Inspection week! Stand up straight. No, straighter. Now yell HUSS!",
  "GENESIS MANIA! Everybody up! Everybody loud! It's HUSS time!",
];
