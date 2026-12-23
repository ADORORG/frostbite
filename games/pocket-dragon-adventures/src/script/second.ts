import type { Line } from "./speech.ts";

// The words of the secret garden and of the second quest: the tracker's titles and steps, what the arrow is for, what the dragon says on the
// way, and what Defu says. Drafts for the owner.
const say = (
  mood: Line["mood"],
  text: string,
  touch?: string,
  who?: Line["who"],
): Line => ({
  mood,
  text,
  ...(touch === undefined ? {} : { touch }),
  ...(who === undefined ? {} : { who }),
});
const defu = (mood: Line["mood"], text: string): Line =>
  say(mood, text, undefined, "defu");
const glitchy = (mood: Line["mood"], text: string): Line =>
  say(mood, text, undefined, "glitchy");

// The two quests on the card where a dragon is chosen.
export const questCards = {
  depths: {
    about: "Find the eggs, wake the shrine, get out",
    name: "Quest 1: The Forgotten Depths",
  },
  lair: {
    about: "Three floors, one rocket, every stolen egg",
    name: "Quest 2: Defu's Lair",
  },
} as const;
// On the second quest's card until the first has been won, and once it just has.
export const lairLocked = "Win Quest 1 to unlock";
export const lairOpened = "Unlocked! " + questCards.lair.about;

// Back among the dragons after the last rocket got away.
export const lostNews = {
  best: "best",
  score: "You scored",
  told: "Defu won this time, but Glitchy saved three little ones! Both quests are open. Pick a dragon and try again.",
} as const;

export const secondTitles = {
  chase: "CATCH DEFU'S SHIP",
  garden: "THE SECRET SKY GARDEN",
  grounds: "DEFU'S LAIR: GET IN",
  loaders: "FLOOR 2: STOP THE EGG PUMPS",
  riddles: "FLOOR 1: UNDER THE ROCKET",
  secret: "SUPER SECRET",
  top: "FLOOR 3: SAVE THE EGGS",
  trail: "THE HATCHLINGS ARE OUT",
} as const;

export const secondSteps = {
  answer: "Answer the tablet's riddles",
  climb: "Climb the vines in the Crossing",
  cores: "Break the power cores",
  crack: "Crack the rocket open with fire",
  door: "Open the big door",
  down: "Climb back down when you are ready",
  drive: "Drive after her ship",
  follow: "Follow the ship's trail west",
  gifts: "Pick the garden's gifts",
  guards: "Toast the guards",
  keys: "Find the three keys",
  lamps: "Light the lamps the riddle asks for",
  lift: "Ride the lift up",
  play: "Play with the hatchlings",
  playFlute: "Play the Dragon Flute",
  pumps: "Burn out the pumps",
  rocks: "Push the rocks onto their matching shapes",
  tank: "Keep diesel in the tank",
} as const;

// What the big arrow is pointing at.
export const pointWords = {
  climb: ["E", "TAP", "TO THE VINES"],
  door: ["E", "TAP", "TO THE DOOR"],
  follow: ["SHIFT", "DRAG FAR", "FOLLOW THE SHIP"],
  lift: ["E", "TAP", "TO THE LIFT"],
  home: ["WALK", "DRAG", "PUSH IT HERE"],
  key: ["RUN", "DRAG", "GET THE KEY"],
  rock: ["RUN", "DRAG", "PUSH THIS ROCK"],
} as const;
export type PointKey = keyof typeof pointWords;

export const weatherWords = {
  clear: "Clear night",
  dry: "Dusty",
  hail: "Hail",
  rain: "Rain",
  sleet: "Sleet",
  snow: "Snow",
} as const;
export const driveWords = {
  dry: "OUT OF DIESEL: find a can",
  hail: "Watch the shadows: hailstones!",
  launch: "ROCKET LAUNCH",
  metres: "m to the Lair",
  rain: "Wet road: puddles slide",
  sleet: "Icy road: brake early",
  snow: "Deep snow: steer gently",
} as const;

