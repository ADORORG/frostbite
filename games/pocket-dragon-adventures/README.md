# Pocket Dragon Adventures: Dungeon Quest

A story-led dungeon escape in a real-time 3D world, starring **Pocket Dragons' tiger dragon**, used with Pocket Dragons' permission.
The character and its look belong to Pocket Dragons; this game's model of it was sculpted, rigged and painted in Blender to match their
designs (see "The tiger dragon's model" below) and travels inside the game's own script.

It is the first quest of **Pocket Dragon Adventures**, and the template for the rest: see [QUESTS.md](QUESTS.md) for how the jungle,
the tundra, the volcano and the other species locations (sixteen in all) are made from it.

## How a run goes

The first time the game opens, a short opening plays: night, a forest on fire, the tiger dragon running flat out ahead of a wall of
flame, then leaping into a portal of light as the title slams in (any key or a tap skips it; it never plays where motion is kept down).
Then the tiger dragon arrives in a beam of light in the Forgotten Depths, a dungeon of torchlit stone, hunting three rare neon eggs.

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

Crystal shards (twenty-four) and healing potions lie about the Depths, picked up by walking over them, and motes of plasma (ninety-four)
hang in the air along the way, gathered by coming near. Twenty of them buy a **plasma nova**: the dragon rears up, wings wide, and
slams down in a ring of light that lights every brazier, burns every vine and puts out every laser rune within seven metres at once,
shielded while it does; then the plasma has to settle for five seconds. Health, fire and stamina are the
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
| Plasma nova                              | X or L                                          | Nova button        |
| Reach (egg, rune stone, nest, incubator) | E                                               | Tap the screen     |
| Drink a potion                           | Q                                               | Tap the flask      |
| Start, pause                             | Enter, P                                        | Tap to start       |

The buttons under the screen do the same for a mouse or a keyboard's Tab.

## Layout of the source

- `src/rules/`: the rules, pure, seeded and whole-number only (positions in millimetres, sixteen headings, boxes for walls). `level.ts`
  is the quest's floor plan and furniture; `hazards.ts` the traps' rhythms, shared with the picture; `fire.ts`, `harm.ts`, `act.ts`,
  `escape.ts`, `move.ts` and `tick.ts` play it forward; `milestones.ts` and `score.ts` judge it; `index.ts` is the verifier.
- `src/session.ts`: one run, its inputs recorded as the rules accept them. `src/sample-run.ts`: a legal run the verifier is shown with.
- `src/page/`: the page's parts: controls, buttons, the run as the page plays it, the news of what happened, the quest tracker, the
  readouts over the picture, the round map, the badges. `src/script/lines.ts` holds every word the game says, once.
