import { inScene } from "./guide.ts";
import { sealReach } from "./constants.ts";
import { at, within } from "./geometry.ts";
import { crossingBraziers, cryptBraziers, shrineGate } from "./level.ts";
import { omenDue, omenSeen } from "./omen.ts";
import { fluteWhole } from "./relics.ts";
import { countOf } from "./state.ts";
import type { PlayState } from "./types.ts";
import { grownSkill, skillsOf } from "./strength.ts";
import { shrineReady } from "./world.ts";

// The moments the Depths stop for, each played once (but the flute's call, every time): all four Crossing braziers burning; the crypt's
// three flames lit and the portcullis lifting; the flute made whole, and then what is written along it read; another dragon answering the flute; and the shrine's seal burning
// open as the dragon comes near the gate with the shrine ready (the gate opens three quarters of the way in, and the banana bunch pours out).
// Two more are begun by the dragon's own reach (`act.ts`): a rune stone read through its own eyes, one for each stone and as long as its
// words take a nine-year-old, and then for as long as the player likes (within reason); a clue scroll read the same way as it is picked
// up; and the Depths shaking as each of the two wandering eggs is lifted, the second worse than the first, while the dragon says what it
// means. After each of those the Depths show the gate's relic core, far off, as another of its rings grinds round into place. While one plays, the world and the dragon hold still and nothing hurts, as in the escape's opening scene, so the page can
// show it. And each time one of the dragon's skills grows (`strength.ts`) the power goes through it. Those the dragon begins, and that one, may be cut short by reaching.
export type Moment =
  | "none"
  | "fires"
  | "gate"
  | "flute"
  | "call"
  | "seal"
  | "read"
  | "shake"
  | "scroll"
  | "ring"
  | "inscription"
  | "vault"
  | "climb"
  | "defu"
  | "door"
  | "boss"
  | "launch"
  | "spill"
  | "kart"
  | "arrive"
  | "riddle"
  | "power"
  | "lost"
  | "drink"
  | "stones"
  | "babies"
  | "omen";
export const momentNames: readonly Moment[] = [
  "none",
  "fires",
  "gate",
  "flute",
  "call",
  "seal",
  "read",
  "read",
  "read",
  "shake",
  "shake",
  "scroll",
  "scroll",
  "scroll",
  "scroll",
  "scroll",
  "scroll",
  "ring",
  "ring",
  "inscription",
  "vault",
  "climb",
  "defu",
  "door",
  "boss",
  "launch",
  "spill",
  "kart",
  "arrive",
  "riddle",
  "riddle",
  "riddle",
  "riddle",
  "riddle",
  "riddle",
  "power",
  "lost",
  "drink",
  "stones",
  "babies",
  "omen",
];
// Reading: ticks before the first word, for each word (about ninety-five a minute), and the longest the words wait to be let go of.
export const readLead = 36;
export const readPace = 19;
export const readHold = 600;
// A skill growing: how long the scene of it is, how far in its words come up, and how long they then stay, whatever is pressed: six seconds.
export const surgeTicks = 150;
export const surgeWords = 54;
export const surgeHold = 180;
// How many words there are to read on each of the three stones and the six scrolls, along the whole flute, and in each riddle.
export const wordCounts: readonly number[] = [
  11, 16, 16, 18, 20, 12, 22, 14, 19, 19, 20, 15, 16, 17, 17, 15,
];
const readTicks = wordCounts.map((words) => readLead + words * readPace);
const reads = readTicks.map((ticks) => ticks + readHold);
// The flute played for the way up: how long the dragon plays before the ceiling answers.
export const pipeTicks = 210;
// The last shard found, and the place it wakes shown.
export const omenTicks = 246;
export const momentTicks: readonly number[] = [
  ...[0, 105, 90, 108, 54, 204],
  ...reads.slice(0, 3),
  ...[270, 285],
  ...reads.slice(3, 9),
  ...[138, 138],
  ...reads.slice(9, 10),
  ...[pipeTicks + 225, 90, 345, 186, 285, 285, 870, 180, 270],
  ...reads.slice(10),
  surgeWords + surgeHold,
  1_290,
  150,
  ...[165, 255],
  omenTicks,
];
export const callMoment = 4;
// The first of the three stones' moments, and the first of the two eggs'.
export const readMoment = 6;
export const shakeMoment = 9;
// The first of the six scrolls'.
export const scrollMoment = 11;
// The two rings of the shrine gate's relic core that turn home before its last, one for each wandering egg.
export const ringMoment = 17;
// What is written along the flute, read once it is whole.
export const fluteMoment = 3;
export const inscriptionMoment = 19;
// The ceiling of the Crossing coming down to the flute, and the climb up its vines (or down them); then those of the second quest: Defu
// seeing the dragon has got away and sending her guards, a door gone through, her rocket, the rocket gone into the sun, the rocket cracked
// open; the go-kart coughing up out of the dust, and skidding in at the Lair; and the riddle outside, then the five the hall may ask, each read as the stones are.
export const vaultMoment = 20;
export const climbMoment = 21;
export const defuMoment = 22;
export const doorMoment = 23;
export const bossMoment = 24;
export const launchMoment = 25;
export const spillMoment = 26;
export const kartMoment = 27;
export const arriveMoment = 28;
export const riddleMoment = 29;
// A skill grown: the power of it going through the dragon.
export const powerMoment = 35;
// The last of Defu's rockets gone into the sun, and what became of those in it.
export const lostMoment = 36;
// A potion drunk, with nothing else going on.
export const drinkMoment = 37;
// The loading floor's stones coming up, and hatching.
export const stonesMoment = 38;
export const babiesMoment = 39;
// The ceiling of the Crossing stirring, once the last shard is found.
export const omenMoment = 40;
// How long one of those plays before it may be cut short: a reading long enough that a hurried tap does not lose it.
const leastTicks = 18;
const leastRead = 45;
const leastLost = 60;
// A door gone through: the ride up is seen, and then Defu on her great screens.
const leastDoor = 96;

