import type { Relic } from "../rules/relics.ts";
import type { RoomId } from "../rules/level.ts";
import type { Line } from "./speech.ts";

// Everything the dragon says beyond its warnings (`speech.ts`), in short words a nine-year-old can read: what it makes of each thing it
// sees for the first time and each place it comes into; what it thinks of what has just happened; what the writing it has read means; and,
// when somebody has stood by something for a while, just what to press. A line with a key in it says the button instead on a touch screen
// (`touch`). A draft for the owner.
const calm = (text: string, touch?: string): Line => ({
  mood: "calm",
  text,
  ...(touch === undefined ? {} : { touch }),
});
const worried = (text: string, touch?: string): Line => ({
  mood: "worried",
  text,
  ...(touch === undefined ? {} : { touch }),
});
const urgent = (text: string, touch?: string): Line => ({
  mood: "urgent",
  text,
  ...(touch === undefined ? {} : { touch }),
});

// The first time it sees one of each.
export const sights = {
  bars: worried("Big iron bars. Three fires in this room must lift them."),
  core: worried(
    "What IS that thing on the gate? It has a heart. It's beating!",
  ),
  hoard: calm("Is that... a whole pot of gold? Dibs!"),
  incubator: calm(
    "There's the old egg warmer. It's rusty, but it still bubbles!",
  ),
  nest: calm(
    "The Heart Egg. It's so warm. I bet this place won't like us taking it.",
  ),
  potion: calm("A red potion! That will fix me up when I'm hurt."),
  puddle: calm("Splash! Ha! I love puddles."),
  relic: calm("Something old is glowing over there. Let's grab it!"),
  scroll: calm("A scroll! Somebody left us a clue."),
  shard: calm("Ooh, shiny! Crystal shards. Let's get them all."),
} as const;
export type SightKey = keyof typeof sights;

// The first time into each room.
export const rooms: Readonly<Partial<Record<RoomId, Line>>> = {
  beamNook: calm("I knew it! A secret room. What's hiding in here?"),
  crossing: calm("Four cold fires. I think they want to be lit."),
  crypt: worried("This place is all moss and shadows. I like it. I think."),
  cryptNook: calm("Another secret! My nose never lies."),
  gallery: worried("Red eyes on the wall. They blink. Watch how they blink."),
  sanctum: calm("There's the blue egg! Read the stone in here too."),
  shrine: worried("So this is the shrine. Walk softly."),
  shrineNook: calm("A hidden corner of the shrine! Good digging."),
  westChamber: calm("The purple egg! It's been waiting for us."),
};

// What it makes of what it has just read: the three stones, then the six scrolls.
export const meanings: readonly Line[] = [
  calm("So we light all four fires here, and the shrine wakes up. Easy!"),
  calm("Burn the red eyes and they sleep. Or roll when they blink."),
  worried("When we take the last egg, run left! Roll, hop, and don't stop."),
  calm(
    "Hold B to charge a blast, then let go. Glowing cracks, here I come!",
    "Hold Blast, then let go. Glowing cracks, here I come!",
  ),
  calm("Four fires, three stones, two eggs. That opens the shrine."),
  calm("If I burn a laser eye, it's gone for good. Got it."),
  calm(
    "Dragon vision slows everything down. Press V when things get scary!",
    "Dragon vision slows everything down. Tap the eye when things get scary!",
  ),
  calm("Three fires lift the bars. Or one big plasma nova!"),
  worried("The glowing arrows show the way out. Follow them and keep going."),
];

export const relics: Readonly<Record<Relic, Line>> = {
  bell: calm("A dragon's head! The last bit of a flute, I bet."),
  body: calm("A piece of old bone, with gold on it. It fits the others!"),
  chart: calm("A tiny sky! Now my map shows the walls we can break."),
  ember: calm("It's hot! This key lights all four fires at once."),
  feather: calm("I feel lighter! I can hop once more and fly for longer."),
  heart: calm("My heart feels warm. I'll heal by myself now, slowly."),
  lens: calm("It blinked at me! Now my map shows every treasure."),
  mouthpiece: calm("Part of a flute! There must be three more pieces."),
  root: calm("It's growing! This key burns every vine we meet."),
  scale: calm("Tough as an old dragon! Things hurt me half as much now."),
  shell: calm("I can hear the sea. And now my map shows potions and scrolls!"),
  stops: calm("Finger holes! Well... claw holes. This goes on the flute."),
  tide: calm("Drip, drip. This key lifts the big iron bars for us."),
};

