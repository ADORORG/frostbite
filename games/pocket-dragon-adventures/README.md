# Pocket Dragon Adventures: Dungeon Quest

Two story-led quests in a real-time 3D world (a dungeon escape, then a kart chase and a raid on a rocket tower), starring **the Pocket Dragons**.
Pocket Dragons community project. Not an official Pocket Dragons product. The characters, their models and their look belong to Pocket Dragons
(see "The dragons' models" and "Credits" below); every dragon rides inside the game's own script.

It is the first quest of **Pocket Dragon Adventures**, and the template for the rest: see [QUESTS.md](QUESTS.md) for how the jungle,
the tundra, the volcano and the other species locations (sixteen in all) are made from it.

## How a run goes

The first time the game opens, a short opening plays in five cuts: close on the tiger's sleeping eyes, pulling out to four dragons
asleep in a burning forest, thrown clear at the last moment as a burning tree comes down on them; four more charging at the camera,
leaping, ducking and rolling as another tree, falling boughs and a bounding boulder come at them; four fliers blasting through a burning
thicket of thorns into a rockslide, banking round the boulders until the lava dragon blows the last one apart; then every one of them
racing down the path, over a log and a tree that lands in their midst, the camera tracking beside them and swinging round behind as they
leap one by one into the portal ahead, until a boulder as big as a house bounds out of the trees onto the portal's very mouth and Blinky
comes the other way, alone, out of the dark beyond the portal, wrapped in gold fire, and goes head first clean through it
(`src/view/opening/charge.ts`). Two red-hot pieces of it hit the screen itself: it cracks where they hit, they stick, sizzling, and drop
away smoking, and the cracks stay until Blinky's lick mends them (`crack.ts`). Blinky is left behind (`blinky.ts`): the title knocks him back a step, he looks it up and down and gives it two swats (it rocks, as page
text), then he notices whoever is watching, trots up, puts both paws on the screen, peers in, mists it, gives it one long lick and is off
through the portal; his prints, his breath and the lick stay on the glass a while (`glass.ts`). Every hazard is aimed at a dragon (`src/view/opening/hazards.ts`) and would hit it if it did not
dodge (`dodges.ts`; `test/dodges.unit.test.ts` holds the two together), and the picture slows for the nearest misses (`story.ts`). The title slams in, forked lightning
strikes at it, and the subtitle scorches in with flame and rising embers (any key or a tap skips it; it never plays where motion is kept down). Then the **carousel**: the
dragons sit round a dais of scorched stone ringed with low living flames, a burning portal in its middle, each sitting in the official idle loop with the bigger official idles (surprised,
a yawn, a scratch, a sneeze) taking turns with its own antics (a play bow, a growl, breathing fire, chasing a butterfly, its cutest face,
chasing its tail); left and right (arrows, keys or a swipe) turn the ring, up and down change the outfit, and a card shows each dragon's name,
what it is about and its four stats. The wardrobe: street, explorer (glasses), royal (crown), night (ninja hood), banana, farmer,
cowboy, suit, astronaut, apocalypse (gas mask), pajamas and bare. A bow is only for the girls (`girls` in `wardrobe.ts`: Pinky, until the owner names others), so on everyone
else the bandana is a plain band. The dragon's card is a pane of clear glass at the top right (below the ring on a phone held upright),
and every button in the game is a drop of clear liquid glass that leans and shines toward the pointer, gives under a press and rings
(`liquid.css`, `src/page/liquid.ts`). Choose, and that dragon gets up, turns round, runs and leaps into the portal; firelight floods the screen
and it beams into the Forgotten Depths, a dungeon of torchlit stone, in the chosen outfit, hunting three rare neon eggs. After a run,
the Dragons button goes back to the carousel. Which dragon leads is only how it looks: every dragon plays by the same rules.

How to begin is written between the arrows of the ring, or above the card on a phone held upright, on the SDK's own card layer
(`src/page/first-screen.ts`). No button or screen is ever anywhere else because a run has started: what is put away keeps its place unseen. The
three-dimensional view and the carousel are made before the platform is greeted (`connect` in `src/main.ts`), so once the page says it is
connected a key is answered at once. Where motion is to be kept down (`src/still.ts`) the opening is neither made nor played, and choosing a
dragon starts the run with no leap. A machine that has to draw without a graphics card gets a smaller,
plainer picture (`src/view/stage.ts`) or, with four cores or fewer, where even that is three pictures a second, the flat map, told so on the
first card. GitHub's runners are such machines, so the platform's browser tests play this game on its map.

- **The Crossing**: four cold braziers and a rune stone. Breathe fire on the braziers to light them; read the stone for its clue.
- **The Rune Gallery**, west: six laser runes on the north wall charge, fire across the gallery and rest, each a beat behind the last.
  Burn a rune with fire and it goes dark for good, or roll through a beam between blinks.
- **The west chamber**: the violet egg on its pedestal, a rune stone and a potion.
- **The crypt**, east, behind a curtain of vines (burn it away): three braziers raise the portcullis of the sanctum, where the cyan egg
  and the third rune stone wait. Two more curtains hide a shard and a potion in the crypt's alcoves.
  The cyan egg holds its gate up: lift it and the portcullis comes down in jerks while the floor breaks up on the way out
  (`src/rules/snare.ts`, `pits.ts`). A card and a great arrow show the way: hop the crack, run under the gate before it slams, fly the
  drop beyond. Shut in, a blast or a nova smashes the gate. Falling into a hole costs a knock and a climb back out.
- **The shrine**, north, sealed: the gate bears a **relic core**, three forged rings of old iron, horn and runes clamped by talons round
  a beating heart, all turned askew (`src/view/core/`). Each egg found turns one ring home in a close-up of its own, grinding round in
  three heaves until it locks. Once the Crossing is lit, all three stones are read and both eggs found, coming near the gate plays its
  last: the centre turns, the power reaches the heart, the talons fly open, the fire runs back out through every channel, and the gate
  sinks.
