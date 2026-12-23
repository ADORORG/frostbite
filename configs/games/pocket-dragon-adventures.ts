import { defineGame } from "@frostbite/shared/games";

import { targetChains } from "../chains.ts";

const [betaTarget] = targetChains;
if (betaTarget === undefined) throw new Error("No target chain is configured.");

// POCKET DRAGON ADVENTURES: DUNGEON QUEST: two story-led quests in a real-time 3D world, starring the Pocket Dragons from their official
// models (under their Creator Kit's noncommercial licence; credited in the game and its README). The player chooses a dragon and an outfit (only its look), explores
// the Forgotten Depths for three rare neon eggs, escapes as they collapse and hatches the eggs; then (or straight away) chases Defu's ship
// in a diesel go-kart, climbs her Lair to stop her rocket, and may stay with the ancient dragon the eggs become while the credits roll. A
// secret garden waits above the Depths. The first of a series: its moves, camera and page carry over to sixteen species locations
// (QUESTS.md). Every milestone is decided by the rules alone (`src/rules/milestones.ts`) and replay-checked; the digest pins the built
// verifier, so a change to the rules is a change here. Each milestone's drawing is in milestone-arts/, named for its id. The title,
// summary, words, milestone list and drawings are a draft for the owner.
const once = (
  id: string,
  title: string,
  criteria: string,
  description: string,
) =>
  ({
    claimPolicy: "once",
    criteria,
    description,
    id,
    title,
    verification: "replay-verified",
  }) as const;