// What the dragon says at a moment in each scene (seconds in), and what Defu says in hers.
export const sceneLines = {
  arrive: [
    [0.5, say("calm", "SCREECH! We made it. That place is HUGE!")],
    [3.7, say("worried", "Her guards are coming down. Get ready!")],
  ],
  babies: [
    [0.5, say("worried", "Knock, knock? Something's moving in there!")],
    [2.6, say("calm", "They're not rocks. They're EGGS!")],
    [5, say("calm", "Hello, little ones! Stay close to me.")],
    [7.4, say("calm", "Look! The lift has power now. Up we go!")],
  ],
  boss: [
    [0.4, say("calm", "Top floor! There's the nose of the rocket.")],
    [4.8, defu("calm", "Too late, little dragon. My rocket is almost full!")],
    [
      8.1,
      say(
        "urgent",
        "Break the three cores with fire! Then we crack that rocket!",
      ),
    ],
  ],
  defu: [
    [0.4, defu("calm", "Page nine. Neon eggs burn brighter than the sun.")],
    [5.1, defu("worried", "What? That dragon got away!")],
    [8, defu("urgent", "Ghosts! Acid! Bananas! Stop that dragon!")],
  ],
  door: [],
  kart: [
    [0.5, say("calm", "Ooh, a dusty old go-kart! It runs on diesel.")],
    [
      3.1,
      say(
        "urgent",
        "Cough, cough! Left and right to steer. Hold Shift to go FAST!",
        "Cough, cough! Drag to steer. Drag far to go FAST!",
      ),
    ],
  ],
  launch: [
    [0.4, defu("calm", "Bye bye, eggs! Say hello to the sun!")],
    [5.6, say("worried", "Oh no. She's rolling out another rocket!")],
  ],
  // The last rocket gets away: Glitchy comes for the little ones. (The man who holds them says nothing.)
  lost: [
    [0.4, defu("calm", "HA! That was the last one! Bye bye, little dragon!")],
    [4, say("worried", "The eggs! They're flying into the sun!")],
    [17.1, glitchy("urgent", "Hop on! Glitchy's g-g-got you!")],
    [20.4, glitchy("urgent", "Hold tight! Here comes the BIG boom!")],
    [23.4, glitchy("calm", "Shut your eyes, little ones.")],
  ],
  spill: [
    [1.1, defu("urgent", "My eggs! Get away from my rocket!")],
    [4.3, say("calm", "Look! They're hatching. All of them!")],
    [8.9, say("urgent", "WHOA! They turned into ONE ANCIENT DRAGON!")],
    [12.9, defu("worried", "It's huge! It's looking right at me!")],
    [15.1, defu("urgent", "Ghost! Acid! Bring my chariot! NOW!")],
    [22.1, defu("worried", "My bag! My codex! My TEDDY! Oh no!")],
    [26.9, say("calm", "It's bowing. To US. Whoa.")],
  ],
  stones: [
    [0.6, say("worried", "Whoa! Something's coming up!")],
    [
      3.1,
      say("calm", "Three rocks, three shapes! Push each rock to its match."),
    ],
  ],
  vault: [
    [7.4, say("worried", "Uh oh. Something's moving up there!")],
    [10.8, say("calm", "Vines! We can climb up. What's at the top?")],
  ],
} as const satisfies Record<string, readonly (readonly [number, Line])[]>;

// What is said as the last shard wakes the ceiling: that it has, and then what to do about it, by what is still wanted for it.
export const omenLines = {
  looks: say("worried", "Whoa! My shards! Where are they going?"),
  sees: say("worried", "The ceiling! It's beating. Like a heart!"),
  both: say(
    "urgent",
    "I need the whole flute, and every banana toasted. Then press Z!",
    "I need the whole flute, and every banana toasted. Then tap the flute!",
  ),
  bananas: say(
    "urgent",
    "First we toast every single banana. Then press Z to play the flute!",
    "First we toast every single banana. Then tap the flute to play it!",
  ),
  flute: say(
    "urgent",
    "It wants a song! Find the rest of the flute, then press Z!",
    "It wants a song! Find the rest of the flute, then tap it!",
  ),
} as const;