- **The banana bunch**: sixteen little banana creatures (an original design) pour out of the open gate, scatter across the Crossing and
  swarm the dragon, circling at the edge of its fire's reach and darting in to nibble. Breath, the charged blast, the nova and the
  flute's helper all send them flying, scorched, in a puff of smoke (forty each, a hundred and fifty more for the whole bunch); those
  left run off when the Depths fall. Inside, by the Heart Egg's nest, waits a **satchel of $DUN** (two hundred and fifty, and five
  hundred $DUN): a great pot heaped with coins, goblets and a crown, which rains gold for five seconds when it is taken. Take the Heart
  Egg from the nest and the Depths start to fall.
- **The escape**: the shrine's floor falls away (hop it), the wall onto the Fire Run bursts, and a drop too wide to hop opens at its
  head (fly it: hold Space, and Shift to go faster). Run west ahead of the collapse (it hurts and throws a dragon it catches), roll under
  the swinging blades and through the dragon-head jets, hop the molten cracks, and dodge the rocks falling ahead by their shadows.
- **Every egg makes it harder**: lifting an egg shakes the Depths and stops the world for a scene: the dragon flinches, looks up at
  the vault coming apart, and turns to the camera to say how bad it is, the second time worse than the first (E cuts it short). The walls,
  the floors and the vault crack, further with every egg, and stay cracked; stones come down; aftershocks follow, oftener with two eggs,
  and the dragon mutters at them; a line under the quest says how the Depths hold; and from then on every hit and burn takes an eighth
  more for each egg it carries.
- **The dragon speaks** (`src/script/speech.ts`, `talk.ts`, `src/page/speech.ts`, `talk/`): a bubble with its face, its words typed out
  in a growling voice (after sound is turned on), slowly enough for a nine-year-old. It warns, names what it sees and the rooms it comes
  into, answers what happens (a fire lit, a wall down, a relic found), says what the writing it has read means, says when and where
  dragon vision would help, asks for a potion when it is hurt, and shouts in the escape. After **nine seconds** beside something it could
  use, it says just what to press (the key, or the button on a touch screen). It leaves a breath between one remark and the next.
- **Reading** a rune stone or a scroll goes behind the dragon's own eyes: its head bows to the page, everything but the words goes dark,
  and each word lights as it is reached, slowly (about a word and a half a second, then a long look; the time spent reading does not
  count against the clock) (`src/view/reading.ts`, `eyes.ts`, `fx/page.ts`; E cuts it short once it has been read).
- **What can be used glows** as the dragon comes near, brighter and faster the nearer: amber for a cold brazier, cyan for a stone, an
  egg's own neon, green for the incubator; vines beat between lime and yellow (`src/view/beacons.ts`).
- **Outside**: on a stony red savanna under a burning sunset (`savanna.ts`, `acacias.ts`, `sunset.ts`), set the eggs in the old
  incubator (`src/view/world/incubator.ts`: dented, rusted, patched with tin and tape and propped on bricks, but bubbling away in both its
  tubes): each egg floats up out of the dragon's bubble, turns to light and comes together again in the pod, as the dragon did when it
  beamed in (`hatch-times.ts`), and three hatchlings break out of their shells. The first quest is won, and the hatchlings play.

Crystal shards (twenty-four: twenty-two in the Depths, and the last two down the Fire Run, as the dragon says once it has the rest) and
healing potions lie about the Depths, picked up by walking over them. A potion drunk is filmed close, cork to last drop (`src/view/drink-shot.ts`). Each shard stands in a tall beam of its own light, and once only a
few are left the beams shine through the walls and those shards beat on the map (`src/hunting.ts`, `src/view/world/beacons.ts`). There are also motes of plasma (ninety-four), which hang
in the air along the way and are gathered by coming near. Twenty of them buy a **plasma nova**: the dragon rears up, wings wide, and
slams down in a ring of light that lights every brazier, burns every vine and puts out every laser rune within seven metres at once,
shielded while it does; then the plasma has to settle for five seconds. Health, fire and stamina are the
three bars: running, rolling and hopping spend stamina, breathing spends fire, and each comes back at rest. The health and fire bars
carry two short extensions, the plasma (tap it for a nova) and the charged blast; the stamina bar ends in the dragon-vision eye.

- **Charged blast**: hold B and the dragon locks on to whatever it is aimed at that it can burn (in the Lair, a pump, a core or the rocket
  before anything else), under a mark as big as its target that boils up with the charge (`src/view/fx/lock.ts`). The
  charge gathers at the dragon's mouth (spending fire as it goes): a white-hot core that swells, a bubble that
  bends the light round a darkened middle and draws in, rings of energy closing on it, sparks and dust pulled in from all round and
  lightning crackling off it, the camera trembling, a flash at full charge; a shock ring races out where it bursts. Let go and a fireball flies there and bursts: it lights,
  burns and puts out whatever is in reach, and blows falling rocks apart. The longer the charge, the wider the burst.
