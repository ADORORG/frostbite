// The words of the walkable hometown and the opening: the ranks, the week's beat and what to do next, the prompts at each door, what
// the neighbours say (a line for each week, and a tip when talked to again), the TV, and the opening's titles. Every sentence here is
// said nowhere else.

export const ranks = [
  "NEWBIE",
  "ROOKIE",
  "CONTENDER",
  "CHAMPION",
  "LEGEND",
] as const;

// Each week's beat, as the town's paper prints it.
export const weekBeats = [
  "Home Node: the Golden Hash invite arrives",
  "The Airdrop: corporate giants buy up the dojos",
  "The Rug: the Collapse Crew rigs the brackets",
  "Inspection: Commissioner Gavel audits the roster",
  "GENESIS MANIA",
] as const;

export const townWords = {
  welcome: "Welcome home",
  arrives: "arrives in",
  train: "Explore the high street, then walk into a gym to train.",
  inspect: "Inspection week. Commissioner Gavel is waiting at the gym doors.",
  genesis:
    "Genesis Mania is tonight. Board the shuttle at the end of the street.",
  gymOnly: "Pick a gym and walk in.",
  enter: "Enter",
  goHome: "Go home",
  theirs: "someone else's place",
  out: "Back to the street",
  counter: "Order at the counter",
  tv: "Watch TAPE-369",
  talk: "Talk to",
  trainAt: "Train at",
  shuttle: "Board the Genesis Shuttle",
  gymsShut: "Closed tonight: it is Genesis Mania",
  shuttleLater: "The shuttle only runs on Genesis Mania night",
  storesShut: "Shut until you have trained",
  done: "Done",
  meditate: "Meditate",
  spar: "Spar · a practice match, once a day",
  sparredToday: "Sparred today: sleep at home first",
  sparWon: "SPAR WON",
  sparLost: "GOOD SPAR",
  hover: "Ride the bowl",
  ride: "Ride the metro",
  down: "Down to the Underground",
  metro: "METRO",
  arrivedAt: "Off the train at",
  climb: "Climb the WAGMI mountain",
  climbedToday: "Climbed today: sleep at home first",
  summitMade: "The summit is made",
  summit: "SUMMIT",
  climbMade: "CLIMB MADE",
  climbMissed: "OUT OF TIME",
  hoverPark: "HOVER PARK",
  hoverLine: "On your board: K steps off, G rides you on",
  calmToday: "calm today",
  rested: "Three calm today: sleep at home to end the day",
  sleep: "Sleep (ends the day)",
  day: "Day",
  flowStreak: "Flow streak",
  flowReady: "FLOW STATE ready: Special when down",
  flowEarned: "FLOW STATE",
  flowLine: "Six calm days in a row. A shield of calm is yours, once a match.",
  calm: "Calm",
  restless: "Restless: not this time",
  breathe: "Press any button as each breath turns",
  inhale: "Breathe in",
  exhale: "Breathe out",
  streakKept: "days in a row",
  streakLost: "The streak starts again",
  howTo:
    "Arrows or WASD walk · J uses · K rides the hoverboard · L dances · G names the quest",
  tvLine: "TAPE-369 is on again. Nobody knows who keeps rewinding it.",
} as const;

// What the three neighbours say each week (a row a week, a line a neighbour).
export const chatter: readonly (readonly [string, string, string])[] = [
  [
    "A Golden Hash invite, for you? The whole street saw it glow.",
    "Everybody starts as a newbie here. Even the legends on that billboard.",
    "Train first. The gyms down the end will sharpen you up.",
  ],
  [
    "Big money bought half the dojos this week. Ours still smell like sweat.",
    "They airdropped hats on the whole block. I got three.",
    "The tag titles are up for grabs. Find somebody you trust.",
  ],
  [
    "The brackets look rigged to me. Watch the Collapse Crew.",
    "Somebody tried to sell me a rug today. A real one, I think.",
    "Cage or street fight, either way you leave with stories.",
  ],
  [
    "The Commissioner checks your gear, your Clout and your level.",
    "Proper ring gear from the Drip Shop helps at inspection.",
    "Pass the audit and the Gas Fee ladder is yours to climb.",
  ],
  [
    "Genesis Mania tonight! The shuttle is already humming.",
    "Pick the undercard right and the town will remember it.",
    "Whatever happens out there, this street is proud of you.",
  ],
];

// Said when a neighbour is talked to again.
export const tips: readonly [string, string, string] = [
  "Tip: a Gas Latte at the café fills your momentum for the next match.",
  "Tip: in a clinch, push the stick a new way for a new throw.",
  "Tip: three calm meditations a day in the park, six days in a row, and Flow State is yours.",
];

export const openingWords = {
  kicker: "WW3",
  title: "CRYPTO CHAMPIONSHIP WRESTLING",
  // The opening's titles: who presents it, and how each of the six is billed.
  by: "ADOR",
  presents: "presents",
  billing: [
    "starring",
    "with",
    "also",
    "featuring",
    "and",
    "and somebody",
    "introducing",
  ],
  // The last card, for the three of them at once.
  trio: ["THE HUSS TRIPLETS", "Same face. Same alarm. No snooze."],
  huss: "IT'S HUSS TIME",
  skip: "Tap or press a key to skip",
} as const;

// The stat panel's own words.
export const statWords = {
  title: "STATS",
  level: "Level",
  short: "LV",
  momentum: "Momentum",
  xp: "XP",
} as const;

// The goals listed in the quest box, besides the doors that move the week on.
export const questWords = {
  title: "QUEST",
  box: "ROAD",
  spar: "Spar at the outdoor rings",
  climb: "Climb Mt. WAGMI",
  meditate: "Meditate in Hodl Park",
  underground: "Ride the Underground",
  sleep: "Home to sleep",
  mainEvent: "Genesis Mania: take the shuttle",
} as const;

// The three WAGMI climbs, and what each asks.
export const climbWords = [
  "carry the gold block",
  "drag the three chains (K heaves)",
  "beat the six checkmarks",
] as const;

// The walkout before each match on the Road.
export const walkoutWords = {
  title: "WALKOUT",
  style: "style",
  hint: "Walk with the stick · on the beat: J flex, K point, stop and L to dance",
  goal: "500 style for CAT WALK",
  cool: "CAT WALK!",
} as const;