export const secondLines = {
  answered: say("calm", "Yes! That's the one."),
  born: say("calm", "Hello, little ones! Ha! They want to play."),
  boxed: say("calm", "Surprise box!"),
  chaseIce: say(
    "worried",
    "Ice! Hold F to melt it, or steer round.",
    "Ice! Hold Fire to melt it, or steer round.",
  ),
  chasePeeler: say(
    "urgent",
    "Banana creatures! Hold F to toast them!",
    "Banana creatures! Hold Fire to toast them!",
  ),
  chaseSnare: say(
    "urgent",
    "Snapping traps! Hop over them with Space!",
    "Snapping traps! Tap Hop to jump them!",
  ),
  chaseFuel: say("worried", "We're low on diesel. Grab a green can!"),
  chaseDry: say("urgent", "Out of diesel! Roll to the next can!"),
  coreOne: say("calm", "One core down! The shield's flickering."),
  coreThree: say(
    "urgent",
    "The shield's gone! Get close to the rocket and hold F!",
    "The shield's gone! Get close to the rocket and hold Fire!",
  ),
  coreTwo: say("calm", "Two! Just one more."),
  corners: say("calm", "Weather's changing. Hold on to the wheel!"),
  garden: say("calm", "A garden in the sky! Presents everywhere!"),
  gardenDone: say("calm", "That's everything! Back down the vines we go."),
  guardFirst: say("calm", "The spell broke! He's flying home. Bye bye!"),
  guardsDone: say("calm", "All the guards are free. Now, that riddle."),
  keyFirst: say("calm", "A key! Two more to go."),
  keysAll: say(
    "calm",
    "Three keys! Go up to the door and press E.",
    "Three keys! Go up to the door and tap.",
  ),
  lampWrong: say("worried", "Not that one! Listen to the riddle again."),
  laser: say(
    "urgent",
    "Her eyes! When the red line stops, roll with C!",
    "Her eyes! When the red line stops, tap Roll!",
  ),
  liftReady: say("calm", "The lift has power! Let's go up."),
  onward: say("calm", "Follow the glowing arrows! One more egg to go."),
  pumpFirst: say("calm", "One pump down! The eggs stopped rolling."),
  pumpsHint: say(
    "calm",
    "See the pumps? Hold F and burn them out!",
    "See the pumps? Hold Fire and burn them out!",
  ),
  rockFirst: say("calm", "It fits! Two more to go."),
  rockSecond: say("calm", "Another match! One more rock."),
  rocksHint: say(
    "calm",
    "Walk into a rock to push it. Match its color and shape!",
  ),
  riddleHint: say(
    "calm",
    "Read the tablet with E. Then pick the stone that answers it.",
    "Tap the tablet to read it. Then pick the stone that answers it.",
  ),
  roof: say("urgent", "The roof's opening! That rocket is about to go!"),
  secret: say(
    "urgent",
    "We did it all! Press Z: play the flute for a SUPER SECRET!",
    "We did it all! Tap the flute: play it for a SUPER SECRET!",
  ),
  secretAgain: say(
    "calm",
    "Play the flute with Z! There's a super secret waiting.",
    "Play the flute: tap it! There's a super secret waiting.",
  ),
  ship: say("worried", "Look up! That's DEFU'S SHIP! She steals eggs."),
  shipGone: say(
    "calm",
    "It went west. Follow the arrow! Come on, little ones.",
  ),
  stamp: say(
    "urgent",
    "She's stamping! Hop over the ring with Space!",
    "She's stamping! Tap Hop to jump the ring!",
  ),
  stoneHint: say(
    "calm",
    "Press E at the glowing stone. It says which lamps to light.",
    "Tap at the glowing stone. It says which lamps to light.",
  ),
  vines: say(
    "calm",
    "The vines are right here. Press E and I'll climb!",
    "The vines are right here. Tap and I'll climb!",
  ),
  woken: say("worried", "Ow, my head. Thanks for waking me, little ones."),
  wrong: say("worried", "Ouch! Not that one. Try again."),
} as const;
