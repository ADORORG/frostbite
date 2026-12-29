// The cards: one for each milestone, with the hero's own boast on it. Drafts for the owner.
export const boasts: Readonly<Record<string, string>> = {
  "close-shave": "It parted my hair. I don't even have hair.",
  "crate-cracker": "Five crates. Zero patience.",
  "crown-clear": "I swept the Crown so clean it squeaks.",
  "double-spark": "Two crystals in one blink. I blinked once.",
  "first-crystal": "My first crystal. It tastes like mint. Don't ask.",
  "first-egg": "I'm holding an egg. Nobody move.",
  "first-key": "I have a key. I have no idea what it opens.",
  "floe-clear": "Not one crumb of treasure left on the Floe.",
  "frost-sight": "I see ghosts now. They keep excellent keys.",
  "heads-down": "I duck so well the darts say sorry.",
  "hop-scotch": "Snowballs are just rude hopscotch.",
  "island-hopper": "Five islands, dry feet. Mostly.",
  "perfect-haul": "Fifty-one treasures. I took fifty-one treasures.",
  "snow-crusher": "Ten snowballs walked into me. I didn't walk away. They did.",
  "sound-clear": "The Sound has gone very, very quiet.",
  "swift-floe": "Half a minute. I had time for a dance.",
  "untouched-floe": "A whole round and not one snowflake on me.",
  "wall-breaker": "Walls are only a suggestion.",
  "win-as-hrimm": "Hrimm won. Hrimm is hugging a penguin.",
  "win-as-lumen": "Old lamp, old boots, brand new record.",
  "win-as-nib": "I hatched today and I already won.",
  "win-as-pip": "Small feet. Big win. Lucky scarf.",
  "win-as-volt": "High score. Obviously.",
};

export const cardWords = {
  again: "Show cards as I win them",
  ask: "Check a card",
  by: (name: string): string => `won by ${name}`,
  hint: "To keep it: press and hold the card, or right-click it.",
  keep: "Keep playing",
  finish: "See my score",
  looking: "Looking at its seal…",
  more: (left: number): string => `Next card (${String(left)})`,
  none: "No seal can be read on that. Use the whole saved picture, not a cropped one.",
  play: "Come and play!",
  save: "Save",
  saved:
    "Saving. If nothing arrives, press and hold the card, or right-click it.",
  share: "Share",
  unshared: "Sharing is shut off here, so press and hold the card to send it.",
} as const;

export const playAt = "https://signet.frostfun.app/games";