const lengthOf = (moment: number): number => momentTicks[moment] ?? 0;
export const inMoment = (state: PlayState): boolean =>
  state.moment > 0 && state.tick - state.momentAt < lengthOf(state.moment);
// How many words a moment has to read, or null for one with nothing to read.
export const wordsOfMoment = (moment: number): number | null =>
  moment >= riddleMoment
    ? (wordCounts[moment - riddleMoment + 10] ?? null)
    : moment === inscriptionMoment
      ? (wordCounts[9] ?? null)
      : moment >= scrollMoment && moment < ringMoment
        ? (wordCounts[moment - scrollMoment + 3] ?? null)
        : moment >= readMoment && moment < shakeMoment
          ? (wordCounts[moment - readMoment] ?? null)
          : null;
export const isReading = (state: PlayState): boolean =>
  inMoment(state) && wordsOfMoment(state.moment) !== null;
// Whether the run's time waits for it: as it reads, as it feels a skill grow, and as it drinks.
export const isPondering = (state: PlayState): boolean =>
  isReading(state) ||
  ([powerMoment, drinkMoment, omenMoment].includes(state.moment) &&
    inMoment(state));
// Whether everything there is to read has been, and the page waits for the player.
export const allRead = (state: PlayState): boolean =>
  isReading(state) &&
  state.tick - state.momentAt >=
    readLead + (wordsOfMoment(state.moment) ?? 0) * readPace;
export const momentOf = (state: PlayState): Moment =>
  inMoment(state) ? (momentNames[state.moment] ?? "none") : "none";

// Whether the dragon may cut short the moment playing, and the state once it has.
export const mayCut = (state: PlayState): boolean =>
  inMoment(state) &&
  state.moment >= readMoment &&
  state.moment !== climbMoment &&
  state.moment !== powerMoment &&
  state.tick - state.momentAt >=
    (state.moment === lostMoment
      ? leastLost
      : state.moment === doorMoment
        ? leastDoor
        : wordsOfMoment(state.moment) === null
          ? leastTicks
          : leastRead);
export const cutMoment = (state: PlayState): PlayState => ({
  ...state,
  momentAt: state.tick - lengthOf(state.moment),
});

// The middle of the shrine gate's face onto the Crossing.
const shrineMiddle = at(
  Math.trunc((shrineGate.x0 + shrineGate.x1) / 2),
  shrineGate.z1,
);

const ready: readonly ((state: PlayState) => boolean)[] = [
  () => false,
  (state) => (state.lit & crossingBraziers) === crossingBraziers,
  (state) => (state.lit & cryptBraziers) === cryptBraziers,
  fluteWhole,
  () => false,
  (state) =>
    state.phase === "explore" &&
    shrineReady(state) &&
    within(state, shrineMiddle, sealReach),
];

// A scroll just picked up is read there and then, while the dragon explores and nothing else has it holding still.
export function readScroll(before: PlayState, after: PlayState): PlayState {
  const fresh = after.scrolls & ~before.scrolls;
  if (fresh === 0 || after.phase !== "explore" || inMoment(before))
    return after;
  const index = Math.trunc(Math.log2(fresh));
  return { ...after, moment: scrollMoment + index, momentAt: after.tick };
}

// The ring of the relic core an egg has set turning and nobody has yet seen turn, or -1.
function dueRing(state: PlayState): number {
  if (state.phase !== "explore") return -1;
  const ring = countOf(state.eggs & 0b11) - 1;
  for (let k = 0; k <= ring; k += 1)
    if ((state.played & (1 << (ringMoment + k))) === 0) return ringMoment + k;
  return -1;
}

// Whether the flute has come together and nobody has yet read what is written along it (never while running for it).
const inscriptionDue = (state: PlayState): boolean =>
  state.phase !== "escape" &&
  (state.played & (1 << fluteMoment)) !== 0 &&
  (state.played & (1 << inscriptionMoment)) === 0;

// Starts the first moment that is due and has not yet played, unless one is playing or the eggs are hatching.
export function startMoments(state: PlayState): PlayState {
  if (state.phase === "hatching" || inMoment(state) || inScene(state))
    return state;
  const grew = grownSkill(state);
  if (grew >= 0)
    return {
      ...state,
      felt: state.felt.map((level, k) =>
        k === grew ? (skillsOf(state)[k] ?? level) : level,
      ),
      grew,
      moment: powerMoment,
      momentAt: state.tick,
    };
  if (state.phase === "lair" || state.phase === "chase") return state;
  const ring = dueRing(state);
  const due =
    ring >= 0
      ? ring
      : inscriptionDue(state)
        ? inscriptionMoment
        : ready.findIndex(
            (now, moment) => (state.played & (1 << moment)) === 0 && now(state),
          );
  if (due < 0)
    return omenDue(state)
      ? {
          ...state,
          moment: omenMoment,
          momentAt: state.tick,
          played: omenSeen(state),
        }
      : state;
  return {
    ...state,
    moment: due,
    momentAt: state.tick,
    played: state.played | (1 << due),
  };
}
