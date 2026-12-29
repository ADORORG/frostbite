# Pocket Dragon Adventures: the quest template

**Dungeon Quest** (this game) is the first quest of Pocket Dragon Adventures and the template for the rest: other quests in other
locations (the jungle, the tundra, the volcano and more), **sixteen species locations** in all, made by shifting the puzzles and clues,
the hazards and the look while the dragon and the way it plays stay the same. This note is the plan for that, kept with the code so it
is not lost. Everything in it is a draft for the owner.

## What every quest shares

- **The dragon**: `src/view/beast/` reads a Pocket Dragon's model (sculpted and rigged by a Blender script, see the README) and moves it:
  the 37-bone rig, the gaits on all fours, actions, nine idles, weight and breath, fur shells and the hologram. A new species is a new
  run of the Blender script with its own shapes and paint, exported into its own `model.json`, and its own coat (`skins.ts`); the rig's
  bone names stay the same, so every pose, gait, idle and action works on it unchanged.
- **The moves**: walking, running on all fours, breathing fire, rolling, hopping, reaching, drinking, gathering plasma and the plasma nova
  (`src/rules/move.ts`, `fire.ts`, `act.ts`, `plasma.ts`, `index.ts`), the bars (health, fire, plasma, stamina) and the hit-and-safety
  rule (`harm.ts`).
- **The opening**: a short scene before the title (`src/view/opening/`): each quest can set its own (the dragon fleeing its place's
  danger into the portal), keeping the page's title and skipping (`src/page/opening.ts`, `opening.css`).
- **The shape of a quest**: explore and solve, take the prize, escape as the place comes down, bring the eggs home and hatch them
  (`escape.ts`, `act.ts`, the phases in `types.ts`).
- **The page**: controls, buttons, the session and its records, the quest tracker, the round map, the readouts, toasts and clues, the
  badges, the camera, the lights and effects, the hatching (`src/page/`, `src/session.ts`, `src/view/camera.ts`, `lights.ts`, `fx/`,
  `hatch.ts`, `bubble.ts`, `hero.ts`).
- **How runs are checked**: the verifier pattern (`src/replay.ts`, `sample-run.ts`) and the bots that prove fairness (`test/support/`).

## The second quest, built the same way

**Defu's Lair** follows the Dungeon Quest in this game (and can be started by itself; `src/rules/quests.ts` says where each begins). It
shows how far a quest can go from the first one's shape while the dragon, its moves, the page and the checking stay the same, and leaves
parts another quest can take:

- **A chase** at the wheel (`road.ts`, `chase.ts`, `on-road.ts`; `src/view/road/`): a road laid out by the run's own dice, five kinds of
  weather that change how it drives, things to pick up, burn, hop and dodge. A sled, a raft or a minecart is the same rules with another
  look.
- **Guards** to be freed rather than beaten, **riddles** of two kinds (lamps in an order; a question with three answers), **keys**, **lifts**
  and floors one above another (`guards.ts`, `riddles.ts`, `lair.ts`, `places.ts`).
- **A villain** who acts and speaks in scenes and fights back in the last room (`defu.ts`, `src/view/lair/queen/`, `acting.ts`), with a
  countdown behind her.
- **A secret place** opened by doing everything (`loft.ts`), and **finds held up close** (`src/view/close-up/`).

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
| Milestones      | 40, in `milestones.ts` and the manifest                                      | 10 to 40 of its own                                             |
| Plasma          | 94 motes along the way (`plasmaMotes` in `level.ts`)                         | its own trail, leading to what a nova should catch              |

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
5. Give the species its model (the Blender script with its shapes and paint, exported into `src/view/beast/model.json`) and its coat in
   `src/view/beast/skins.ts`.
6. Write its milestones (10 to 40), its milestone drawings, its bots' plans, its sample run, and pin its verifier.

## Decisions for the owner

- **One game per quest, or one game with many quests.** The platform allows 10 to 40 milestones a game, so sixteen quests of twenty
  milestones each cannot share one game. The plan here is one game per quest (each its own id, page, milestones and verifier), with this
  one keeping the id `pocket-dragon-adventures`.
- **Sharing the code between quests.** Each game folder is self-contained today, so a new quest starts as a copy. Moving the shared parts
  (the dragon, the page, the camera and effects) into a workspace package would let every quest take fixes at once; that is a repository
  change for the owners to decide.
