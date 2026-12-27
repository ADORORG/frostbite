import { kit } from "./kit.ts";

// What the players' cards say: a line for each accomplishment, in the player's own voice, for showing to a friend; and the words round it.
// Drafts for the owner.
export const cardLines = {
  "all-shards": "Every last shard in the Depths. All mine. All sparkly.",
  "blade-roll":
    "I rolled under a giant swinging blade. Twice as cool as it sounds.",
  "both-potions": "I found both hidden potions. Bottoms up!",
  "crossing-ring": "I ran the whole ring of light at the Crossing.",
  "crypt-lit": "I lit up the crypt. It is much less spooky now.",
  "cyan-egg": "I carried a rare neon egg out of the sanctum!",
  "defus-lair": "I made it through the storm to Defu's Lair.",
  "diesel-dragon": "I drive a rusty diesel kart, and I drive it FAST.",
  "double-nova": "Two plasma novas. Nobody asked for one.",
  "eggs-saved": "I stopped the rocket and saved every single egg!",
  escaped: "I outran a falling dungeon with an egg under each arm.",
  "fire-breather": "I breathe fire. A lot of fire.",
  "first-brazier": "I lit my first brazier with my own breath.",
  "first-flame": "My very first breath of fire!",
  "first-plasma": "I caught a spark of pure plasma.",
  "first-rocket": "One rocket. One dragon. The dragon won.",
  "first-roll": "I tuck. I roll. I am a very small wrecking ball.",
  "first-rune": "I can read ancient dragon runes now.",
  "first-shard": "My first crystal shard. The start of a hoard!",
  hatched: "My eggs hatched! I have three baby dragons!",
  "healthy-escape": "I ran through fire and hardly singed a whisker.",
  "heart-egg": "I hold the Heart Egg. The whole place is falling down!",
  hopper: "I hop. I flap. I cannot be stopped.",
  "laser-dodger": "Lasers? I danced right through them.",
  "light-the-way": "Four fires lit, and the way is open.",
  "no-potion": "I finished the quest without one sip of potion.",
  "nova-blast": "I let off a plasma nova. The walls remember it.",
  "outran-it": "The dungeon fell. I was faster.",
  "plasma-hoard": "I am fizzing with more plasma than I can hold.",
  "plasma-trail": "I followed the plasma all the way to the end.",
  "rune-scholar": "I read every rune stone in the Depths.",
  "runes-dark": "I put every laser rune to sleep.",
  "shard-dozen": "Twelve shards and counting.",
  "shrine-open": "I broke the seal and opened the shrine!",
  "sky-garden": "I found the SUPER SECRET garden in the sky!",
  "sure-footed": "I jumped every fiery crack and never slipped.",
  swift: "I beat the whole quest at dragon speed.",
  untouched: "Not one scratch. Not one.",
  "vine-burner": "Vines in my way? Not any more.",
  "violet-egg": "I found the first rare neon egg!",
} as const;
// The cards beyond the milestones: one for each step up of each skill, the flute, the first full bar of plasma, every secret, the kart's
// time, the three at the end of the second quest, and one for each quest finished, the grandest there are. Each has a name of its own.
export const trophies = {
  "all-secrets": {
    line: "Every wall, every scroll, every relic. No secret is safe from me.",
    title: "Secret master",
  },
  "ancient-dragon": {
    line: "All the eggs hatched into ONE giant ancient dragon. It bowed to ME.",
    title: "The Ancient Dragon",
  },
  "beat-defu": {
    line: "I beat Defu. She ran away with her teddy bear.",
    title: "I beat Defu!",
  },
  "final-score": {
    line: "This is my final score. Go on, beat it. I dare you.",
    title: "Final score",
  },
  "flute-whole": {
    line: "Four pieces, one Dragon Flute. When I play, dragons come.",
    title: "The Dragon Flute",
  },
  "kart-time": {
    line: "Storms, traps, hail and a rusty kart. Beat THIS time!",
    title: "Go-kart time",
  },
  "nova-bar": {
    line: "My plasma bar is FULL. Stand back, everybody.",
    title: "Full nova power",
  },
  "quest-one": {
    line: "I stole back the eggs, outran a falling dungeon and hatched three baby dragons.",
    title: "Keeper of the Eggs",
  },
  "quest-two": {
    line: "I stormed Defu's Lair, stopped the rocket and flew home on the Ancient Dragon.",
    title: "Legend of the Lair",
  },
  "sight-1": { line: "I can see in slow motion now.", title: "Sight: Level 1" },
  "sight-2": {
    line: "My eyes can stop time. Well, nearly.",
    title: "Sight: Level 2",
  },
  "speed-1": { line: "Zoom! I just got faster.", title: "Speed: Level 1" },
  "speed-2": {
    line: "Top speed! Three hops and three dashes in the air.",
    title: "Speed: Level 2",
  },
  "wings-1": { line: "My wings are growing!", title: "Wings: Level 1" },
  "wings-2": { line: "Look how far I can fly now!", title: "Wings: Level 2" },
  "wings-3": { line: "The floor? I hardly use it.", title: "Wings: Level 3" },
  "wings-4": { line: "I fly like a real dragon.", title: "Wings: Level 4" },
  "wings-5": {
    line: "The biggest wings in the Depths. Top level!",
    title: "Wings: Level 5",
  },
} as const;
// What some milestones' cards are called, in place of the milestone's own name.
export const cardTitles: ReadonlyMap<string, string> = new Map([
  ["eggs-saved", "I stopped the rocket!"],
]);
export type TrophyId = keyof typeof trophies;
export const isTrophy = (id: string): id is TrophyId => id in trophies;
export const trophyIds = Object.keys(trophies).filter(isTrophy);
// The two for finishing a quest.
export const isUltimate = (id: string): id is "quest-one" | "quest-two" =>
  id === "quest-one" || id === "quest-two";

