# Floe Run

A small 3D game for the platform's arcade: three rounds on the ice, sixty seconds each, gathering mint crystals, frost eggs and keys while
snowballs roll in faster every fifteen seconds. Hold nine in ten of every treasure across the run to win. It is client-only: no server, no
network, nothing stored by the game itself (the platform keeps the best score, the sound settings and the milestones). Nobody is hurt: a hit
knocks the hero back and costs five seconds, and a fall into the water puts the hero back on the ice.

The creatures are sculpted by the scripts in `art/sculpt/`; everything else on the screen is made in code and drawn with three.js. There are
no picture files. The titles, the heroes' names, numbers and lines, the words, the cards and the milestones are a draft for the owner (see
`DECISIONS.md`).

## The run

1. **The Floe** (move, hop, duck). An ice floe about twenty metres across with rocks round its edge. Snowballs drop in at the rim and roll
   across; from the second wave some are aimed at the hero, and icicle darts fly in at head height after a warning line. Hop the snowballs
   and duck the darts.
2. **Shatter Sound** (roll, shoot, hover). A middle island and five islets in open water. Hold hop in the air to hover across the gaps,
   duck while moving to roll, and shoot frost bolts. Five ice crates hold treasure and break to a roll or a bolt.
3. **The Aurora Crown** (grow, frost vision). A plateau under the aurora with four spires and five ice cages. Grow for a few seconds to
   break a cage by walking into it and to crush what rolls at you; frost vision slows the world to a third and shows four ghost keys that
   cannot be seen or taken without it. Every fourth snowball is a giant.

Each round has eight crystals, five eggs and four keys: 24, 15 and 12 across the run, of which a win needs 22, 14 and 11. A round ends
when its clock runs out or when it is swept clean, and the seconds left on a swept round are added to the score (a crystal is worth 100,
an egg 150, a key 200). The orange flash is the crystal's alone: nothing else in the game is orange.

### Heroes

Five heroes play by the same rules with a few numbers changed (`src/rules/leads.ts`), and every one can win (a test plays a winning run
with each).

| Hero  | What it is           | Its edge                                                                    |
| ----- | -------------------- | --------------------------------------------------------------------------- |
| Volt  | Neon holographic ram | Runs and rolls fastest; its roll breaks even the giant snowballs            |
| Nib   | Baby dragon          | Hovers far longer; its frost bolts fly further                              |
| Lumen | Spirit miner         | Takes treasure from further off; frost vision lasts longer                  |
| Hrimm | Ice giant            | A hit costs three seconds, not five, and barely moves him; grows for longer |
| Pip   | Snow creature        | The first hit of every round costs nothing                                  |

### Controls

| Action                           | Keys             | Touch              | Gamepad                 |
| -------------------------------- | ---------------- | ------------------ | ----------------------- |
| Move                             | Arrows or WASD   | Drag anywhere      | Left stick or the cross |
| Hop, hold in the air to hover    | Space            | HOP                | A                       |
| Duck, roll while moving          | Shift or C       | DUCK               | B                       |
| Shoot                            | F or J           | SHOOT              | X                       |
| Grow                             | G or K           | GROW (one button   | Y                       |
| Frost vision                     | V, L or E        | with SEE, in turn) | Either shoulder         |
| Start, choose a hero, play again | Enter (or Space) | Tap the screen     | A or Start              |
| Turn the hero ring               | Left and right   | Swipe              | Left and right          |
| Pause                            | P or Escape      | The pause icon     | Start                   |

On a touch screen the first screen keeps to the platform's three icons: the hero select has no buttons of its own there (a swipe on the
screen or the card turns the ring, a tap plays), and after a run a tap plays again. The four thumb buttons are there from the first
screen (out of sight until a run starts, so nothing moves under a thumb when one does), and a button the round has not taught yet is
dimmed. The first screen's card is drawn in the room the hero select leaves, and the camera frames the turntable's hero between its
lines, on a phone held either way.

While a run goes, a strip along the top of the screen says what to press: every move with its keys, a move the run has not taught yet
dimmed until its round comes (then lit with a glow), and each power shaded while it recharges and lit while it lasts. On a touch screen
it lists only what the thumb buttons do not say (a drag to move, a held HOP to hover, DUCK on the move to roll), one a line on the right
under the readouts, and only once taught; a narrow window also lists only what is taught.

