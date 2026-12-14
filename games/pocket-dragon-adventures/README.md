# Pocket Dragon Adventures: Dungeon Quest

A story-led dungeon escape in a real-time 3D world, starring **Pocket Dragons' tiger dragon**, used with Pocket Dragons' permission.
The character and its look belong to Pocket Dragons; this game draws it in code (no image or model files) to match their designs.

It is the first quest of **Pocket Dragon Adventures**, and the template for the rest: see [QUESTS.md](QUESTS.md) for how the jungle,
the tundra, the volcano and the other species locations (sixteen in all) are made from it.

## How a run goes

The tiger dragon arrives in a beam of light in the Forgotten Depths, a dungeon of torchlit stone, hunting three rare neon eggs.

- **The Crossing**: four cold braziers and a rune stone. Breathe fire on the braziers to light them; read the stone for its clue.
- **The Rune Gallery**, west: six laser runes on the north wall charge, fire across the gallery and rest, each a beat behind the last.
  Burn a rune with fire and it goes dark for good, or roll through a beam between blinks.
- **The west chamber**: the violet egg on its pedestal, a rune stone and a potion.
- **The crypt**, east, behind a curtain of vines (burn it away): three braziers raise the portcullis of the sanctum, where the cyan egg
  and the third rune stone wait. Two more curtains hide a shard and a potion in the crypt's alcoves.
- **The shrine**, north: once the Crossing is lit, all three stones are read and both eggs found, the shrine gate sinks away. Take the
  Heart Egg from the nest and the Depths start to fall.
- **The escape**: the wall onto the Fire Run bursts. Run west ahead of the collapse (it hurts and throws a dragon it catches), roll under
  the swinging blades and through the dragon-head jets, hop the molten cracks, and dodge the rocks falling ahead by their shadows.
- **Outside**: under the evening sky, set the eggs in the old incubator and three hatchlings break out of their shells. The run is won.

Crystal shards (twenty-four) and healing potions lie about the Depths, picked up by walking over them. Health, fire and stamina are the
three bars: running, rolling and hopping spend stamina, breathing spends fire, and each comes back at rest. The score counts the eggs,
shards, braziers, stones, runes put out and vines burnt, getting out, and a hatching with the health and the time to spare.

## Controls

|                                          | Keyboard                                        | Touch screen       |
| ---------------------------------------- | ----------------------------------------------- | ------------------ |
| Walk                                     | Arrows or WASD (the way the camera looks is up) | Drag on the screen |
| Run on all fours                         | Shift, held                                     | Drag further       |
| Breathe fire                             | F or J, held                                    | Fire button, held  |
| Hop                                      | Space                                           | Hop button         |
| Roll                                     | C or K                                          | Roll button        |
| Reach (egg, rune stone, nest, incubator) | E                                               | Tap the screen     |
| Drink a potion                           | Q                                               | Drink button       |
| Start, pause                             | Enter, P                                        | Tap to start       |

The buttons under the screen do the same for a mouse or a keyboard's Tab.

## Layout of the source

- `src/rules/`: the rules, pure, seeded and whole-number only (positions in millimetres, sixteen headings, boxes for walls). `level.ts`
  is the quest's floor plan and furniture; `hazards.ts` the traps' rhythms, shared with the picture; `fire.ts`, `harm.ts`, `act.ts`,
  `escape.ts`, `move.ts` and `tick.ts` play it forward; `milestones.ts` and `score.ts` judge it; `index.ts` is the verifier.
- `src/session.ts`: one run, its inputs recorded as the rules accept them. `src/sample-run.ts`: a legal run the verifier is shown with.
- `src/page/`: the page's parts: controls, buttons, the run as the page plays it, the news of what happened, the quest tracker, the
  readouts over the picture, the round map, the badges. `src/script/lines.ts` holds every word the game says, once.
- `src/view/`: the 3D view (three.js). `dragon/` builds the tiger dragon and the hatchlings joint by joint (head, eyes and lids, horns,
  fur, bandana, shirt, chain, arms, legs, wings, skinned tail) and moves them (gait, two-bone reaching, actions); `world/` builds the
  Depths (halls and vaults, furniture, shrine, gates, the Fire Run, torches, greenery, the collapse, the savanna and the incubator) and
  animates them; `fx/` holds the glows, flying sparks and light shafts; `hero.ts`, `bubble.ts`, `hatch.ts`, `camera.ts`, `lights.ts`
  and `view.ts` join them. `src/screen/` has the flat map (where there is no WebGL 2) and the card after a run.
- `milestone-arts/`: one drawing for each milestone, named for its id. `assets/`: the cover and the third-party notices.

Everything is made in code: the frame forbids loading files, so there are no models, textures, fonts or sounds to fetch.

## How runs are checked

The platform replays a submitted run with `src/replay.ts` (the rules and the sample run, built into `verifier.js`, whose SHA-256 the
manifest pins). Every input names its tick; the rules play the world forward to it and apply it. A run that ends by itself (the eggs
hatch, the dragon faints, time runs out) is closed with an `end` on that very tick, so a replay reaches the same ending.

## Milestones (23)

First flame, first shard, first rune, light the way (the Crossing's four braziers), laser dodger (roll through a firing beam), runes
gone dark (all six), the violet egg, vine burner (all three curtains), crypt lit, the cyan egg, rune scholar (all three stones), the
shrine opens, the Heart Egg, every shard, hopper (over a molten crack), blade roll (under a blade), escaped, outran it (never caught by
the collapse), sure-footed (never on the molten floor), untouched (no hit in the escape), hatched, tough little dragon (no potion),
and swift (hatched within eight minutes). Each is decided by the run's state alone and earned by its own event
(`src/rules/milestones.ts`, `configs/games/pocket-dragon-adventures.ts`).

## Fairness

Bots play through the session as a player would (`test/support/bot.ts`, `plan.ts`, `escape-bot.ts`): a careful plan that takes
everything, a quick plan that rolls through the live beams, and a whole plan. Between them they earn every milestone; each of their runs
replays to exactly what it earned, in a few hundred inputs (the platform allows 5,000); all of them hatch the eggs.

## Tests

`pnpm test:coverage`: the rules (inputs and refusals, the floor plan, fire, the traps, the escape, the milestones and score), the
session and sample run, the bots, the page's parts in jsdom (controls, buttons, readouts, quest tracker, news, maps, badges, the screen
without WebGL), the 3D view with a stand-in renderer (a whole run shown frame by frame), the dragon's body in every pose, the milestone
drawings through the platform's own checker, and the bundled page against a simulated platform.

## Dependency

three.js 0.187.0 (MIT), bundled for the 3D view; its licence is in `assets/third-party-notices.txt`.

## Credits

The tiger dragon and the hatchlings are Pocket Dragons' characters, used with their permission. The level, its words, the milestones and
their drawings are a draft for the owner.

## Ownership

Platform games team.
