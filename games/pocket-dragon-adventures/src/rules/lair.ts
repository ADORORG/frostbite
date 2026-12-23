import { acidBurns } from "./acid.ts";
import {
  full,
  hatchTicks,
  healthyOut,
  launchTicks,
  pickReach,
  rocketsMost,
  shipAfter,
  shipTicks,
  trailReach,
  wellPlasma,
} from "./constants.ts";
import { chaseDone, restartChase, startChase } from "./chase.ts";
import { eyes, stamp } from "./defu.ts";
import { type Point, within } from "./geometry.ts";
import { crew, guardsTick, mustered, worthOf } from "./guards.ts";
import {
  arriveMoment,
  bossMoment,
  defuMoment,
  doorMoment,
  inMoment,
  launchMoment,
  lostMoment,
  spillMoment,
} from "./moments.ts";
import {
  groundsIn,
  hallIn,
  lairDoor,
  lairFinds,
  loadingIn,
  trailEnd,
} from "./places.ts";
import { pickRiddles, riddleNow } from "./riddles.ts";
import { timeOf } from "./score.ts";
import { coreHeat, has } from "./state.ts";
import { allHome, stonesTick } from "./stones.ts";
import type { Lair, PlayState } from "./types.ts";

// The second quest, Defu's Lair. The eggs hatch, and while the hatchlings play Defu's ship comes over; the dragon follows its trail off the
// savanna. Defu, reading her codex, looks down and sees it has got away, and sends her guards. Outside the Lair they must be toasted
// (`guards.ts`) and the stone's riddle worked out with its lamps (`riddles.ts`): that is three keys, and the door opens. Inside, the
// Lair goes up three floors round one enormous rocket that Defu is loading with stolen neon eggs, to blast them out through the roof and into
// the sun. By its engines, a tablet's riddles are answered, and the lift has power. On the loading floor her guards mind three pumps that
// push the eggs up into it: with all three stopped, and the stones that come up after them hatched (`stones.ts`), the lift goes on to the top, where Defu is.
// There three power cores hold up its shield: fire breaks them (or the charged blast, the nova or the flute's helper, a few to each), and each
// one broken holds the launch back a little. With all three out the rocket itself can be cracked open, while Defu fights back (`defu.ts`).
// If the rocket fills, or the dragon can go no further, it flies off into the sun and she starts on the next: she has three. Knocked out
// anywhere before that, the dragon is nudged awake by the hatchlings where that part began.
export const allKeys = 0b111;
// Where the dragon comes into each part, and the way it faces there.
const doors: readonly (Point & { readonly facing: number })[] = [
  { ...groundsIn, facing: 0 },
  { ...hallIn, facing: 0 },
  { ...loadingIn, facing: 8 },
  { ...lairDoor, facing: 0 },
];
// Whether there is power to this floor's lift: the riddles all answered, or the coloured stones all home.
export const mayRise = (lair: Lair): boolean =>
  lair.stage === 1 ? riddleNow(lair) < 0 : lair.stage === 2 && allHome(lair);

const freshLair = (state: PlayState): Lair => ({
  aim: null,
  answered: 0,
  asked: pickRiddles(state.rng).asked,
  at: state.world,
  cores: 0,
  found: 0,
  globs: [],
  guards: mustered(state.world),
  keyAt: [null, null, null],
  keys: 0,
  lamps: 0,
  laserAt: 0,
  launchAt: 0,
  pumps: 0,
  rockets: 0,
  spilled: false,
  stage: 0,
  stones: null,
  toasted: 0,
  tumbles: 0,
  waveAt: 0,
});

// Whole and rested at the door of the part of the Lair it is in; by the rocket, with a new one on the pad.
function enter(state: PlayState, lair: Lair): PlayState {
  const door = doors[lair.stage] ?? { ...groundsIn, facing: 0 };
  const rocket = {
    aim: null,
    at: state.world,
    cores: 0,
    laserAt: state.world + 110,
    launchAt: state.world + launchTicks,
    spilled: false,
    waveAt: state.world + 230,
  };
  return {
    ...state,
    airborne: 0,
    bolt: null,
    breathing: false,
    charge: 0,
    charging: false,
    facing: door.facing,
    falling: 0,
    fire: full,
    health: full,
    heat: state.heat.map((heat, index) => (index < coreHeat ? heat : 0)),
    hurt: 60,
    lair: {
      ...lair,
      ...(lair.stage === 3 ? rocket : {}),
      globs: [],
    },
    phase: "lair",
    rolling: 0,
    stamina: full,
    x: door.x,
    z: door.z,
  };
}

const play = (state: PlayState, moment: number): PlayState => ({
  ...state,
  breathing: false,
  charge: 0,
  charging: false,
  moment,
  momentAt: state.tick,
});