- **Dragon vision**: press V and time slows to a fifth of its speed for two and a half seconds (the edges of the picture go blue and
  every danger near the dragon glows red) (traps, jets, blades, rocks and the collapse all keep the
  world's clock), the Depths turn blue, a ring shows where a hop would land, and a hop becomes a long leap out of the way. It has to rest
  eight seconds after.
- **Skills that grow, and combos**: held after a hop, Space (or the Hop button) flaps to fly, for a second and a half and a second
  more for each flight level (every ten hops, five levels), spending stamina. It starts with one hop and one dash (a roll in the air)
  in each jump, and every eight rolls teaches one more of each (three at most). Each step up is felt: with the dragon on its feet and nothing else going on, the world stops, it
  crouches round the power as the floor splits, is thrown up in it with its wings, its legs or its eyes ablaze, slams down and roars, and a
  card says what it can do now and stays up for six seconds (`src/rules/strength.ts`, `src/view/beast/surge.ts`, `fx/surge.ts`). Three moves or more in one jump (the hop, hops and
  dashes in the air, flying, a blast thrown) make a combo, worth honor. The backpack lists every skill, and where there is no time to
  stop, a toast says when one grows.
- **Hurt slows it down**: the lower its health, the slower it walks and runs (to six tenths of its pace). When its health runs out the
  camera comes in close as it lies down and its eyes close.
- **Secrets**: three weak walls close three nooks. Each is the hall's own rock, stone for stone, with a fault run through it: cracks forking out from
  one weak place, cut deep, light of every colour running along them far down inside, and ivy hanging over its edges
  (`src/view/world/fault.ts`); a charged blast or a
  nova beside one brings it down in a cloud of dust, and its pieces stay: they tumble, knock into each other and are pushed aside as the
  dragon walks through them (`src/view/world/debris.ts`, `tumble.ts`; the picture's alone, never the rules'). Six clue
  scrolls lie about (three in the open, one in each nook), picked up by walking over them.
- **The guided escape**: taking the Heart Egg plays a five-second scene (the rules hold the world still): close on the dragon as the
  shrine shakes, the shrine coming down, the wall onto the Fire Run bursting, a flight down the Fire Run to the way out, then the camera
  pulls back to the dragon. The world stays slowed a few seconds more, and again whenever a danger is upon it; great
  arrows of light on the floor and along the walls run toward the way out (brighter when the dragon has its back to it; `fx/tunnel.ts`), and a flashing card names the next danger and its key (HOP THE CRACK, ROLL THROUGH, GET CLEAR OF THE ROCK).
- **The rock**: the halls are walls of rough split stone and floors of dirt, moss, gravel and half-buried rock. Each was painted by a
  script (kept outside this repository, as the burnt forest's were) from one height map, so its colour, bumps and shape agree, and is
  packed in `src/view/world/data/stone.json` with the way rock breaks and a coarse grid of the heights, which the walls and the ground are
  really bent to (`stone.ts`, `walling.ts`, `relief.ts`). The dragon's feet follow the ground. Boulders, rubble, columns and carved
  things take a plain rock at its true size (`faced.ts`); the Fire Run's heads are one carved solid (`data/head.json`).
  Footsteps sound different on stone, gravel, moss, grass and water, three of each in turn (after sound is turned on); the puddles are
  ragged and shiver, ripple and throw water about when stepped in, more when landed or rolled in, and the dragon leaves wet paw prints for a few steps after. Loose rocks
  lie about and are kicked away with a clack; pebbles skip ahead on stone and gravel.
- **Nova and potions in the escape**: a nova smashes rocks still coming down within its reach and blows away the heaps of fallen
  rock; three more potions lie down the Fire Run (at its start, its middle and near its end).
- **The backpack** folds to one button (I, or a tap), folds itself away after six seconds alone, and opens to show what the dragon carries, the secret walls it has broken and every
  clue it has found. Every bit of honor and $DUN that comes in pops up, rises and fades away.
- **Furniture made in Blender**: the portcullis of heavy forged bars on riveted straps with spiked feet, the shrine gate as a carved
  slab bound with studded iron, the fire pits (a fluted stone column under a thick-rimmed iron bowl of coals), the glyph statues with
  recessed panels and capstones, the egg altars, and curtains of thick twisted vines heavy with leaves (`src/view/world/dress.ts`, the
  model packed in `src/view/world/data/props.json`). They replace the simple shapes once loaded and keep their jobs: the portcullis
  rises, the coals glow, the curtains burn away.
- **The burning forest**: the trees, stumps, boulders and their shards, and the thorns of the opening and the carousel are modelled in
  Blender by a script, with bark, rock and scorched earth textures made in Python (both kept outside this repository), and packed in
  `src/view/opening/data/burnt.json`. Their cracks smoulder in the shader (`burnt.ts`); the portal's flames, the hedge of fire and the
  whirlpool are shaders too (`portal-shader.ts`), kept low enough to look into.
- **Idles that breathe**: over the official sitting loop each dragon draws breath, shifts its weight, looks about (eyes, then head, then
  shoulders), flicks an ear, shuffles its wings, waves its tail and blinks by a clock of its own (`src/view/beast/life.ts`); every joint
  follows through on a spring of its own (`flow.ts`) while its paws stay planted (`plant.ts`); and its antics wind up, overlap and settle
  (`antics.ts`, `bold.ts`). `test/idle.unit.test.ts` fails if anything snaps, freezes or slides.
  Left standing, it also turns on whoever is watching (`src/view/beast/lens.ts`, `chase.ts`, `src/view/lens.ts`): it breathes fire full on
  the camera, which chars, glows in its cracks and burns clean with cinders and smoke; it comes up, puts both paws on the glass, breathes
  on it and licks it; and it hunts its own tail, over one shoulder and then the other, round and back again.
- **Thirteen relics** lie about the Depths, three of them behind cracked walls, each picked up by walking over it (and each flies to
  the backpack, where all thirteen are listed with what they do). Four are the pieces of the **Dragon Flute**: whole, it is played with
  Z (or a tap on it) to call another Pocket Dragon down, grown and a strong flier, never the one being played; it dives in, breathes a
  ring of fire round the dragon that lights, burns, breaks and smashes everything near (falling rocks too), shields it for five seconds,
  and must rest forty seconds after. Three decode, on the round map: the Glyph Lens shows every relic (and points to the nearest), the
  Star Chart the cracked walls, the Echo Shell the potions and scrolls. Three unlock as the dragon comes near what they open: the Ember
  Key lights the Crossing's four braziers, the Root Key burns every vine curtain, the Tide Key lights the crypt's flames and lifts the
  portcullis. Three assist: the Feather Charm (one more air hop, longer flight), the Scale Charm (every hurt halved) and the Heart Charm
  (slow healing while unhurt). Each relic scores seventy-five and brings honor and $DUN. Names, places and effects are drafts.
- **Moments**: the rules hold the world still (and nothing hurts) while the Depths play a short film: all four Crossing braziers
  catching (close on one, a crane over the hall, then down to the shrine gate it wakes), the crypt's flames rising and the portcullis
  lifting, the flute's four pieces wheeling together over the dragon, its writing read aloud as it lights (how to use it), the called
  dragon diving in, each ring of the relic core turning home, and the core bursting open
  (close on the core, then wide as the gate sinks and the bananas pour out). Each is captioned, then the camera
  eases (or cuts) back to the dragon. The ending turns slowly round the incubator as the hatchlings break out, and the card after a run
  adds the relics, clues, secrets, best combo, honor and $DUN.
- **The treasures** (the flute, a relic of carved bone and gold; the lens with a living eye in a globe, the star chart with a dragon
  of stars over it, the shell, the keys, the charms; the shards, cut gems that throw every colour; the hoard) are modelled in Blender by
  scripts kept outside this repository, and packed in `src/view/world/data/treasures.json`; what they are made of is
  `src/view/treasures/looks.ts`. The incubator is packed in `lab.json`.
- **Low life**: as its health runs low its bar and the picture's edges glow, brighter the less there is, its potion lights up with what
  to press, its heart is heard and it says so itself. The eye beside the stamina bar glows whenever dragon vision is ready.
- **The sounds** are made in code (`src/sound/`): the SDK plays only notes and noise, so fire, water, stone and coins are clouds of
  hundreds of tiny grains. `src/page/sounding.ts` plays what goes on for as long as it does: the breath, the charge, embers, bubbling.
- **Never shut in**: if anything comes to stand where the dragon is (a gate, rubble), it is put at the nearest place it can stand, and
  the camera always stays on the dragon's side of every wall and shut gate. The score counts the eggs,
  shards, braziers, stones, runes put out and vines burnt, getting out, and a hatching with the health and the time to spare.

A holographic codex hovers over each glyph statue, turning gold and leafing through its pages once its glyph is read. The dragon's
fire is layered (a white-hot core, the flame, cinders) and whatever it lands on smokes and spits cinders. Beside the dragon's face in
the corner, its **backpack** shows what it carries (eggs, shards, potions, glyphs read, braziers lit), its **honor** counts its good
deeds, and its **$DUN purse** is a tally kept only in the game (no wallet, no chain, nothing to spend or send), with what came in
most recently. The amounts are drafts for the owner.

## The secret above the Depths

The last shard that can be reached before the escape wakes it, in a scene of its own (`src/rules/omen.ts`, `src/view/loft/omen.ts`): shards of
light rise off the dragon, the picture goes to the Crossing's ceiling, where the secret spot pulses with rings and rays of every colour,
and back to the dragon, which says to press Z, or what is still missing first. If the flute or the bananas were wanting, it plays once more
when they are not; and the spot goes on glowing softly until it is opened.

With every shard that can be reached before the escape, all sixteen bananas toasted and the whole flute, the dragon says so, the flute's
button shines brighter than anything else on the screen, and playing it anywhere in the Depths (Z, or a tap) is a scene of its own, filmed
as close as a camera goes: the dragon sits up, the flute floats to its lips by itself on a ribbon of light, and it breathes in, shuts its
eyes and plays, no paws at all: the flute swings in the air as it sways, and notes of light go up out of it, until the stone shudders and its eyes fly open (`src/view/beast/piping.ts`, `fx/piper.ts`, `piper-shot.ts`). Then the ceiling of
the Crossing comes down and long vines in after it (`src/rules/loft.ts`). Climb them (E) to a **sky garden** on a broken tower above the clouds,
where seven gifts wait: a second heart (one more life), star fire (the dragon's fire burns twice as hot), three potions, a well of plasma
and a chest. What is still wanted for it is listed under the quest once the dragon is well on the way.

## The second quest: Defu's Lair

It goes on from the hatching. Once the first quest has been won it can also be started by itself: the card where a dragon is chosen shows
both quests (Q, or a tap), the second with a padlock on it until then.

- **The ship**: while the hatchlings play, Defu's curved ship goes over the savanna, and the dragon says where to go. Follow its trail
  (the hatchlings come too).
- **Defu**: a scene in her tower. She is reading the codex, looks down, sees the dragon has got away and sends her ghosts, her acid
  dragons and her bananas. She is a glamorous villain, dressed for a red carpet and no further: children play this game.
- **The chase** (`src/rules/chase.ts`, `road.ts`, `on-road.ts`; `src/view/road/`): a dusty go-kart coughs up out of the dust, the dragon
  hops in, and it is seventeen hundred metres of canyon road after her ship. It runs on diesel: smoke, tyre tracks, a tank that runs down
  (faster at full throttle) and cans to pick up. The road starts dry and dusty, then goes through **rain, sleet, snow and hail** in an
  order of the run's own, each with its own grip, pace and braking, puddles and ice, and hailstones whose shadows grow before they land.
  Defu drops trails behind her: bananas, banana creatures that hop from side to side, acid, snapping traps, rocks and **surprise boxes**.
  Fire burns the way clear, a hop clears what lies on the ground, a roll throws the kart sideways; boosts, shields, hearts and coins help.
  Knocked out, the dragon starts again where that weather began.
- **Outside**: guards under her spell. Fire shakes it off (a guard sparkles, loops for joy and flies home; nobody is hurt); ghosts can be
  toasted only while they can be seen (dragon vision always finds them), acid dragons spit where the dragon stands. The last of each
  kind drops a key; the riddle stone's four lamps, lit in the right order, give the third. Three keys open her door.
- **The Lair from outside**: its front is one hoard of ancient gems, cut as brilliants and set edge to edge (`src/view/world/ancient.ts`), with
  black hills all round (`hills.ts`). On great screens inside, Defu says her mantra over and over (`screens.ts`, `src/script/mantra.ts`).
- **Up through the tower** (`src/rules/lair.ts`, `riddles.ts`, `guards.ts`; `src/view/lair/`): three wide floors round a shaft
  with one enormous rocket in it, thirty metres from its bells on the bottom floor to its nose under the
  roof. The engine floor's tablet asks two of five riddles, each with three stones to choose from. Fat fuel hoses
  run across that floor and must be hopped (`src/rules/hoses.ts`). On the loading floor three pumps push
  stolen eggs up into the rocket, and her guards mind them: burn all three out. On the top floor three power cores hold the rocket's
  shield up while Defu fights back from her balcony (`defu.ts`): a red line from her eyes that follows, stops and burns (roll through it)
  and a stamp that sends a ring over the floor (hop it).
- **The rocket**: the roof folds open as it gets ready to go. Break the cores (each holds the launch back) and crack it open. Too slow, or
  knocked out, and it goes up through the roof into the sun; she has three. The third one gone, Defu has won.
- **If Defu wins** (`src/view/lost/`, `src/view/glitchy/`): the last rocket flies at the sun with every egg in it. In its belly three of
  them hatch. Glitchy, the baby dragon of this series' other game, comes together out of nothing, gathers the three up and gets them out as
  it burns; the blast knocks him out cold, and he drifts, the little ones hanging on to him, down into the two hands of a man in a suit of
  tiny plates, who holds them all, very gently. He says nothing and is not named. Then the player is back among the dragons, told how it
  went and what they scored, with both quests open. E cuts the film short.
- **The end** (`src/view/lair/ending.ts`, `giant.ts`, `rescue.ts`; `src/view/elder/`): the eggs burst out, hatch, and their lights run
  together into one **ancient dragon**, eight metres high, older than the stars: a broken horn, a beard, moss, gold rings, and the eggs'
  neon still glowing in the cracks of its hide. It roars at Defu; she is frightened, scrambles into a chariot let down on chains out
  of the night (`chariot.ts`), and is carried off over the wall, everything she had on her falling as she goes.
- **After the end** (`src/encore.ts`, `src/page/after.ts`, `credits.ts`): the run is over, scored and sent, and the player stays, by the
  same rules, for as long as they like, while the credits and what they did go up beside the picture. Nothing there is recorded, and
  nothing can hurt or be lost. The ancient one bows when the little one comes up, takes it up on its brow, or up its back by the tail (E),
  walks and burns where it is told, laughs when it hops, and flies it home over the land to the last title (Space); and Defu's codex, mirror, rocket plans, sack of $DUN and teddy are there to be found.
  "Choose a new dragon" goes back to the carousel, "Play again" starts another run with the same one.

## The coloured stones

Once the loading floor's guards are free and its pumps are out, three rough geodes come up through the floor, orange, blue and violet, each
with its own shape cut as a gem in its side (heart, moon, star), and over the shaft a picture of the order they are wanted in. Walk into one
to push it: they roll, shove and slide round each other, and can never be got stuck (`src/rules/stones.ts`; `test/stones.unit.test.ts` leaves
them in every corner and gets them home). Each settles in the socket of its own shape. All three home, they crack open and three more baby
dragons hatch and follow; only then does the lift go up.

## Cards, the final score and the leaderboard

- **A card for everything worth bragging about** (`src/card/`, `src/script/cards.ts`): every milestone, every step up of every skill, the
  whole flute, the first full bar of plasma, every secret, the go-kart's time, and three at the end (the rocket stopped, Defu beaten, the
  ancient dragon). Each quest finished gives the grandest, a great card with its own burst of light; the second quest's hangs in the credits
  and on the last title. A card shows the player's own dragon in its own outfit, how the run stood and where to play. On every
  back is Defu's own dragon heart medallion on dragon scales (`back.ts`), a picture taken of the very pendant she wears.
- **Every card comes up as it is won** (`src/page/dealing.ts`, `examine.ts`), in every run it is won in: its medal flies, the run stops, the
  card whirls in to be turned over, and beside it are "Share this card" and "Save the picture" (`share.ts`, which says how to do it by hand
  where the frame forbids it), then "Keep playing". Several come one after another, or are all put by at once. None comes in a scene, the
  escape, the drive or the rocket's floor, nor until a hop has landed: it waits, and one won as a run ends comes up on the last screen or
  over the carousel. For its first moment no key puts it down, for the player is in the middle of something. A tick box on the card turns
  this off, and is remembered. One of each is kept in the backpack: the best of the times and the finishes, and the last one won of the rest.
- **Every card is registered** (`src/card/seal/`, `src/page/register.ts`): in fine print right under its picture stand when it was won, a number for
  the player and one for the run, the kind of device, and which copy it is; then a code, and the same code as two rows of small bars. The code
  holds all of that and how the run stood (score, honor, $DUN, eggs, shards, time, final score), scrambled and closed with a check. Every copy
  saved or sent gets a new one, so no two pictures are the same. **Check a card**, on the leaderboard, reads the bars off a saved picture (it still
  can after a messenger has squeezed it to half its size) or takes the code typed in, and says what was true: a card with its score painted over
  gives the real one, and one wrong bit is refused. What it is not: a lock. The page draws the seal, so whoever reads the page's code can learn to
  make one, and nothing of worth may hang on a card. The run's number comes from its seed, which is in the record the platform replays, so there a
  card can be checked against the run itself. It is about nobody: the player's number is drawn at random on the first visit and kept with
  their progress, and the device is only `computer`, `phone` or `tablet`.
- **The final score** (`src/page/grade.ts`) is out of ten thousand: thirty parts in a hundred for how far through the two quests the dragon
  got, twenty for speed, twenty for what it found, fifteen for milestones and fifteen for the health it had left. It gives a rank (S, Ancient
  Legend, down to E, Little Spark) and has a card of its own, held up last; the backpack keeps the best. It is the page's own sum: the
  platform reads the score, which a replay checks.
- **The leaderboard** (`src/page/board.ts`, `runs.ts`) opens from the carousel and the credits: the final score with its rank and its five
  marks, then the score, each quest's time, the go-kart's, things found, $DUN and milestones. They are the player's own runs: the best
  hundred of the last twelve months, thirty-five letters to a run, so under four thousand in all of the sixty-four thousand a game may
  save. The best five on every board are always among them. The platform's own board ranks every player.

## Lost on the way out

With its back to the way out the page says so. **Dragon vision** (V) turns the dragon to face it, and the **flute** (Z) calls a friend that
takes the dragon in its claws, flies it over the next few traps and sets it down on good floor (`src/rules/carry.ts`).

## Looking closely

Whatever the dragon picks up (a relic, a key, an egg, a gift, the satchel, the first shard and the first potion) is **held up close**, the
run waiting behind it: drag it (or use the arrows) to turn it, scroll or pinch to look nearer, and stash it in the backpack (E, Enter, or
the button), which it flies into. The backpack's list opens the same view again. It never comes up in the escape or on the road, and a tick
box turns it off. `src/page/examine.ts`, `turning.ts`, `finds.ts`; the little stage it stands on is `src/view/close-up/`.

## Controls

|                                          | Keyboard                                        | Touch screen       | Controller              |
| ---------------------------------------- | ----------------------------------------------- | ------------------ | ----------------------- |
| Walk                                     | Arrows or WASD (the way the camera looks is up) | Drag anywhere      | Left stick or the cross |
| Run on all fours                         | Shift, held                                     | Drag further       | LB, held                |
| Breathe fire                             | F or J, held                                    | Fire button, held  | RT, held                |
| Hop (held, fly)                          | Space                                           | Hop button         | A                       |
| Roll                                     | C or K                                          | Roll button        | B                       |
| Charged blast (hold, let go to throw)    | B, held                                         | Blast button, held | LT, held                |
| Dragon vision                            | V                                               | Tap the eye        | Y                       |
| Plasma nova                              | X or L                                          | Tap the plasma bar | RB                      |
| Reach (egg, rune stone, nest, incubator) | E                                               | Tap the screen     | X                       |
| Open or fold the backpack                | I                                               | Tap Backpack       | Left stick, pressed     |
| Drink a potion                           | Q                                               | Tap the flask      | View                    |
| Play the Dragon Flute (once whole)       | Z                                               | Tap the flute      | Right stick, pressed    |
| Steer the kart; faster, brake            | Left and right; up, down                        | Drag anywhere      | The stick               |
| Full throttle (burns diesel)             | Shift, held                                     | Drag further       | LB, held                |
| Turn a find held up; nearer              | Arrows; + and -                                 | Drag; pinch        | The stick               |
| Swap the quest (at the carousel)         | Q                                               | Tap its card       | View                    |
| Start, pause                             | Enter, P                                        | Tap to start       | A or Start; Start       |

**Controllers and joysticks** (`src/page/controller.ts`, `pads.ts`): any the browser tells of, plugged in or wireless, on a computer or a phone.
The table has an Xbox controller's names; a PlayStation or a Nintendo one's buttons are the ones in the same places, and everything the dragon
says, every prompt and every card names the buttons of the one in hand (`src/in-hand.ts`), until a key or a finger is used again. A joystick's
trigger breathes fire, its next buttons hop, reach, roll and blast, its hat steers as its stick does, and one with no button for running runs
when pushed right over. Out of a run the stick is the arrows, A goes on and B goes back, so the carousel, a card held up, the leaderboard and
the credits need nothing else. On a phone the thumb's ring and buttons leave the picture while a controller is in hand, and pausing says what
every button does.

A controller has no pointer, so a highlight goes from button to button for it (`src/page/picker.ts`): LB and RB carry it over whatever is open (a card's Share and Save, the album, the leaderboard, the first screen, the pause) and A presses it. While the backpack is open in a run the cross, or a joystick's hat, picks from it and the stick still walks. It never lands on anything hidden from the player.

The buttons under the screen do the same for a mouse or a keyboard's Tab. On a touch screen a thumb pad appears wherever the thumb lands
(a faint one waits low on the left until the first drag), its knob following the drag and its ring trailing a long one, and a finger on
the screen never scrolls or zooms the page. The thumb is heard on the whole stage (`src/page/thumb.ts`) and the screen is set above the world
in `styles.css`: Safari, and so every browser on an iPhone, lays a three-dimensional canvas over the plain one that follows it, and a screen
that listened for itself was never touched there. The line of readouts gives way there: the score sits with the honor and $DUN under the
backpack, which moves to the top right, and the action buttons show only while a run is played.

## Layout of the source

- `src/rules/`: the rules, pure, seeded and whole-number only (positions in millimetres, sixteen headings, boxes for walls). `level.ts`
  is the quest's floor plan and furniture; `hazards.ts` the traps' rhythms, shared with the picture; `fire.ts`, `harm.ts` (with the
  eggs' extra harm), `act.ts`, `escape.ts`, `move.ts` and `tick.ts` play it forward; `relics.ts` and `flute.ts` the thirteen relics and
  the flute's call, `moments.ts` the moments the world holds still for; `quests.ts` where a run of each quest begins, `places.ts` the
  floor plans of the garden and the Lair, `loft.ts`, `chase.ts`, `road.ts`, `on-road.ts`, `lair.ts`, `guards.ts`, `riddles.ts` and
  `defu.ts` the garden and the second quest; `moves.ts` how a record is packed; `milestones.ts` and `score.ts` judge it; `index.ts`
  is the verifier.
- `src/session.ts`: one run, its inputs recorded as the rules accept them. `src/sample-run.ts`: a legal run the verifier is shown with.
- `src/page/`: the page's parts: controls, buttons, the player's hands (`hands.ts`), the run as the page plays it, the news of what
  happened, the quest tracker, the readouts, the backpack and purse (`pack.ts`), the round map, the badges, the carousel's card
  (`lobby.ts`) and the choosing (`chooser.ts`), joining the platform (`connect.ts`) and the guard (`guard.ts`, below).
  `src/script/` holds every word the game says, once (`second.ts` the garden's and the second quest's, `finds.ts` what is written beside
  a find). The second quest's own parts: `second-quest.ts` (tracker and arrow), `gauges.ts` (diesel, speed, weather, the launch),
  `second-news.ts`, `sounding-second.ts` (engine, weather, rocket), `talk/second.ts` and `talk/faces.ts`.
  `keeping.ts` holds what the platform is asked to remember. All of it, and the badge count, is the player's: `connect.ts` asks for it
  again at each `player.changed` and puts it in place of what is held, so nothing of one player's is saved for another.
- `src/view/`: the 3D view (three.js). `dragons/` holds the official models (`data/`, one file each, and the official clips),
  the catalogue of names, blurbs and stats, the rig's map and loading. `beast/` makes a dragon from a model (`rig.ts`), its outfits
  (`outfit.ts`, `wardrobe.ts`, `jewellery.ts`, with cloth cut from its own skin in `cloth.ts`), the hologram (`holo.ts`), and how it
  moves: a pose as plain numbers (`stance.ts`) from the gaits on all fours (`gait.ts`) and the actions (`acts.ts`), laid on the bones
  with two-bone reaching for the paws (`pose.ts`, `ik.ts`), the official clips and blink over it (`clips.ts`), and its weight and
  breath (`weight.ts`). `cast/` moves the dragons of the opening and the carousel; `opening/` is the burning forest, the plan of the
  race and the portal; `lobby/` the carousel; `scenes.ts` plays them. `world/` builds the Depths (halls and vaults, furniture, shrine,
  gates, the Fire Run, torches, greenery, the codex, the collapse, the tremor, the savanna and the incubator) and animates them; `fx/`
  holds the glows, flying sparks, light shafts, the beam-in, the plasma, the called dragon (`helper.ts`) and the flute coming together
  (`flute.ts`); `world/relics.ts` the relics where they lie and `moments.ts` the moments' films; `hero.ts`, `bubble.ts`, `hatch.ts`, `camera.ts`,
  `shots.ts`, `lights.ts`, `framing.ts`, `portrait.ts` and `view.ts` join them. `road/` is the kart, its tracks, the canyon and the
  weather; `lair/` the ship, the grounds, the tower's floors, the rocket, the guards and Defu (`queen/`); `loft/` the ceiling, the vines
  and the garden; `away.ts` draws whichever of them the dragon is in, in place of the Depths. The camera swings aside for want of room
  behind the dragon and never comes inside it (`camera-room.ts`). `mend.ts` mends the picture before its glow is spread: a phone's graphics chip
  now and then works out a point that is no number at all, and the glow would smear that one point over the whole screen, which went black (or let
  the page show through) for as long as it was there. No shader here raises a number that could be under nothing to a power, which makes them
  (`test/mend.unit.test.ts` reads every shader for it). `src/screen/` has the flat map (where there is no WebGL 2) and the card after a run.
- `milestone-art/`: one drawing for each milestone, named for its id, ready for the staff page's "Define many milestones" (choose all the files
  in the folder at once). The dragons, the kart, the stones and the crystals are the game's own models, photographed and traced into flat shapes;
  the eggs, flames, runes and frames are drawn. The frame is the metal the badge is struck in (`src/page/badges.ts`). A drawing is written to the
  chain once and cannot be changed after, so look at every one before signing. `assets/`: the cover and the third-party notices.

The frame forbids loading files, so nothing is fetched: the models ride inside the script, their textures are decoded from data
addresses, and sounds and the opening's title (page text, styled in `opening.css`) are made in code or by the page.

## The dragons' models

Pocket Dragons' official 3D models (one glTF file for each dragon, all on one shared rig with thirteen official clips), packed for the
browser with glTF-Transform and meshoptimizer: animations and shape keys set aside, the mesh simplified (the hero's to forty per cent,
the rest further), quantized, and textures re-encoded small; then written as base64 with their materials into
`src/view/dragons/data/`. The rig's controllers hang loose in the file, so the limbs and head are hung from the body when read, and the
official clips are rebaked once, offline, for that hanging (`clips.json`). The lids close by the official blink's own turn and slide.
To remake them: pack each file again with the same steps and replace its data file. The source files stay with Pocket Dragons' kit;
they are not in this repository.

## Defu's model

Her body, skin map and rig begin from MakeHuman's base (CC0), shaped, painted and dressed by scripts kept outside this repository; her
hair, eyes, jewellery and movement are this game's own (`src/view/lair/queen/`). The kart, the ship, the rocket's fittings, the keys and
the garden's gifts are modelled in Blender by scripts, and packed in `src/view/world/data/lab.json` (the plasma well, with its three little
dragons, in `well.json`; the healing potion in `flask.json`; the coloured stones in `stones.json`).

## Glitchy, and the man's hands

Glitchy is this game's own model, of the owner's own character, and has no part of any Pocket Dragons model in it (only the size and the
setting of its eyes were measured against theirs, so that they look right side by side). It was sculpted the way the ancient dragon was, and
is packed in `src/view/glitchy/data/glitchy.json`. The man's hands are the MakeHuman community's (CC0), as is the skin his begins from;
the suit is worked out in a shader (`src/view/lost/suit.ts`).

## The ancient dragon, and everything else that is modelled

The ancient dragon is this game's own, and begins from no other model. It was sculpted as one signed distance field (its body, scales,
wrinkles, scars and broken horn as arithmetic), meshed, taken down to twenty-two thousand triangles, and its colour, bumps, shine and glow
worked out again from the field for every texel; then given bones, wings, claws, hair and rings, and packed in
`src/view/elder/data/elder.json`.

The rest of the world was modelled with Blender by scripts, a detailed shape baked down to a light one, and packed as geometry with WebP
pictures in `src/view/world/data/`: `works.json` (the Lair and the rocket), `yard.json` (outside it), `road.json` (the canyon), `nature.json`
(trees and vines), `cave.json` (the ceiling, broken by a simulation of real weights), `eggs.json`, `nest.json`,
`hoard.json`, `drops.json` (what Defu drops), `billows.json` (fire and smoke solved in three dimensions) and `char.json` (the burnt lens).
The scripts are kept outside this repository.

## How runs are checked

The platform replays a submitted run with `src/replay.ts` (the rules and the sample run, built into `verifier.js`, whose SHA-256 the
manifest pins). Every input names its tick; the rules play the world forward to it and apply it. A run that ends by itself (the eggs
are saved, the dragon faints, time runs out) is closed with an `end` on that very tick, so a replay reaches the same ending.

The platform takes a record of at most 64 KB, and both quests played through are two thousand moves or more, which written one input to
a move came to over 90 KB. So a record holds them packed (`src/rules/moves.ts`): each `moves` input is a line of text, some three letters
a move, and the same run is under 7 KB. A run that somehow filled a record (some fifteen thousand moves) is closed there and still sent.

## Milestones (40)

First flame, first shard, first plasma, first rune, first brazier, light the way (the Crossing's four braziers), ring of light (the
Crossing's eight motes of plasma), tuck and roll, laser dodger (roll through a firing beam), runes gone dark (all six), the violet egg,
vine burner (all three curtains), crypt lit, the cyan egg, rune scholar (all three stones), a dozen shards, well stocked (both potions),
plasma trail (forty motes), nova blast (three things alight with one nova), double nova, fire breather (ten seconds of fire), the shrine
opens, the Heart Egg, every shard, hopper (over a molten crack), blade roll (under a blade), plasma hoard (seventy-five motes), escaped,
outran it (never caught by the collapse), sure-footed (never on the molten floor), untouched (no hit in the escape), hale and hearty (out
with most of its health), hatched, tough little dragon (no potion before the hatching), swift (hatched within eight minutes), the sky
garden, into the second quest, diesel dragon (the kart driven all the way), every egg saved (the rocket cracked) and not one rocket (the
first one cracked before it could fly). Each is decided by the run's state alone and earned by its own event
(`src/rules/milestones.ts`, `configs/games/pocket-dragon-adventures.ts`).

## Fairness

Bots play through the session as a player would (`test/support/bot.ts`, `plan.ts`, `escape-bot.ts`): a careful plan that takes
everything, a quick plan that rolls through the live beams, and a whole plan. Between them they earn every milestone; each of their runs
replays to exactly what it earned, in a record a tenth the size the platform allows; all of them play on through the second quest
(`chase-bot.ts`, `lair-bot.ts`) and save every egg, on every road they are given. The whole plan climbs to the sky garden, walks
the Crossing's ring of plasma and lets loose a nova in the crypt (lighting its three braziers at once) and another in the shrine; it
picks up the ten relics not behind cracked walls (the whole flute among them), takes the satchel of $DUN and plays the flute in the
escape. Every plan breathes fire at the banana bunch while it swarms (`test/support/banana-bot.ts`), and all of them send all sixteen
flying.

**The guard.** The page carries a few "code only" quests that no player can see (hidden from the screen, from screen readers and from
the Tab key). Something that reads the page's code instead of playing may take one: typing one of their codes (in their box or
anywhere) or pressing their Claim shuts that session out: the run stops, nothing more is earned, no run is sent, and the status line
says why. It only works in the page; the verifier judges every run sent on its own.

## Tests

`pnpm test:coverage`: the rules (inputs and refusals, the floor plan, fire, the traps, the escape, the charged blast, dragon vision, the
skills, the slowing, the secrets, the escape's guide and opening scene, the milestones and score), that the dragon is never shut in (a flood fill of every gate state and long runs of wild
inputs through every phase) and that the camera never ends up behind a wall or a gate, the
session, the packed moves and the sample run, the road, the kart and its weather, the Lair's guards, riddles, floors and rocket, the
secret garden, the bots, the page's parts in jsdom (controls, buttons, readouts, quest tracker, news, maps, badges, the screen
without WebGL, the opening's timing and skipping, the carousel's card, the choosing, the backpack, holding a find up, both quests from end to end, the guard), the 3D view with a
stand-in renderer (the opening, the carousel, both quests frame by frame, plasma and a nova, every find close up), every official model, the rig, the clips
and blink, the outfits and their cloth, every pose, weight and breath, the cast, the codex and the tremor, the rock and
its faults, the reading and the fright, the beacons, Blinky's charge, the cracked screen and the glass, the relic core's timetable, the
snare and the holes in the floor, the incubator and its bubbles, the sounds that go on, the low-life warning, the dragon's words and
remarks, what keeps a slow machine quick, the secret waking, a broken wall's pieces pushed about, the liquid buttons, a skill growing, the flute played close up, the ending and what comes after it, the film for when Defu wins, the shards still to be found, the
credits, the hoses and the friend that carries, the coloured stones, the cards, the final score and the leaderboard, the milestone drawings
through the platform's own checker, and the bundled page against a simulated platform.

