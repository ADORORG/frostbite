// The words of the arena's feed and the Road's new places: headlines, power-ups, the Fate Gate's symbols, the Drip Shop, homes, the
// $DUN ledger and the sixty-nine dances. Every line written once; drafts for the owners.

// By the rules' headline numbers: what breaks on the big screen, and what it drops.
export const headlines: readonly (readonly [string, string])[] = [
  ["TO THE MOON!", "Green candles just dropped in the ring."],
  ["MARKET CRASH!", "Red candles and FUD tears everywhere."],
  ["WORLD PANIC!", "A coffin hits the ring. Somebody's getting laid to rest."],
  ["WHALE ALERT!", "Diamond hands are up for grabs."],
  ["RUG PULL!", "Grab that rug and pull it out from under them."],
  ["AIRDROP INCOMING!", "Mystery crates are falling from the rafters."],
  ["THE HALVING!", "Momentum for everybody just got cut in half."],
  ["CHAIN HALTED!", "Every fence in the building just shorted out."],
];

// By the rules' power-up numbers: its name and what the special button does with it.
export const items: readonly (readonly [string, string])[] = [
  ["Green Candle", "Special: the Moon Shot, sky-high."],
  ["Red Candle", "Special: swing it, dump their momentum."],
  ["FUD Tears", "Special: they slip from three metres."],
  ["Coffin", "Special on a downed rival: lay them to rest."],
  ["Diamond Hands", "Special: take half damage for ten seconds."],
  ["Rug", "Special: pull it out from under them."],
];

export const feedWords = {
  breaking: "BREAKING",
  index: "WW3 INDEX",
  live: "LIVE FROM GENESIS MANIA",
  market: "MARKET",
  news: "THE WIRE",
  ticker: "WW3 NEWS WIRE",
  zapped: "ZAPPED!",
  shorted: "FENCE DOWN!",
} as const;

// The twenty-one glowing symbols on the Fate Gate.
export const symbols: readonly (readonly [string, string])[] = [
  ["⬢", "Genesis Block"],
  ["⛓", "Chain"],
  ["⚿", "Key"],
  ["#", "Hash"],
  ["☾", "Moon"],
  ["🚀", "Rocket"],
  ["◆", "Diamond"],
  ["🕯", "Candle"],
  ["🐋", "Whale"],
  ["🐂", "Bull"],
  ["🐻", "Bear"],
  ["⚰", "Coffin"],
  ["🐸", "Frog"],
  ["🐕", "Dog"],
  ["🦍", "Ape"],
  ["⚡", "Lightning"],
  ["◉", "Node"],
  ["🔒", "Lock"],
  ["👁", "Eye"],
  ["♛", "Crown"],
  ["🔥", "Flame"],
];

export const gateWords = {
  title: "The Fate Gate",
  line: "Each symbol calls its own kind of wrestler. Pick one, and fate picks who answers.",
  calls: "Calls to",
  then: "then",
  callsAll: "Calls to everybody",
  answer: "might answer",
  legend: "Legend",
  legends: "Legends",
  open: "Let fate choose",
  next: "Next symbol",
  last: "Last symbol",
} as const;

// The Drip Shop's five tiers of gear, and the homes from the back room to the moon.
export const gearTiers = [
  "Gold Chain",
  "Big Shades",
  "Logo Drip",
  "Iced Rings",
  "The Crown",
] as const;
export const homeTiers = [
  "Mattress in the gym's back room",
  "Studio flat",
  "Loft",
  "Penthouse",
  "Moon base",
] as const;

export const shopWords = {
  title: "The Drip Shop",
  line: "Spend $DUN on gear (more charisma, more shine) and a better home (more rest, more momentum every week).",
  gear: "Next gear",
  home: "Move up",
  leave: "Back to the Road",
  maxed: "Maxed out",
  enter: "Shop with $DUN",
  dun: "$DUN",
} as const;