### The company it keeps

- **The place answers.** Penguins watch from the ice round about, cheer a catch and wince at a hit. Three lanterns to the north fill with
  light as each kind of treasure is gathered and throw a beam into the sky when the last of it is taken; the aurora wakes with them. Broken
  ice stays where it fell and is kicked about, feet and snowballs leave marks, and a whale comes up between the rounds.
- **The heroes talk.** Each has a voice and lines of its own (`src/script/lines.ts`), one at a time, in a box with its face. A move in a
  line is drawn as the button that makes it: a key, a thumb button, or the button of the controller in hand (letters, or the shapes of a
  PlayStation one).
- **Help comes by itself.** A crate, a cage or a ghost key in reach shows the button that opens it. A red mark at the edge points to a
  snowball coming from out of sight. After five and a half seconds with nothing taken the hero says what would help; after eleven an arrow
  points the way; after sixteen a beam stands on everything that is left. The last four of a round show themselves at once.
- **Cards.** Every milestone is also a card with the hero's portrait and its own boast. While a round goes only the medallion flies; the
  cards are dealt between rounds and at the end, with the run standing still, and with Share, Save, the next card, and a way to go on (the
  rest keep until the next time). A switch turns them off. In the fine print of every copy is a seal: which card, hero, round and score,
  when, in which run, on what kind of device, and which copy. **Check a card** reads it back off a saved picture. It is about nobody, and
  it spots a changed card; it is not a lock, and nothing of worth may hang on it.
- Holding hop hurries the film between rounds along.

## Layout

- `src/rules/`: the rules, a pure seeded state machine in whole numbers (millimetres and ticks, sixty a second): the same seed and inputs
  always give the same run. `levels.ts` lays out the three rounds, `leads.ts` the heroes, `spawn.ts` and `hazards.ts` what is thrown,
  `player.ts` the hero, `round.ts` the treasure and the clock, `milestones.ts` the milestones, `index.ts` the verifier.
- `src/session.ts`: one run as the player plays it, and the run record its hands make (a change of the hands is recorded only when it
  changes, at least three ticks apart, so the busiest run stays inside what a record may hold).
- `src/screen/`: the 3D screen (three.js). `stage.ts` is the renderer, the light and the quality ladder, which steps down after two seconds
  of slow frames and back up after eight quick ones, counted in time; where the browser draws in software (SwiftShader, llvmpipe) it
  starts at its lowest step with no edge smoothing, and draws at most 120,000 pixels however big the page. `screen.ts` puts a run on it
  through `lead.ts` (the hero), `world.ts` (the place), `props.ts`, `hazards.ts`, `fx.ts` and `camera.ts`. `flat.ts` draws the same run
  from above with a 2D canvas where there is no WebGL 2.
  - `body/`: the creatures' shapes (`data/cast.json`), skin and eyes. `move/`: how they move, all worked out as it happens and none of it
    recorded: a stride by distance with feet that stay where they come down (`gait.ts`, `legs.ts`), poses, springs for whatever hangs, and
    habits for a hero left alone.
  - `land/`: the ice, sea, sky, crowd, lanterns and whale. `things/`: the treasure and what is thrown, broken ice, marks and lights.
- `src/ui/`: the hero select, the readouts and the strip of controls (`keys.ts`), the badges (`earned.ts`, struck as `badge-marks.ts`
  says), the first-screen card (on the SDK's guide layer), the card after a run, the share card, and the hands (keys, drag, thumb buttons,
  gamepad). `living.ts` joins up the company: `speech.ts` and `telling.ts` (who says what, when), `signs.ts`, `lost.ts` (the help), and
  `deal.ts`, `milestone-card.ts`, `check.ts` and `seal/` (the cards).
- `src/script/`: every line the heroes say, and the cards' words.
- `src/platform.ts`, `src/view.ts`, `src/page.ts`, `src/opening.ts`, `src/main.ts`: what the page asks of the platform, which screen draws, the page's
  parts, and the wiring between them.
- `src/audio.ts`, `src/cues.ts`: sound as data, and which sound (and whether the orange flash) goes with each thing that happens.
- `src/replay.ts`, `src/sample-run.ts`: the verifier the platform replays and the run it is published with; the manifest pins its digest.
- `milestones/`: one drawing for each milestone, in the platform's strict SVG subset, made by `art/drawings/`.
- `assets/`: the cover (a frame of a run on the Crown, as the game draws it) and the notice for three.js.