// What has just happened.
export const fires: readonly Line[] = [
  calm("One lit! Three to go."),
  calm("Two! I'm on fire today."),
  calm("Three! Just one more."),
];
export const events = {
  bananas: calm("Sixteen toasted bananas! Who's hungry?"),
  barsUp: calm("The bars are up! The next egg is in there."),
  brokeWall: calm("SMASH! Told you there was a room back there."),
  combo: calm("Did you see that move? Did you SEE it?"),
  coreFirst: calm("Our egg turned a ring! One more egg turns the next."),
  coreWoke: urgent("Here they come! Bananas! Toast them all!"),
  drink: calm("Mmm, cherry. Much better!"),
  firesLit: calm("All four fires! The shrine gate felt that."),
  fluteWhole: calm(
    "Press Z to play it. Somebody big will come and help!",
    "Tap the flute to play it. Somebody big will come and help!",
  ),
  fellHop: worried("Whoa! Long way down. Hop right before the edge."),
  fellFly: worried(
    "Too wide to hop! Hold Space AND Shift, and I'll fly it.",
    "Too wide to hop! Hold the Hop button, and I'll fly it.",
  ),
  helper: calm("Thanks, big buddy! Come back soon."),
  hoard: calm("WE'RE RICH! It's raining gold!"),
  nova: calm("KA-BOOM! My whiskers are still shaking."),
  novaReady: calm(
    "I'm full of plasma! Press X and stand back.",
    "I'm full of plasma! Tap the blue bar and stand back.",
  ),
  potion: calm("Got a potion. We'll save it for later."),
  shardsAll: calm("Every single shard! We're the best treasure hunters ever."),
  shardsHalf: calm("Twelve shards! That's half of them."),
  smashed: calm("Take that, gate!"),
  snare: urgent("It's a trap! The gate's coming down! Hop, run, fly!"),
  snareOut: calm("Phew! Out. My heart's going boom, boom, boom."),
  shutIn: urgent(
    "Shut in! Hold B and I'll blast that gate!",
    "Shut in! Hold Blast and I'll smash that gate!",
  ),
  trapDark: calm("Ha! That eye won't blink at us again."),
  vines: calm("Whoosh! Crispy vines. The way is open."),
  vision: calm("Everything's so slow. And look, all the secrets glow!"),
} as const;
export type EventKey = keyof typeof events;

export const ouches: readonly Line[] = [
  worried("Ow! That stings!"),
  worried("Hey! Watch the tail!"),
  worried("Ouch! I felt that one."),
  worried("Yikes! Let's not do that again."),
];
export const lowLife = {
  drink: urgent(
    "I'm hurting. Press Q! I need a potion!",
    "I'm hurting. Tap the potion! I need it!",
  ),
  none: urgent("I'm hurting, and there are no potions left. Be careful!"),
  soon: worried(
    "I'm getting sore. Q gives me a potion.",
    "I'm getting sore. The red bottle gives me a potion.",
  ),
} as const;

// After a while beside something it has not used: just what to press.
export const presses = {
  brazier: calm(
    "Hold F and I'll breathe fire on it!",
    "Hold Fire and I'll light it up!",
  ),
  cracks: calm(
    "Hold B! I can blast this wall to bits.",
    "Hold Blast! I can smash this wall to bits.",
  ),
  egg: calm(
    "Press E and I'll lift the egg.",
    "Tap anywhere and I'll lift the egg.",
  ),
  incubator: calm(
    "Press E to tuck the eggs in.",
    "Tap anywhere to tuck the eggs in.",
  ),
  nest: calm(
    "Press E to take the Heart Egg. Then get ready to run!",
    "Tap anywhere to take the Heart Egg. Then get ready to run!",
  ),
  rune: calm(
    "Press E and I'll read it out loud.",
    "Tap anywhere and I'll read it out loud.",
  ),
  trap: calm(
    "When the laser blinks off, press C to roll past!",
    "When the laser blinks off, tap Roll!",
  ),
  vine: calm(
    "Hold F! These vines will burn in one breath.",
    "Hold Fire! These vines will burn in one breath.",
  ),
} as const;
export type PressKey = keyof typeof presses;

// When and where dragon vision is worth it.
export const visions = {
  lasers: calm(
    "Press V now! Dragon vision slows the lasers down.",
    "Tap the glowing eye! Dragon vision slows the lasers down.",
  ),
  ready: calm("My dragon vision is ready again. Look for the glowing eye!"),
  run: urgent(
    "Press V! Dragon vision slows the falling rocks!",
    "Tap the eye! Dragon vision slows the falling rocks!",
  ),
  secrets: calm(
    "Something's hidden near here. Press V to see it glow!",
    "Something's hidden near here. Tap the eye to see it glow!",
  ),
  snare: urgent(
    "Press V! Slow that gate down!",
    "Tap the eye! Slow that gate down!",
  ),
} as const;

// Standing about, with something still to do.
export const nudges = {
  bananas: calm("There are still bananas loose. Fire! Fire! Fire!"),
  crypt: calm("The blue egg is to the right, past the vines and the moss."),
  fires: calm("The Crossing still has cold fires. Let's go light them."),
  fluteHint: calm("My flute has had its rest. We can play it again."),
  gate: calm("Everything's ready! Let's go up to the big gate."),
  heart: calm("The gate is open. The last egg is right in there."),
  stones: calm(
    "There's old writing we haven't read. Look for the blue stones.",
  ),
  west: calm("The purple egg is to the left, past the red eyes."),
} as const;
export type NudgeKey = keyof typeof nudges;