// By the rules' ledger reasons: what a receipt says.
export const receipts = [
  "Signing bonus",
  "Purse",
  "Side bet",
  "Undercard picks",
  "Gear",
  "Home",
  "Liquidated",
  "Gas Latte",
  "Practice cabinet",
  "TAPE-369 rental",
  "Ticket sales",
  "Battle prize",
  "Board sponsor",
  "Street brawl",
  "Merch & tickets",
  "Rooftop purse",
] as const;

// The high street's stores, in the order their fronts stand: the name, what is on the shelves, and the weekly errand's offer (the Drip
// Shop and Block Realty sell from the gear and home tiers instead).
export const storeWords: readonly (readonly [string, string, string])[] = [
  [
    "GM Café",
    "GM Brew, Hodl Cocoa and a Rug-Pulled Pork bun. The locals argue about charts over the counter.",
    "Gas Latte: +250 momentum for your next match",
  ],
  [
    "Mempool Arcade",
    "Eight cabinets glowing with TAPE-369 and a claw machine full of plushies.",
    "Practice cabinet: +60 XP",
  ],
  [
    "Drip Shop",
    "Chains on the rail, shades on the stand, logo tees on the dummies and the crown under the light.",
    "",
  ],
  [
    "Tape Rental",
    "Walls of tapes, and TAPE-369 on the big TV, as always.",
    "Rent TAPE-369: +80 Clout when the town watches it",
  ],
  [
    "Block Realty",
    "A model of every home on its own plinth, from the mattress to the moon base.",
    "",
  ],
];

export const streetWords = {
  title: "The High Street",
  enter: "Walk the high street",
  done: "Done this week",
  world: "AROUND WW3 · LIVE",
} as const;

export const studioWords = {
  name: "The Dance Studio",
  line: "Hit each step on the beat: the button shown, with the stick held the way the arrow points. Three stars masters the dance.",
  mastered: "Mastered! A new signature dance for the showdown.",
  signature: "Signature dances",
} as const;

// The sixty-nine dances, in the rules' order: three tiers of twenty-three.
export const dances: readonly string[] = [
  "Bull Run Stomp",
  "Candle Wick Twist",
  "Hodl Shuffle",
  "Gas Fee Glide",
  "The Airdrop",
  "Pump Pump Pump",
  "Mempool Sway",
  "Block Party Bounce",
  "GM Wave",
  "The Floss",
  "The Dab",
  "Running Man",
  "The Robot",
  "Raise the Roof",
  "The Sprinkler",
  "Cabbage Patch",
  "The Wave",
  "Bunny Hop",
  "Shopping Cart",
  "Lawnmower Pull",
  "Disco Point",
  "Chicken Wing",
  "Heel-Toe Shuffle",
  "The Moonwalk",
  "Whale Wave",
  "Bear Market Crawl",
  "Diamond Hands Pose",
  "Rug Pull Shuffle",
  "Merkle Root Stomp",
  "Hash Rate Headbang",
  "Staking Step",
  "Liquidity Pool Swim",
  "Lightning Strike",
  "Side-Chain Slide",
  "Paper Hands Flap",
  "Halving Hop",
  "Testnet Twist",
  "Node Nod",
  "Cold Wallet Freeze",
  "Hot Wallet Shimmy",
  "Ledger Lean",
  "Block Reward Bow",
  "Smart Contract Snap",
  "Oracle Ooze",
  "Forked Kick",
  "Layer Two Step",
  "Genesis Spin",
  "Phantom Founder Shuffle",
  "The Flippening",
  "Moon Mission Breakdance",
  "Supernova Split",
  "Fifty-One Percent Stomp",
  "The Double Spend",
  "Proof-of-Work Pop-Lock",
  "Zero-Knowledge Wiggle",
  "Mainnet Meltdown",
  "Bull Horns Breakdown",
  "Laser Eyes Lock",
  "Ape Escape Strut",
  "Frog Leap Flow",
  "Dog Coin Zoomies",
  "Inscription Ripple",
  "The Golden Hash",
  "Liquidation Drop",
  "Whitepaper Windmill",
  "Meme Lord Moonwalk",
  "The Coffin Carry",
  "Stablecoin Stutter",
  "The Final Block",
];
