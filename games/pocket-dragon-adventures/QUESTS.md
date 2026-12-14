# Pocket Dragon Adventures: the quest template

**Dungeon Quest** (this game) is the first quest of Pocket Dragon Adventures and the template for the rest: other quests in other
locations (the jungle, the tundra, the volcano and more), **sixteen species locations** in all, made by shifting the puzzles and clues,
the hazards and the look while the dragon and the way it plays stay the same. This note is the plan for that, kept with the code so it
is not lost. Everything in it is a draft for the owner.

## What every quest shares

- **The dragon**: `src/view/dragon/` builds a Pocket Dragon joint by joint from a look (`look.ts`: colours, head and eye sizes, horns,
  lids, what it wears). A new species is a new look (and, where its body differs, a new layout in `rig.ts`), not a new model.
- **The moves**: walking, running on all fours, breathing fire, rolling, hopping, reaching, drinking (`src/rules/move.ts`, `fire.ts`,
  `act.ts`, `index.ts`), the three bars (health, fire, stamina) and the hit-and-safety rule (`harm.ts`).
- **The shape of a quest**: explore and solve, take the prize, escape as the place comes down, bring the eggs home and hatch them
  (`escape.ts`, `act.ts`, the phases in `types.ts`).
- **The page**: controls, buttons, the session and its records, the quest tracker, the round map, the readouts, toasts and clues, the
  badges, the camera, the lights and effects, the hatching (`src/page/`, `src/session.ts`, `src/view/camera.ts`, `lights.ts`, `fx/`,
  `hatch.ts`, `bubble.ts`, `hero.ts`).
- **How runs are checked**: the verifier pattern (`src/replay.ts`, `sample-run.ts`) and the bots that prove fairness (`test/support/`).

## What each quest swaps

| Part            | Dungeon Quest                                                                | What another quest puts there                                   |
| --------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Floor plan      | `src/rules/level.ts`: the halls, furniture, eggs, shards, potions            | its own rooms or clearings, paths, ledges                       |
| Puzzles         | braziers to light, vines to burn, laser runes to put out                     | totems, ice walls to melt, pressure plates, levers, light beams |
| Clues           | three rune stones (`src/script/lines.ts`)                                    | carvings, murals, a guide creature, songs                       |
| Hazards         | lasers, jets, blades, molten cracks, falling rocks (`hazards.ts`, `harm.ts`) | snapping plants, ice slides, geysers, lava bursts, gusts        |
| The escape      | the collapse sweeping west, the Fire Run                                     | a flood, an avalanche, an eruption, a storm                     |
| The look        | stone, torches, vines, the savanna outside (`src/view/world/`)               | its own surfaces, plants, sky, light and weather                |
| Words and sound | `src/script/lines.ts`, `src/audio.ts`                                        | its own                                                         |
| Milestones      | 23, in `milestones.ts` and the manifest                                      | 10 to 40 of its own                                             |

## The sixteen species locations (a draft list)

| #   | Location                   | Species (Pocket Dragons) | Fire is for                     | The escape           |
| --- | -------------------------- | ------------------------ | ------------------------------- | -------------------- |
| 1   | Dungeon (Forgotten Depths) | Tiger dragon             | braziers, vines, laser runes    | the collapse         |
| 2   | Jungle                     | to be named              | creeping vines, totems          | stampede or flood    |
| 3   | Tundra                     | to be named              | ice walls, frozen braziers      | avalanche            |
| 4   | Volcano                    | to be named              | (fire is no help: roll and hop) | eruption             |
| 5   | Desert                     | to be named              | old lanterns, sand-sealed doors | sandstorm            |
| 6   | Ocean reef                 | to be named              | sunken lamps (in air pockets)   | rising tide          |
| 7   | Sky islands                | to be named              | signal fires                    | crumbling bridges    |
| 8   | Swamp                      | to be named              | marsh gas, reeds                | sinking ground       |
| 9   | Crystal caverns            | to be named              | crystal light beams             | shattering cave      |
| 10  | Bamboo forest              | to be named              | lanterns, bamboo gates          | wildfire             |
| 11  | Savanna                    | to be named              | beacon fires                    | stampede             |
| 12  | Mountain peaks             | to be named              | frozen gears                    | rockslide            |
| 13  | Mushroom forest            | to be named              | glowing spores                  | spore cloud          |
| 14  | Ancient city ruins         | to be named              | sun dials, lamps                | collapsing towers    |
| 15  | Storm coast                | to be named              | lighthouse                      | the storm surge      |
| 16  | Moonlit grove              | to be named              | moon shrines                    | the night closing in |

The names of the species and the order of the locations are the owner's to set; only the dungeon is built.

## Making the next quest from this one

1. Copy the game folder to a new id (for example `games/pocket-dragon-jungle`) with `pnpm game:new`, then bring over the source.
2. Rewrite `src/rules/level.ts` (the floor plan), the puzzle rules that use it (`fire.ts`'s list of burnables, `world.ts`'s gates),
   `hazards.ts` and `harm.ts` for the new traps, and `escape.ts` for the new escape.
3. Rewrite `src/script/lines.ts` (tracker, prompts, toasts, clues) and `src/audio.ts`.
4. Build the place in `src/view/world/` (surfaces, rooms, props, outside); keep `fx/`, `camera.ts`, `lights.ts` and the page.
5. Give the species its look in `src/view/dragon/look.ts` (and its layout in `rig.ts` if its body differs).
6. Write its milestones (10 to 40), its milestone drawings, its bots' plans, its sample run, and pin its verifier.

## Decisions for the owner

- **One game per quest, or one game with many quests.** The platform allows 10 to 40 milestones a game, so sixteen quests of twenty
  milestones each cannot share one game. The plan here is one game per quest (each its own id, page, milestones and verifier), with this
  one keeping the id `pocket-dragon-adventures`.
- **Sharing the code between quests.** Each game folder is self-contained today, so a new quest starts as a copy. Moving the shared parts
  (the dragon, the page, the camera and effects) into a workspace package would let every quest take fixes at once; that is a repository
  change for the owners to decide.