export type CardId = keyof typeof cardLines | TrophyId;
export const isCard = (id: string): id is CardId =>
  id in cardLines || isTrophy(id);
// What a card says.
export const lineOf = (id: CardId): string =>
  isTrophy(id) ? trophies[id].line : cardLines[id];

export const cardWords = {
  album: "My cards",
  close: "Close",
  collected: "Cards",
  copied: "Link copied. Send it to a friend!",
  copy: "Copy the link",
  credit: `${kit.community}. ${kit.official}. Pocket Dragons artwork: pocketdragons.io/creator-kit`,
  tally: "$DUN is only for play.",
  does: "It is yours to keep, and to show off",
  final: "Final score",
  empty: "Win cards by doing great things in the quests",
  game: ["Pocket Dragon", "Adventures", "Dungeon Quest"],
  hint: "Right-click the card, or press and hold it, to save or copy the picture.",
  kind: "Dragon card",
  // Above one just won, and below it.
  fresh: "New card!",
  auto: "Show me each card as I win it",
  onward: ["Keep playing (E)", "Keep playing"],
  following: "Next card",
  back: ["Put it back (E)", "Put it back"],
  ultimate: {
    "quest-one": "Quest 1 complete",
    "quest-two": "Quest 2 complete",
  },
  look: "Turn it over: it shines.",
  play: "Come and play!",
  save: "Save the picture",
  saved:
    "If nothing was saved, right-click the card, or press and hold it, and save it there.",
  select: "Press Ctrl+C (or Cmd+C) to copy the link.",
  share: "Share",
  shareCard: "Share this card",
  shared: "Shared! Tell them which dragon is yours.",
  stats: {
    dun: "$DUN",
    eggs: "Eggs",
    honor: "Honor",
    score: "Score",
    shards: "Shards",
    time: "Time",
  },
  unshared: "Sharing is not allowed here. Save the picture and send that.",
} as const;

// Where to play it.
export const playAt = "https://signet.frostfun.app/games";
