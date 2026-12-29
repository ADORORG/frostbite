// Every word the page says, kept in one place so each line is written once. Drafts for the owners.

export const words = {
  slipped: "A frame slipped, and the game carried on",
  title: "WW3",
  subtitle: "Crypto Championship Wrestling",
  tagline:
    "256 wrestlers. Three HUSSes. One Golden Hash. The Main Event at Genesis Mania.",
  road: "Road to Genesis Mania",
  roadLine:
    "Five weeks from your hometown to the Main Event: train, get booked, bet on yourself and take the belts.",
  exhibition: "Exhibition",
  exhibitionLine:
    "Any wrestler, any match: singles to six-way scrambles, ladders, cages and gwei ropes.",
  choose: "Choose",
  back: "Back",
  next: "Next",
  locked: "Locked: finish a Road to call up the Legends.",
  goOn: "Go on",
  fight: "Ring the bell",
  again: "Play again",
  home: "Main menu",
  controls:
    "Move: arrows or WASD · Strike: J · Grapple: K · Special: L · Pause: P",
  touch: "Drag the pad to move; tap the three buttons to fight.",
  noWebgl:
    "This browser cannot draw the arena in 3D, so the match is called on the card instead.",
  stats: ["Power", "Speed", "Technique", "Toughness", "Charisma"],
  weights: [
    "Cruiserweight",
    "Light heavyweight",
    "Heavyweight",
    "Super heavyweight",
  ],
  styles: {
    B: "Brawler",
    H: "High-flyer",
    P: "Powerhouse",
    S: "Showman",
    T: "Technician",
  },
  kinds: ["Singles", "Triple threat", "Tag team", "Scramble", "Handicap"],
  stips: [
    "No stipulation",
    "Iron-Node",
    "Ladder",
    "Steel cage",
    "Gwei ropes",
    "Street brawl",
  ],
  gyms: [
    [
      "Proof-of-Work Gym",
      "Hash Lift: press any button while the marker is in the gold zone. Builds power and toughness.",
    ],
    [
      "Zero-Knowledge Dojo",
      "Proof Parry: when the arrow shows, hold the stick that way and press Grapple. Builds speed and technique.",
    ],
    [
      "Smart Contract Lab",
      "Combo Compile: press the code in order. Builds charisma and starts your next match with momentum.",
    ],
    [
      "The Dance Studio",
      "Learn a dance on the beat. Builds speed, charisma and technique; master three for the showdown.",
    ],
  ],
  // By the rules' booking numbers, 0 to 9.
  bookings: [
    "No match this week",
    "Hometown showdown",
    "Tag team turmoil",
    "Six-way scramble",
    "Steel cage",
    "Street fight in the Rug Badlands",
    "The Commissioner's enforcers",
    "Ladder match for the Gas Fee title",
    "The Main Event at Genesis Mania",
    "Rest and recover",
  ],
  bets: [
    "No bet",
    "1x on yourself",
    "2x on yourself",
    "5x on yourself",
    "10x on yourself",
  ],
  props: [
    "to win",
    "to win with your finisher",
    "to win by submission",
    "to win inside a minute",
  ],
  picks: [
    "Pick the faces in both undercard matches",
    "Pick the heels in both",
    "Face then heel",
    "Heel then face",
  ],
  week: (week: number): string => `Week ${String(week)} of 5`,
  // The Genesis Manias (`manias.ts`), named in Roman numerals.
  mania: (at: number): string =>
    `Genesis Mania ${["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"][at] ?? ""}`,
  goAgain: "Go again",
  retire: "Retire with this Legacy",
  tougher: "The Road starts over at week one, against a tougher roster.",
  won: "Winner!",
  lost: "Defeated",
  legacy: "Legacy",
  dun: "$DUN",
  clout: "Clout",
  level: "Level",
  bling: [
    "Fresh from the gym",
    "Gold chain",
    "Big shades",
    "Logo drip",
    "Iced rings",
    "Crowned",
  ],
  blingNext:
    "Spend $DUN at the Drip Shop for chains, shades, logos, rings and a crown. Every belt adds shine.",
  paused: "Paused",
  // Call-outs for the arena's chaos.
  used: [
    "MOON SHOT!",
    "CANDLE CRACK!",
    "FUD SLIP!",
    "LAID TO REST!",
    "DIAMOND HANDS!",
    "RUG PULLED!",
  ],
  grabs: "grabs",
  danceOff: "DANCE-OFF!",
  holding: "In hand",
  fate: "Fate chose",
} as const;

export const methods = [
  "",
  "Pinfall",
  "Submission",
  "Ladder grab",
  "Cage escape",
  "Decision",
  "Elimination",
] as const;