// The second quest begins: Defu has something to say.
export const enterLair = (state: PlayState): PlayState =>
  play(enter(state, freshLair(state)), defuMoment);

// Through a door, into the next part (or, knocked out, back to where this one began).
export function through(state: PlayState, lair: Lair): PlayState {
  return play(enter(state, lair), lair.stage === 3 ? bossMoment : doorMoment);
}
export function nextStage(state: PlayState): PlayState {
  const { lair } = state;
  if (lair === null) return state;
  const stage = lair.stage === 0 ? 1 : lair.stage === 1 ? 2 : 3;
  return through(state, {
    ...lair,
    guards: stage === 2 ? crew(state.world) : [],
    stage,
    toasted: lair.toasted + worthOf(lair.guards),
  });
}

// The end of the road: the kart skids in at the Lair as her guards come down.
function arrive(state: PlayState): PlayState {
  const { lair } = state;
  if (lair === null || !chaseDone(state)) return state;
  return play(
    enter(state, { ...lair, at: state.world, guards: mustered(state.world) }),
    arriveMoment,
  );
}

// Whether Defu's ship has come over, so there is a trail to follow.
export const shipSeen = (state: PlayState): boolean =>
  state.bornTick >= 0 && state.tick - state.bornTick >= shipAfter + shipTicks;

// Out on the savanna: the eggs hatch a while after they go into the incubator, and then there is playing to do, until the trail is followed.
function outside(state: PlayState): PlayState {
  const well = state.well || state.health >= healthyOut;
  const now = well === state.well ? state : { ...state, well };
  if (now.phase === "hatching")
    return now.tick - now.hatchAt < hatchTicks
      ? now
      : {
          ...now,
          bornAt: timeOf(now),
          bornDry: now.drunk === 0,
          bornHealth: now.health,
          bornTick: now.tick,
          phase: "out",
        };
  return shipSeen(now) && within(now, trailEnd, trailReach)
    ? enterLair(now)
    : now;
}

// Nothing left in it: by the rocket, the rocket goes up; before that, the hatchlings nudge it awake.
export function knockedOut(state: PlayState): PlayState {
  const { lair } = state;
  if (state.phase === "chase") return restartChase(state);
  if (lair === null || inMoment(state)) return state;
  return lair.stage === 3
    ? launch({ ...state, health: 0 })
    : through(state, { ...lair, tumbles: lair.tumbles + 1 });
}
const launch = (state: PlayState): PlayState =>
  state.lair === null
    ? state
    : play(
        {
          ...state,
          airborne: 0,
          bolt: null,
          lair: { ...state.lair, aim: null, rockets: state.lair.rockets + 1 },
          rolling: 0,
        },
        // The last of them has a longer story.
        state.lair.rockets + 1 >= rocketsMost ? lostMoment : launchMoment,
      );

// What it walks over: the keys outside, the potions and plasma by the rocket.
function pickUp(state: PlayState): PlayState {
  const { lair } = state;
  if (lair === null) return state;
  if (lair.stage === 0) {
    const key = lair.keyAt.findIndex(
      (where, index) =>
        where !== null &&
        !has(lair.keys, index) &&
        within(state, where, pickReach),
    );
    return key < 0
      ? state
      : { ...state, lair: { ...lair, keys: lair.keys | (1 << key) } };
  }
  const found = lairFinds.findIndex(
    (where, index) =>
      !has(lair.found, index) && within(state, where, pickReach),
  );
  if (lair.stage !== 3 || found < 0) return state;
  return {
    ...state,
    lair: { ...lair, found: lair.found | (1 << found) },
    plasma: state.plasma + (found < 2 ? 0 : wellPlasma),
    potions: state.potions + (found < 2 ? 1 : 0),
  };
}

// `held` is whether the world's clock did not move this tick.
export function lairTick(state: PlayState, held: boolean): PlayState {
  if (state.phase === "out" || state.phase === "hatching")
    return outside(state);
  const { lair } = state;
  if (state.phase === "chase") return arrive(state);
  if (state.phase !== "lair" || lair === null || inMoment(state)) return state;
  // Defu has said what she has to say, and flown; the go-kart is all there is.
  if (state.chase === null) return startChase(state);
  if (state.moment === spillMoment)
    return { ...state, cause: "hatched", ended: true };
  if (state.moment === lostMoment)
    return { ...state, cause: "launched", ended: true };
  if (state.moment === launchMoment)
    return { ...enter(state, lair), moment: 0 };
  if (lair.spilled) return play(state, spillMoment);
  const next = pickUp(state);
  if (held) return next;
  if (lair.stage < 3) return stonesTick(guardsTick(acidBurns(next)));
  if (state.world >= lair.launchAt) return launch(next);
  const seen = next.lair === null ? next : eyes(next, next.lair);
  return seen.lair === null ? seen : stamp(seen, seen.lair);
}
