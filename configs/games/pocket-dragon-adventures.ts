import { defineGame } from "@frostbite/shared/games";

import { targetChains } from "../chains.ts";

const [betaTarget] = targetChains;
if (betaTarget === undefined) throw new Error("No target chain is configured.");

// POCKET DRAGON ADVENTURES: DUNGEON QUEST: a story-led dungeon escape in a real-time 3D world, starring Pocket Dragons' tiger dragon
// (used with Pocket Dragons' permission; credited in the game's README). The dragon explores the Forgotten Depths for three rare neon
// eggs: it lights braziers with its fire, burns away vines, reads rune stones for clues, rolls through laser runes, takes the Heart Egg
// from the shrine's nest, then escapes the collapsing Depths through the Fire Run and hatches the eggs in an incubator outside. It is the
// first quest of a series: the dragon, its moves, the camera and the page carry over, and each later quest (the jungle, the tundra, the
// volcano and the rest of sixteen species locations) swaps the level, its puzzles and clues, its hazards and its look (QUESTS.md). Every
// milestone is decided by the rules alone (`src/rules/milestones.ts`) and replay-checked by the verifier; the digest pins the built
// file, so a change to the rules is a change here. Each milestone's drawing is in the game's milestone-arts/ folder, named for its id.
// The title, summary, words, milestone list and drawings are a draft for the owner.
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
    alt: "A little orange tiger dragon in a sand-coloured bandana, cream shirt and gold chain, standing in a torchlit stone dungeon between blazing braziers, a glowing rune ring behind it.",
    image: "cover.jpg",
    video: null,
  },
  description:
    "Pocket Dragons' tiger dragon arrives in a beam of light in the Forgotten Depths, a dungeon of torchlit stone, cracked vaults and creeping vines, hunting three rare neon eggs. Breathe fire to light the Crossing's braziers and the crypt's, burn the vines from the doorways and put the Rune Gallery's laser runes to sleep (or roll through between their blinks). Read the three rune stones for their clues, lift the violet egg from the west chamber and the cyan egg from the sanctum behind the portcullis, and the shrine gate sinks away. Take the Heart Egg from the shrine's nest and the Depths start to fall: run west down the Fire Run ahead of the collapse, rolling under swinging blades and through jets of fire, hopping the molten cracks and dodging falling rocks by their shadows. Out under the evening sky, set the eggs in the old incubator and watch three hatchlings break out of their shells. Gather crystal shards and healing potions on the way. Arrows walk, Shift runs, F breathes fire, Space hops, C rolls, X unleashes a plasma nova, E reaches and Q drinks; on a phone, drag to walk, tap to reach, and use the buttons. Gather the motes of plasma laid along the way and spend them on a plasma nova (X): the dragon rears up and slams down, lighting every brazier, burning every vine and putting out every laser rune around it at once. The first quest of Pocket Dragon Adventures. Forty milestones, each checked by replaying your run.",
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
      "first-trap",
      "First rune asleep",
      "Put out a laser rune with fire.",
      "One laser rune, glowing no more.",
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
      "potion-found",
      "Potion finder",
      "Pick up a healing potion.",
      "A healing potion, safe in your pack.",
    ),
    once(
      "first-vine",
      "First vine",
      "Burn a curtain of vines.",
      "The first vines curl away in the fire.",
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
      "supercharged",
      "Supercharged",
      "Unleash a plasma nova.",
      "You reared up and let the plasma go.",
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
    once("first-hop", "Hop to it", "Hop.", "Up and over, light on your paws."),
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
  ],
  network: betaTarget.chainId,
  rewards: { templateId: "game-rewards", templateVersion: "1.0.0" },
  schemaVersion: 1,
  summary:
    "Explore the Forgotten Depths as Pocket Dragons' tiger dragon, find three rare neon eggs, and escape the collapse to hatch them.",
  tags: ["action", "puzzle"],
  title: "Pocket Dragon Adventures: Dungeon Quest",
  verification: {
    replay: {
      id: "pocket-dragon-adventures",
      sha256:
        "795347a9254d2343a68fdec14dfbd33ace9b474b0eeca1a596403dbd82a13a85",
      version: 1,
    },
  },
  version: "0.1.0",
});
