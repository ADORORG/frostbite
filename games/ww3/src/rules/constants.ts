// Everything the rules measure, in whole numbers. A place is in millimetres on the ring's floor (x across, z toward the hard camera), a
// time is in ticks (thirty a second). Nothing here is a float, so every engine plays a run out the same way.
export const gameId = "ww3";
export const verifierId = "ww3";
export const verifierVersion = 1;
export const ticksPerSecond = 30;

// The longest a run may last (six hours: forty minutes for each of the nine Genesis Manias a Road can go on through, with time to read
// every card), and so a bound on the work one replay does.
export const maxTicks = 648_000;

// The ring: ropes at ±ropes on both axes, corner posts at the four corners, and a wrestler is a circle `body` wide. Nobody stands
// closer to the ropes than `inside`.
export const ropes = 3_000;
export const body = 300;
export const inside = ropes - body;

// How far an attack reaches, centre to centre.
export const strikeReach = 950;
export const grabReach = 800;
export const groundReach = 950;
export const runReach = 1_150;
// How close to a corner post, a ladder or a cage door counts as being at it.
export const postReach = 750;
export const ladderReach = 650;
export const doorReach = 700;
// Pins count only this close to the centre in an Iron-Node match (the ring's middle, away from the ropes and corners).
export const ironCentre = 2_100;
// Within this of a rope, a hold can be broken by reaching it.
export const ropeReach = 420;

// Whole-number meters, all 0 to 1000.
export const fullHealth = 1_000;
export const fullStamina = 1_000;
export const fullMomentum = 1_000;
export const tiredStamina = 150;

// Ticks: a pin counts one every `countTicks`; three is a fall. Holding a direction this long starts a run.
export const countTicks = 30;
export const runAfter = 10;
export const risingTicks = 18;
export const tieUpTicks = 12;
export const tauntTicks = 36;
export const climbTicks = 24;
export const ladderClimbTicks = 150;
export const doorTicks = 120;
export const holdLimit = 165;
export const comboWindow = 26;
export const bufferTicks = 6;

// A match lasts at most this long (three minutes) unless its stipulation says otherwise.
export const matchLimit = 5_400;
export const ironLimit = 3_600;
// Gwei ropes charge every `gweiEvery` ticks after `gweiFrom`.
export const gweiFrom = 900;
export const gweiEvery = 600;

// The stick: eight directions, then "none".
export const noStick = 8;
// Buttons: strike, grapple, special.
export const strikeButton = 0;
export const grappleButton = 1;
export const specialButton = 2;
