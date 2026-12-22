import { defineGame } from "@frostbite/shared/games";

import { targetChains } from "../chains.ts";

const [betaTarget] = targetChains;
if (betaTarget === undefined) throw new Error("No target chain is configured.");

// POCKET DRAGON ADVENTURES: DUNGEON QUEST: a story-led dungeon escape in a real-time 3D world, starring the Pocket Dragons from their
// official models (used with Pocket Dragons' permission; credited in the game's README). The player chooses a dragon and an outfit on a
// carousel (only its look; every dragon plays by the same rules), and it explores the Forgotten Depths for three rare neon
// eggs: it lights braziers with its fire, burns away vines, reads rune stones for clues, rolls through laser runes, takes the Heart Egg
// from the shrine's nest, then escapes the collapsing Depths through the Fire Run and hatches the eggs in an incubator outside; every egg
// carried makes each hit and burn take an eighth more. It is the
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
    alt: "A little orange tiger dragon in a peach headband and white shirt, wide-eyed beside a clawed stone altar in a torchlit dungeon of mossy split rock, a neon egg floating over it in a rainbow bubble.",
    image: "cover.jpg",
    video: null,
  },
  description:
    "The Pocket Dragons wake in a burning forest and race for a portal of light. Choose your dragon and outfit on the carousel, and it leaps through and beams into the Forgotten Depths, a dungeon of torchlit stone, cracked vaults and creeping vines, hunting three rare neon eggs. Breathe fire to light the braziers, burn the vines from the doorways and put the laser runes to sleep (or roll through between their blinks). Read the three glyph statues, each crowned by a holographic codex; each egg you lift turns a ring of the shrine's seal, until it burns open and a bunch of banana creatures pours out to blast away (a satchel of $DUN waits inside). Every egg cracks the Depths further and makes each hit harder. Take the Heart Egg and the Depths start to fall: run down the Fire Run ahead of the collapse, rolling under blades and through jets of fire, hopping molten cracks and dodging falling rocks. Out under the evening sky, set the eggs in the old incubator and watch three hatchlings break out. Gather shards, potions and plasma, and spend plasma on a nova that lights and burns everything around you. Charge a blast that locks on and bursts (it breaks cracked walls, hiding clue scrolls), use dragon vision to slow time, and hold Space to fly and chain hops, dashes and blasts into combos; the more you hop and roll, the better you fly. Find thirteen relics: keys, charms, lenses that show secrets on the map, and the four pieces of a Dragon Flute that calls another dragon down to shield you. When the Depths fall, glowing arrows and flashing cues guide you out. Arrows walk, Shift runs, F breathes fire, Space hops (hold to fly), C rolls, B charges a blast, V turns on dragon vision, X unleashes the nova, E reaches, Q drinks and I opens the backpack, Z plays the flute; on a phone, drag anywhere for the thumb pad, tap to reach, and use the buttons and bars. A Pocket Dragons community project, used with their permission. Forty milestones, each checked by replaying your run.",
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
    "Explore the Forgotten Depths as one of the Pocket Dragons, find three rare neon eggs, and escape the collapse to hatch them.",
  tags: ["action", "puzzle"],
  title: "Pocket Dragon Adventures: Dungeon Quest",
  verification: {
    replay: {
      id: "pocket-dragon-adventures",
      sha256:
        "01fadb93d86454e0ee1ffbf41fbe3c28009564abfa55a1cf33e3b190154244a2",
      version: 1,
    },
  },
  version: "0.1.0",
});