## The art

`art/sculpt/` makes the seven creatures (five heroes, a penguin and a whale). `cast.py` says what each is made of, as soft shapes that melt
into one another (`solid.py`), each with its paint and the bone that carries it. `build.py` finds the skin of that, lightens it with
Blender's own decimation (more is kept at the face and where two colours meet), paints it with its own shade in the hollows, works out which
two bones hold each point, and writes it all into `src/screen/body/data/cast.json`, because the frame a game runs in may load no files:

    pip install bpy numpy scikit-image
    python3 art/sculpt/build.py src/screen/body/data/cast.json [name ...]

The ice, stones, treasure, sea and sky are made in the browser (`src/screen/land/`, `src/screen/things/`) from the rules' own map, so what
is seen is what is played on.

`art/drawings/` makes the milestone drawings from the same models, so they show the heroes as they are in the game. `shoot.mjs` stands each
one up, posed by its own movement, and photographs it; `trace.py` turns a photograph into flat shapes; `scenes.py` says what is in each of
the twenty-three, and `draw.py` adds the light, the metal frame, the effects and the eyes; `make.py` draws each as finely as fits in 15,400
of the 16,384 bytes the chain takes:

    pip install vtracer opencv-python-headless pillow numpy
    node art/drawings/shoot.mjs raw
    python3 art/drawings/make.py art/drawings/scenes.py milestones

A test puts every drawing through the platform's own checker. A drawing is written to the chain once and cannot be changed, so look at them
all before defining them. The test suite has no Blender, so after changing a creature, build it again and look at it.

## How runs are checked

Every milestone is decided by the rules alone, from the run's state. The game publishes its rules as a verifier (`src/replay.ts`); the
platform replays a run it issued a seed for, and holds the milestones that replay earns as replay-verified. That shows the run followed
the rules, not that a person played it. A run outside the platform (or one the platform gave no seed for) is played on a seed of the
page's own and is sent nowhere.

## Milestones

Twenty-three, each earned once: the first crystal, egg and key; each round swept clean; a run with every treasure; the Floe without a
hit, and swept with 25 seconds left; ten snowballs hopped; eight darts ducked; a close shave; two crystals within a second and a half; all
five islets; all five crates; twelve snowballs or darts smashed; all five cages; all four ghost keys; and a win with each of the five
heroes. There is none for a win as such: a win is always some hero's win, and one event earns one milestone.
`test/milestones.unit.test.ts` has bots earn every one.

Each, as it is earned, lands as a medallion over the sky above the hero, small and high while a run goes so the run stays in sight, struck in
an emblem and a metal of its own (`src/ui/badge-marks.ts`: silver for first steps and moves, gold for a round swept and each hero's win,
ice for close calls and frost vision, an aurora's iris for a run that misses nothing); then it shrinks
and flies into a gold counter at the end of the readouts, which counts the badges the player has, as the platform lists them, and starts over from the new player's at a change of player. This is the
SDK's badge reveal (`@frostbite/game-sdk/badges`); badges earned together are revealed one after another, and a browser asked for less
motion shows them without the movement.

## What the frame forbids

The platform's frame allows no downloads and no share sheet, so Save and Share on a card try, and say how to keep the picture by hand (a
long press or a right click) where they are refused; the run's own share card (square or story) is a picture to save the same way.
`DECISIONS.md` names the platform change that would let the buttons work.

## Test commands

`pnpm --filter @game/frost-run test:unit`, `test:integration`, `test:coverage`.

- Rules, session and milestones: positive, negative and boundary cases; the same seed and inputs give the same run; bots earn every
  milestone and weak play still finishes.
- The creatures' shapes and their feet on the ground; every shader given each number it asks for; the seal of a card, bit by bit.
- The 3D screen with a renderer that draws nothing (a test has no WebGL), the flat screen and the cards on a recording canvas, and the
  panels, hands, strip of controls, badges, speaking box, signs, help and cards in jsdom.
- The bundled page against a simulated platform (`test/*.integration.test.ts`): it connects before it lets a run start, plays a run on
  the platform's seed, sends it once and saves the best once, and counts the badges the player already has.

## Ownership

The game's author owns it; the platform games team reviews every game before it is merged.
