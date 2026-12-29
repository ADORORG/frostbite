// Everything the rules measure, in whole numbers: a place is in millimetres on the floor plan (x to the east, z to the south), a time is
// in ticks (thirty a second), and the dragon's health, stamina and fire are each out of a thousand. Nothing here is a fraction, so every
// engine plays a run out the same way.
export const gameId = "pocket-dragon-adventures";
export const verifierId = "pocket-dragon-adventures";
export const verifierVersion = 1;

export const ticksPerSecond = 30;
// The tick of the shrine seal's moment the gate opens on (see moments.ts).
export const gateOpensAt = 150;
// How near the shrine gate the dragon comes, the shrine ready, for its seal to burn open.
export const sealReach = 6_500;
// The longest a run may last (thirty-five minutes, for both quests), and so a bound on the work one replay does; and the twelve the first
// quest is scored against.
export const maxTicks = 63_000;
export const parTicks = 21_600;

// The dragon: how wide it is, and how far it goes in a tick walking, running and rolling.
export const bodyRadius = 300;
export const walkStep = 93;
export const runStep = 180;
export const rollStep = 200;
export const rollTicks = 12;
// A roll keeps the dragon safe from beams, jets and blades for all but its last two ticks, and must cool for a moment after.
export const rollSafeTicks = 10;
export const rollRest = 8;
export const hopTicks = 16;

// Health, stamina and fire, each out of `full`.
export const full = 1000;
export const runCost = 6;
export const rollCost = 250;
export const hopCost = 120;
export const staminaBack = 4;
export const fireCost = 7;
export const fireBack = 5;
// How long fire waits after a breath before it starts to come back.
export const fireRest = 15;
export const potionHeals = 400;
export const startPotions = 1;

// What hurts, and how much. A hit leaves the dragon safe from the next for `hurtTicks`.
export const laserHurt = 220;
export const jetHurt = 190;
export const bladeHurt = 210;
export const rockHurt = 150;
export const collapseHurt = 300;
export const lavaHurt = 60;
// Falling where the floor has gone: how much it hurts, and how long before the dragon has clawed its way out.
// The sanctum's snare, on the world's clock: how long after the egg is lifted the gate starts to come down, how long it takes, and how low
// (out of a thousand) it must be before nothing gets under it.
export const snareDelay = 24;
export const snareFall = 270;
export const snareShut = 230;
export const pitHurt = 170;
export const fallTicks = 34;
export const hurtTicks = 30;
// Molten floor burns every `lavaEvery` ticks the dragon stands on it.
export const lavaEvery = 10;

// Fire: how far it reaches, how wide its cone is (the cosine of its half-angle, out of a thousand), and how many ticks of fire each
// kind of thing needs.
export const fireReach = 3_200;
export const fireCone = 819;
export const braziersNeed = 20;
export const vinesNeed = 30;
export const trapsNeed = 25;

// How near the dragon must be to reach for a thing, to pick up a shard or a potion, and to reach into the shrine's nest.
export const actReach = 1_400;
export const pickReach = 700;
// The sky garden's gifts wait on stones, and are taken from beside them.
export const giftReach = 1_150;
export const nestReach = 2_200;
export const incubatorReach = 2_400;

// The collapse: how fast it comes (millimetres a tick), how far it shoves the dragon on when it catches it, how often a rock falls and
// how long its shadow shows before it lands.
export const collapseStep = 73;
export const collapseShove = 2_500;
export const rockEvery = 36;
export const rockWarning = 24;
export const rockReach = 800;
// How long the eggs take to hatch, from the moment they go into the incubator.
export const hatchTicks = 255;

export const eggCount = 3;
export const shardCount = 24;

// Plasma, the little motes of light laid along the Depths: how near one must come to be gathered; and the supercharged move it pays for,
// the plasma nova: what it costs, how long it lasts (ticks), when in it the slam lands (ticks left), how far its blast reaches
// (millimetres), how long it shields the dragon after, and the rest before another.
export const plasmaReach = 800;
export const novaCost = 20;
export const novaTicks = 42;
export const novaSlam = 19;
export const novaReach = 7_000;
export const novaGuard = 30;
export const novaRestTicks = 150;
// How much plasma the hoard milestone asks for.
export const hoardCount = 75;
// How many ticks of fire the fire-breather milestone asks for (ten seconds), and the health a healthy escape keeps.
export const breathCount = 300;
export const healthyOut = 800;

// The dragon slows as it tires of hurt: at no health it goes at `slowFloor` thousandths of its pace (walking and running, not rolling).
export const slowFloor = 600;