- `src/view/`: the 3D view (three.js). `beast/` is the tiger dragon (and the hatchlings): the model read from `model.json`
  (`load.ts`), a skeleton of its own for each dragon (`rig.ts`), its shaders (`skins.ts` paints fur and cloth, `fur.ts` grows the fur's
  shells, `materials.ts` the eyes, mouth and the rest, `holo.ts` the beam-in's hologram), and how it moves: a pose as plain numbers
  (`stance.ts`) from the gaits on all fours (`gait.ts`), the actions (`acts.ts`) and nine idles (`idles.ts`), laid on the bones with
  two-bone reaching for the paws (`pose.ts`, `ik.ts`), and its weight and breath (`weight.ts`). `world/` builds the Depths (halls and
  vaults, furniture, shrine, gates, the Fire Run, torches, greenery, the collapse, the savanna and the incubator) and animates them;
  `fx/` holds the glows, flying sparks, light shafts, the beam-in and the plasma and its nova; `opening/` the opening's burning forest,
  portal and shots; `hero.ts`, `bubble.ts`, `hatch.ts`, `camera.ts`, `shots.ts`, `lights.ts`, `framing.ts` and `view.ts` join them.
  `src/screen/` has the flat map (where there is no WebGL 2) and the card after a run.
- `milestone-arts/`: one drawing for each milestone, named for its id. `assets/`: the cover and the third-party notices.

The frame forbids loading files, so nothing is fetched: the model rides inside the script, and textures, sounds and the opening's title
(page text, styled in `opening.css`) are made in code or by the page.

## The tiger dragon's model

Sculpted in Blender 5 by a script (`build_tiger_dragon.py`, kept with the Pocket Dragons artwork, not in this repository): signed
distance fields for the body, head, jaw and paws, meshed by surface nets; horns, ears, crest and cheek tufts, eyes with lids, the
bandana, shirt, gold chain and bracelets and the wings as their own parts; a 37-bone rig, weights by bone heat; and the fur's paint
(stripe phase and amount, pale and dark) worked out per vertex and carried as two sets of texture coordinates. Exported as glTF (in a
background Blender, from the saved `.blend`), welded, pruned and quantized with glTF-Transform (positions left whole, as the shaders
read the rest pose), then written as base64 into `src/view/beast/model.json`. To remake it: run the script in Blender, export, run the
glTF-Transform step, and replace `model.json`. Fur depth (shells), stripes, eyes and the hologram are drawn in the game's shaders.

## How runs are checked

The platform replays a submitted run with `src/replay.ts` (the rules and the sample run, built into `verifier.js`, whose SHA-256 the
manifest pins). Every input names its tick; the rules play the world forward to it and apply it. A run that ends by itself (the eggs
hatch, the dragon faints, time runs out) is closed with an `end` on that very tick, so a replay reaches the same ending.

## Milestones (40)

First flame, first shard, first plasma, first rune, first brazier, light the way (the Crossing's four braziers), ring of light (the
Crossing's eight motes of plasma), tuck and roll, first rune asleep, laser dodger (roll through a firing beam), runes gone dark (all
six), the violet egg, potion finder, first vine, vine burner (all three curtains), crypt lit, the cyan egg, rune scholar (all three
stones), a dozen shards, well stocked (both potions), plasma trail (forty motes), supercharged (a nova), nova blast (three things
alight with one nova), double nova, fire breather (ten seconds of fire), the shrine opens, the Heart Egg, every shard, hop to it,
hopper (over a molten crack), blade roll (under a blade), plasma hoard (seventy-five motes), escaped, outran it (never caught by the
collapse), sure-footed (never on the molten floor), untouched (no hit in the escape), hale and hearty (out with most of its health),
hatched, tough little dragon (no potion), and swift (hatched within eight minutes). Each is decided by the run's state alone and earned by its own event
(`src/rules/milestones.ts`, `configs/games/pocket-dragon-adventures.ts`).

## Fairness

Bots play through the session as a player would (`test/support/bot.ts`, `plan.ts`, `escape-bot.ts`): a careful plan that takes
everything, a quick plan that rolls through the live beams, and a whole plan. Between them they earn every milestone; each of their runs
replays to exactly what it earned, in a few hundred inputs (the platform allows 5,000); all of them hatch the eggs. The whole plan walks
the Crossing's ring of plasma and lets loose a nova in the crypt (lighting its three braziers at once) and another in the shrine.

## Tests

`pnpm test:coverage`: the rules (inputs and refusals, the floor plan, fire, the traps, the escape, the milestones and score), the
session and sample run, the bots, the page's parts in jsdom (controls, buttons, readouts, quest tracker, news, maps, badges, the screen
without WebGL, the opening's timing and skipping), the 3D view with a stand-in renderer (the opening, a whole run frame by frame, plasma
and a nova), the dragon's model, rig, shaders, fur and every pose, its weight and breath, the milestone drawings through the platform's
own checker, and the bundled page against a simulated platform.

## Dependency

three.js 0.187.0 (MIT), bundled for the 3D view; its licence is in `assets/third-party-notices.txt`.

## Credits

The tiger dragon and the hatchlings are Pocket Dragons' characters, used with their permission; the 3D model is this game's own
sculpt of them, made to match Pocket Dragons' designs. The level, the opening, its words, the milestones and their drawings are a
draft for the owner.

## Ownership

Platform games team.
