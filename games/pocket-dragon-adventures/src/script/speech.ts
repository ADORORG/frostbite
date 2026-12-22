// What the dragon says out loud, in its own words: a warning as the Depths shake for each egg (each worse than the last), a word when it
// first meets something it can use or break, a mutter at each aftershock, and what it shouts in the escape. A draft for the owner.
export type Mood = "calm" | "worried" | "urgent";
export interface Line {
  readonly text: string;
  // What it says on a touch screen, where it names a button and not a key.
  readonly touch?: string;
  readonly mood: Mood;
  // Whose words they are, when they are not the dragon's.
  readonly who?: "defu";
}

const calm = (text: string): Line => ({ mood: "calm", text });
const worried = (text: string): Line => ({ mood: "worried", text });
const urgent = (text: string): Line => ({ mood: "urgent", text });

// As each of the two wandering eggs is lifted, and as the Heart Egg leaves its nest.
export const warnings: readonly Line[] = [
  worried(
    "Whoa! Did you feel that? The walls are cracking. Every egg we take shakes this place loose!",
  ),
  urgent(
    "It's getting worse! The roof is coming apart. One more egg and the whole place falls on us!",
  ),
  urgent("This is it! Everything's coming down! Follow the arrows west! RUN!"),
];

// The first time it comes near each of these.
export const hints = {
  begin: calm("Three neon eggs are hidden down here. Stay close to me."),
  brazier: calm("Cold as stone. One good breath of fire will wake it."),
  egg: calm("There it is! Easy now, lift it gently."),
  rune: calm("Old writing. Get me closer and I'll read it to you."),
  shrine: calm("The gate's waking up. Whatever's in there, I'm ready."),
  trap: worried("Laser eyes! Burn them shut, or roll through between blinks."),
  vine: calm("Dry vines. They'll go up in one breath."),
  wall: calm("See it pulsing? This wall is weak. Charge a blast and smash it!"),
} as const;
export type HintKey = keyof typeof hints;

// At each aftershock, by how many eggs it has lifted.
export const mutters: readonly (readonly Line[])[] = [
  [],
  [
    worried("There it goes again."),
    worried("Dust in my eyes. That can't be good."),
    worried("Hear that? The stones are talking."),
  ],
  [
    urgent("Big one! Watch your head!"),
    urgent("It won't hold much longer. Hurry!"),
    urgent("The cracks are spreading. Keep moving!"),
  ],
];

// In the escape, and once it is out.
export const shouts = {
  behind: urgent("It's right behind us! Faster!"),
  half: urgent("Halfway! Don't stop now!"),
  out: calm("Fresh air! We made it. Let's get these eggs home."),
} as const;

// How the Depths hold, for the corner of the screen: with no egg lifted, one, two, and all three.
export const stability: readonly string[] = [
  "Depths steady",
  "Depths cracking",
  "Depths crumbling",
  "Depths falling",
];

// How to cut a scene short, and how to say the words have been read: on a keyboard, and on a touch screen.
export const skipWords = {
  read: ["E: I've read it", "Tap when you've read it"],
  skip: ["E: skip", "Tap to skip"],
} as const;