// The charged blast: the fire needed to start charging, the fire each tick of charge spends, the ticks to a full charge and the least
// charge that throws a bolt; how far the dragon locks on (and the cone it locks on in, as a cosine out of a thousand), how fast the bolt
// flies (millimetres a tick), and how far its burst reaches, from the least charge to a full one.
export const blastFire = 150;
export const blastCost = 8;
export const blastFull = 45;
export const blastLeast = 6;
export const blastReach = 9_000;
// The dragon has to aim: only what it faces is locked on to (a cone of about twenty-eight degrees to either side; wider for big things).
export const blastCone = 880;
export const boltStep = 450;
export const blastNear = 700;
export const blastFar = 2_600;
// Where a bolt with nothing locked flies: this far ahead.
export const blastAhead = 4_000;

// Dragon vision: the world (the traps, the rocks, the collapse) runs at half speed for a while, and a hop becomes a long leap. It lasts
// `visionTicks`, longer by `visionGain` for each time it has been used (up to `visionLevels` times), and rests for `visionRest` after.
export const visionTicks = 75;
export const visionGain = 15;
export const visionLevels = 5;
export const visionRest = 240;
export const leapStep = 150;

// Skills that grow with use: every `hopsPerLevel` hops the dragon flies `flightGain` ticks longer on each hop (up to `flightLevels`);
// it starts with one hop in the air, and every `rollsPerAirHop` rolls it learns one more (up to `airHopsMost`).
export const hopsPerLevel = 10;
export const flightGain = 4;
export const flightLevels = 5;
export const rollsPerAirHop = 8;
export const airHopsMost = 3;

// Flying: held after a hop, the dragon flaps to stay up, spending `flyCost` stamina a tick, for up to `flyBase` ticks and `flyPerLevel`
// more for each level of its flight skill. Air dashes: a roll in the air, one a jump to start with and one more for every
// `rollsPerDash` rolls (up to `dashesMost`). A combo is `comboAt` or more moves in one jump (the hop, hops and dashes in the air, the
// flight, a blast thrown).
// Held to run as it flies, it goes at `flyStep` a tick, faster than it can on the ground.
export const flyStep = 265;
export const flyBase = 45;
export const flyPerLevel = 30;
export const flyCost = 5;
export const rollsPerDash = 8;
export const dashesMost = 3;
export const comboAt = 3;
// In dragon vision the world runs one tick in every `visionEvery` (a fifth of its speed).
export const visionEvery = 5;

// The escape's opening scene: for its first five seconds the Depths hold still while the camera shows them coming down, and the dragon
// with them.
export const escapeScene = 150;

// The vines up to the sky garden: the tick of the climb at which the dragon is no longer below but above (or the other way about). And
// how much plasma a well of it holds.
export const climbTurn = 45;
export const wellPlasma = 20;

// Once the eggs have hatched: how long before Defu's ship comes over, and how long it is in the sky; and how near the trail's end counts.
export const shipAfter = 150;
export const shipTicks = 270;
export const trailReach = 1_700;

// Defu's guards. The fire it takes to toast each (a banana goes at a touch). A ghost dragon drifts in, there for a while and faded for a
// while, when no fire finds it (unless dragon vision does); an acid dragon keeps its distance and spits, its glob landing where the dragon
// was and lying there smoking.
export const ghostNeed = 40;
export const acidNeed = 48;
export const ghostStep = 62;
export const acidStep = 48;
export const dashStep = 84;
export const ghostThere = 130;
export const ghostEvery = 190;
export const nipReach = 750;
export const ghostNip = 70;
export const bananaNip = 40;
export const nipRest = 80;
export const spitEvery = 130;
export const spitFlight = 30;
export const poolTicks = 75;
export const poolReach = 850;
export const spitHurt = 90;
export const poolHurt = 45;
export const poolEvery = 18;
// The riddles: the fire a lamp takes, and what a wrong answer costs.
export const lampNeed = 20;
export const wrongHurt = 80;

// Defu's Lair. How long her rocket takes to fill (two minutes of the world's clock), how much longer for each power core broken, and how
// many rockets she has. The fire each core needs, and the rocket once its shield is down, and how much of that a burst does (the charged
// blast, the nova, the flute's helper).
export const launchTicks = 3_600;
export const coreDelay = 300;
export const rocketsMost = 3;
export const coresNeed = 150;
export const pumpsNeed = 110;
export const hatchNeed = 120;
export const burstHeat = 45;
// Her eyes' beam: how long its line follows the dragon, how long it glows in all before it burns, and how long it burns; how wide it is
// either side; what it does; and how long her eyes rest, less with each core broken.
export const laserTrack = 24;
export const laserGlow = 44;
export const laserBurn = 16;
export const laserWide = 450;
export const lairLaserHurt = 170;
export const laserRests: readonly number[] = [110, 90, 72, 60];
// Her stamp: how long her foot is up, how fast the ring runs out and how far, how wide it is either way, what it does, and the rest between.
export const waveWarn = 26;
export const waveStep = 185;
export const waveFar = 34_000;
export const waveWide = 280;
export const waveHurt = 120;
export const waveRests: readonly number[] = [230, 200, 170, 150];