export const pocketDragonAdventuresGame = defineGame({
  capabilities: ["milestone:claim", "run:submit"],
  cover: {
    alt: "A little orange tiger dragon in a peach headband and white shirt, wide-eyed beside a clawed stone altar in a torchlit dungeon of mossy split rock, a neon egg floating over it in a rainbow bubble.",
    image: "cover.jpg",
    video: null,
  },
  description:
    "The Pocket Dragons wake in a burning forest and race for a portal of light. Choose your dragon and outfit, leap through, and beam into the Forgotten Depths: torchlit stone, cracked vaults, creeping vines and three rare neon eggs. Breathe fire to light braziers, burn vines and put laser runes to sleep. Read the glyph statues; each egg you lift turns a ring of the shrine's seal, until it burns open and banana creatures pour out. Take the Heart Egg and the Depths fall: run the Fire Run under blades, through jets of fire and over molten cracks, then hatch the eggs under the evening sky. Find thirteen relics, among them a Dragon Flute that calls another dragon down, and hold every find up close. Gather every shard, every banana and the whole flute, and there is a super secret above the ceiling. Then the second quest: follow Defu's ship. Chase her in a dusty diesel go-kart through rain, sleet, snow and hail, past her banana creatures, traps and surprise boxes. Free her spellbound guards, answer riddles, push the coloured stones home to hatch three more babies, and climb three floors of her Lair round a rocket packed with stolen eggs, before it flies into the sun. Win cards, a final score and a rank to show your friends. Charge blasts, slow time with dragon vision, unleash plasma novas, and fly, dash and burn in combos. Arrows walk or steer, Shift runs or floors it, F breathes fire, Space hops (hold to fly), C rolls, B charges a blast, V is dragon vision, X the nova, E reaches, Q drinks, I opens the backpack and Z plays the flute; on a phone, drag for the thumb pad, tap to reach, and use the buttons and bars. Pocket Dragons community project. Not an official Pocket Dragons product. Pocket Dragons artwork, used under the Pocket Dragons Community Noncommercial Asset Licence: pocketdragons.io/creator-kit. Blinky and Pinky are by Godwin (@plooshGWIN). Forty milestones, each checked by replaying your run.",
  id: "pocket-dragon-adventures",
  launch: { mode: "embedded" },
  milestones: [
    once(
      "first-flame",
      "First flame",
      "Breathe fire.",
      "The first breath of fire lit up the dark.",
    ),
    once(
      "first-shard",
      "First shard",
      "Pick up a crystal shard.",
      "A crystal shard, glowing in your claws.",
    ),
    once(
      "first-plasma",
      "First plasma",
      "Gather a mote of plasma.",
      "A spark of plasma, fizzing in your fur.",
    ),
    once(
      "first-rune",
      "First rune",
      "Read a rune stone.",
      "The old stone spoke its clue.",
    ),
    once(
      "first-brazier",
      "First brazier",
      "Light a brazier.",
      "The first brazier roars back to life.",
    ),
    once(
      "light-the-way",
      "Light the way",
      "Light all four braziers of the Crossing.",
      "The Crossing blazed, and the way to the shrine woke.",
    ),
    once(
      "crossing-ring",
      "Ring of light",
      "Gather all eight motes of plasma round the Crossing.",
      "You walked the Crossing's whole ring of light.",
    ),
    once(
      "first-roll",
      "Tuck and roll",
      "Roll.",
      "Curled up tight and tumbling.",
    ),
    once(
      "laser-dodger",
      "Laser dodger",
      "Roll through a firing laser beam unhurt.",
      "Right through the red beam, untouched.",
    ),
    once(
      "runes-dark",
      "Runes gone dark",
      "Put out all six laser runes of the gallery with fire.",
      "Every red eye in the gallery went to sleep.",
    ),
    once(
      "violet-egg",
      "The violet egg",
      "Lift the violet egg in the west chamber.",
      "The first rare neon egg was yours.",
    ),
    once(
      "vine-burner",
      "Vine burner",
      "Burn away all three curtains of vines.",
      "Every doorway clear of vines.",
    ),
    once(
      "crypt-lit",
      "Crypt lit",
      "Light the three braziers of the crypt.",
      "Three flames in the crypt, and the portcullis rose.",
    ),
    once(
      "cyan-egg",
      "The cyan egg",
      "Lift the cyan egg in the sanctum.",
      "The second rare neon egg was yours.",
    ),
    once(
      "rune-scholar",
      "Rune scholar",
      "Read all three rune stones.",
      "Every clue of the Depths, read.",
    ),
    once(
      "shard-dozen",
      "A dozen shards",
      "Gather twelve crystal shards.",
      "Twelve shards, half the Depths' glitter.",
    ),
    once(
      "both-potions",
      "Well stocked",
      "Pick up both healing potions.",
      "Both potions found, nothing left to chance.",
    ),
    once(
      "plasma-trail",
      "Plasma trail",
      "Gather forty motes of plasma.",
      "Forty motes of plasma, crackling in your claws.",
    ),
    once(
      "nova-blast",
      "Nova blast",
      "Catch three things alight with one plasma nova.",
      "One nova, and the whole room lit at once.",
    ),
    once(
      "double-nova",
      "Double nova",
      "Unleash two plasma novas in one run.",
      "Twice the plasma, twice the bang.",
    ),
    once(
      "fire-breather",
      "Fire breather",
      "Breathe fire for ten seconds in all.",
      "Ten whole seconds of fire, and still warm.",
    ),
    once(
      "shrine-open",
      "The shrine opens",
      "Meet the shrine's conditions so its gate sinks away.",
      "The shrine gate sank into the floor.",
    ),
    once(
      "heart-egg",
      "The Heart Egg",
      "Take the Heart Egg from the shrine's nest.",
      "The Heart Egg was lifted, and the Depths began to fall.",
    ),
    once(
      "all-shards",
      "Every shard",
      "Gather all twenty-four crystal shards.",
      "Not one shard left behind.",
    ),
    once(
      "hopper",
      "Hopper",
      "Hop over a molten crack in the Fire Run.",
      "Over the molten floor on your wings.",
    ),
    once(
      "blade-roll",
      "Blade roll",
      "Roll under a swinging blade unhurt.",
      "Under the blade, clean through.",
    ),
    once(
      "plasma-hoard",
      "Plasma hoard",
      "Gather seventy-five motes of plasma.",
      "Seventy-five motes: you are glowing.",
    ),
    once(
      "escaped",
      "Escaped",
      "Get out of the Depths with the eggs.",
      "Out under the evening sky with all three eggs.",
    ),
    once(
      "outran-it",
      "Outran it",
      "Get out without the collapse catching you.",
      "The Depths came down, never on you.",
    ),
    once(
      "sure-footed",
      "Sure-footed",
      "Get out without touching the molten floor.",
      "Not one step on the molten floor.",
    ),
    once(
      "untouched",
      "Untouched",
      "Get out without being hurt once in the escape.",
      "Out of the falling Depths without a scratch.",
    ),
    once(
      "healthy-escape",
      "Hale and hearty",
      "Get out of the Depths with most of your health.",
      "Out under the sky, barely a scratch on you.",
    ),
    once(
      "hatched",
      "Hatched!",
      "Hatch the three eggs in the incubator.",
      "Three hatchlings broke out of their shells.",
    ),
    once(
      "no-potion",
      "Tough little dragon",
      "Hatch the eggs without drinking a potion.",
      "Not one potion, all the way through.",
    ),
    once(
      "swift",
      "Swift",
      "Hatch the eggs within eight minutes of arriving.",
      "In and out of the Depths in under eight minutes.",
    ),
    once(
      "sky-garden",
      "The sky garden",
      "Climb the vines the flute brings down, up to the garden above the Depths.",
      "Above the dark, a garden under a giant moon.",
    ),
    once(
      "defus-lair",
      "Into the second quest",
      "Follow Defu's ship, or start at her Lair.",
      "The trail of her ship led somewhere glittering.",
    ),
    once(
      "diesel-dragon",
      "Diesel dragon",
      "Drive the dusty kart all the way to Defu's Lair.",
      "Rain, sleet, snow and hail, and you never let off the diesel.",
    ),
    once(
      "eggs-saved",
      "Every egg saved",
      "Crack Defu's rocket open and spill the stolen eggs.",
      "The rocket cracked, and every stolen egg came tumbling out.",
    ),
    once(
      "first-rocket",
      "Not one rocket",
      "Crack the first rocket before it can fly.",
      "Her very first rocket never left the floor.",
    ),
  ],
  network: betaTarget.chainId,
  rewards: { templateId: "game-rewards", templateVersion: "1.0.0" },
  schemaVersion: 1,
  summary:
    "Find three neon eggs in the Forgotten Depths, escape the collapse, then race a diesel kart to Defu's Lair and stop her rocket.",
  tags: ["action", "puzzle"],
  title: "Pocket Dragon Adventures: Dungeon Quest",
  verification: {
    replay: {
      id: "pocket-dragon-adventures",
      sha256:
        "d424f2529139f1d898cacb14be0e01dd749fb93690dee2d49e563eca3db40215",
      version: 1,
    },
  },
  version: "0.1.0",
});