## Dependency

three.js 0.187.0 (MIT), bundled for the 3D view; its licence is in `assets/third-party-notices.txt`.

## Credits

Pocket Dragons community project. Not an official Pocket Dragons product. Pocket Dragons artwork, used under the Pocket Dragons Community
Noncommercial Asset Licence. Creator Kit and terms: <https://pocketdragons.io/creator-kit>. Blinky and Pinky are by Godwin
([@plooshGWIN](https://x.com/plooshGWIN)).

That covers every dragon in the opening, the carousel and the Depths, and the hatchlings. The models and artwork are all rights reserved by
Pocket Dragons and are not covered by this repository's software licence; which files of the kit they came from, with the notices to keep,
is in `assets/third-party-notices.txt`. The credit is given on the carousel, on every card, in the credits after the end
(`src/script/kit.ts`) and in the game's description. The owner, who is part of the Pocket Dragons community, has their
go-ahead to make this game. It stays free and noncommercial, as the kit asks: anything that earns money would need their permission.

The level, the outfits, the opening and carousel, their words, the stats, the milestones and their drawings are a draft for the owner. Defu, her Lair, her rocket, the ancient dragon at the end and this model of Glitchy are this game's own; the ghost and acid
dragons and the hatchlings are Pocket Dragons' models.

Defu's body, and the hands that catch Glitchy, begin from the MakeHuman community's base mesh, skins and rig (<https://static.makehumancommunity.org>), as packed by
humanforge; both give them freely (CC0).

## Ownership

Platform games team.
