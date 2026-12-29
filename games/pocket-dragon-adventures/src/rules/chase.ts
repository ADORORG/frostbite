import { refuse } from "@frostbite/game-sdk/run-inputs";
import type { Stepped } from "@frostbite/game-sdk/run-record";

import {
  fireBack,
  fireCost,
  fireRest,
  full,
  rollRest,
  staminaBack,
} from "./constants.ts";
import { headings } from "./geometry.ts";
import { inMoment, kartMoment } from "./moments.ts";
import { burnAhead, crawl, hailstones, runOver } from "./on-road.ts";
import {
  bendAt,
  goings,
  layRoad,
  roadEdge,
  roadHalf,
  roadLong,
  roadStart,
  roadX,
  zoneAt,
  zoneStarts,
} from "./road.ts";
import type { Chase, PlayState } from "./types.ts";

// The chase. Defu has flown for her Lair, and all there is to go after her in is a dusty old go-kart that runs on diesel. It goes by
// itself; the dragon steers it (left and right), gives it more (forward) or brakes (back), burns extra diesel for speed (held to run), hops
// it over things, throws it sideways (a roll), and breathes fire down the road at whatever she has dropped there. The weather changes how
// it holds the road. Out of diesel it only coughs along until the next can. Knocked out, it starts again where that weather began.
export const cruise = 610;
export const throttle = 790;
export const nitro = 1_060;
const fuelStart = 70_000;
const burnCruise = 36;
const burnThrottle = 52;
const burnNitro = 150;
const pickUp = 10;
const slowDown = 7;
const brakes = 22;
export const kartHop = 20;
const dodge = 330;

export const freshChase = (rng: number): Chase => {
  const course = layRoad(rng);
  return {
    boost: 0,
    burnt: 0,
    coins: 0,
    course: { items: course.items, weathers: course.weathers },
    drift: 0,
    from: 0,
    fuel: fuelStart,
    gone: course.items.map(() => 0),
    hail: [],
    s: 0,
    shield: 0,
    slip: 0,
    speed: 0,
    spin: 0,
    spins: 0,
    x: 0,
  };
};

// Puts the dragon where its kart is.
const placed = (state: PlayState, chase: Chase): PlayState => ({
  ...state,
  chase,
  facing: 0,
  x: roadX(chase.s) + chase.x,
  z: roadStart - chase.s,
});

// Into the kart, whole and rested.
export function startChase(state: PlayState): PlayState {
  const chase = freshChase(state.rng);
  return placed(
    {
      ...state,
      airborne: 0,
      breathing: false,
      charge: 0,
      charging: false,
      facing: 0,
      falling: 0,
      fire: full,
      flapping: false,
      health: full,
      moment: kartMoment,
      momentAt: state.tick,
      phase: "chase",
      rng: layRoad(state.rng).rng,
      rolling: 0,
      running: false,
      stamina: full,
      vision: 0,
      way: -1,
    },
    chase,
  );
}

// Knocked out: back to where this weather began, patched up, with something in the tank.
export function restartChase(state: PlayState): PlayState {
  const { chase } = state;
  if (chase === null) return state;
  const from = zoneStarts[zoneAt(chase.s)] ?? 0;
  return placed(
    { ...state, airborne: 0, health: full, hurt: 90, rolling: 0 },
    {
      ...chase,
      boost: 0,
      drift: 0,
      fuel: Math.max(chase.fuel, fuelStart),
      hail: [],
      s: from,
      shield: 90,
      slip: 0,
      speed: cruise,
      spin: 0,
      x: 0,
    },
  );
}

// What the wheel is turned to, out of a thousand (right positive), and whether the dragon pushes on or brakes.
function wheel(state: PlayState): {
  readonly turn: number;
  readonly go: number;
} {
  const heading = headings[state.way];
  if (state.way < 0 || heading === undefined) return { go: 0, turn: 0 };
  const [x, z] = heading;
  return { go: z < -500 ? 1 : z > 500 ? -1 : 0, turn: x };
}

// One tick of the road.
export function chaseTick(state: PlayState): PlayState {
  const { chase } = state;
  if (state.phase !== "chase" || chase === null || inMoment(state))
    return state;
  const weather = chase.course.weathers[zoneAt(chase.s)] ?? "dry";
  const going = goings[weather];
  const { go, turn } = wheel(state);
  const inAir = state.airborne > 0;
  const dry = chase.fuel <= 0;
  const fast = state.running && !dry && chase.spin === 0;
  const rough = Math.abs(chase.x) > roadHalf;
  const top =
    chase.boost > 0
      ? nitro
      : dry
        ? crawl + 90
        : fast
          ? nitro - 90
          : go > 0
            ? throttle
            : go < 0
              ? crawl
              : cruise;
  const aim = Math.trunc(
    (top * (rough ? 620 : 1_000) * going.pace) / 1_000_000,
  );
  const slowing = Math.trunc(
    ((go < 0 ? brakes : slowDown) * going.brake) / 1_000,
  );
  const speed =
    chase.spin > 0
      ? Math.max(crawl, chase.speed - 14)
      : chase.speed < aim
        ? Math.min(aim, chase.speed + (chase.boost > 0 ? 34 : pickUp))
        : Math.max(aim, chase.speed - Math.max(3, slowing));
  // The wheels take hold of the road as well as the weather lets them; in a bend it is thrown outward.
  const hold = inAir
    ? 0
    : chase.spin > 0
      ? 40
      : chase.slip > 0
        ? 28
        : going.grip;
  const most = Math.min(235, Math.trunc((speed * 34) / 100));
  const wanted = Math.trunc((turn * most) / 1_000);
  const thrown = Math.trunc((bendAt(chase.s) * speed) / 21_000);
  const kick =
    state.rolling > 0 && state.rolling >= 11 ? Math.sign(turn) * 38 : 0;
  const drift = Math.max(
    -dodge,
    Math.min(
      dodge,
      chase.drift +
        Math.trunc(((wanted - chase.drift) * hold) / 1_000) -
        Math.trunc((thrown * (inAir ? 0 : 1_000 - going.grip)) / 1_000) +
        kick,
    ),
  );
  const s = Math.min(roadLong, chase.s + speed);
  const across_ = chase.x + drift;
  const x = Math.max(-roadEdge, Math.min(roadEdge, across_));
  const scraped = x !== across_;
  const burn = dry
    ? 0
    : chase.boost > 0
      ? burnCruise
      : fast
        ? burnNitro
        : go > 0
          ? burnThrottle
          : go < 0
            ? 12
            : burnCruise;
  const breathing = state.breathing && state.fire > 0;
  let on: Chase = {
    ...chase,
    boost: Math.max(0, chase.boost - 1),
    drift: scraped ? -Math.trunc(drift / 2) : drift,
    from: chase.s,
    fuel: Math.max(0, chase.fuel - burn),
    s,
    shield: Math.max(0, chase.shield - 1),
    slip: Math.max(0, chase.slip - 1),
    speed: scraped ? Math.trunc((speed * 9) / 10) : speed,
    spin: Math.max(0, chase.spin - 1),
    x,
  };
  if (breathing) on = burnAhead(state, on);
  let next = runOver(
    {
      ...state,
      airborne: Math.max(0, state.airborne - 1),
      breathed: state.breathed || breathing,
      breaths: state.breaths + (breathing ? 1 : 0),
      breathing: breathing && state.fire > fireCost,
      chase: on,
      fire: breathing
        ? Math.max(0, state.fire - fireCost)
        : state.fireRest > 0
          ? state.fire
          : Math.min(full, state.fire + fireBack),
      fireRest: breathing ? fireRest : Math.max(0, state.fireRest - 1),
      hurt: Math.max(0, state.hurt - 1),
      rolling: Math.max(0, state.rolling - 1),
      rollRest:
        state.rolling === 1 ? rollRest : Math.max(0, state.rollRest - 1),
      stamina: Math.min(full, state.stamina + staminaBack),
    },
    chase.s,
  );
  if (next.chase !== null)
    next = hailstones(next, next.chase, weather === "hail");
  return next.chase === null ? next : placed(next, next.chase);
}

// What the dragon can do with its paws on the wheel: steer, push on, throw the kart sideways, hop it, breathe fire, drink.
export function kartHopInput(state: PlayState): Stepped<PlayState> {
  if (state.airborne > 0) return refuse("not on the ground");
  if (state.chase === null || state.chase.spin > 0)
    return refuse("it is spinning");
  return {
    ok: true,
    state: { ...state, airborne: kartHop, hops: state.hops + 1 },
  };
}
const paws: readonly string[] = [
  "act",
  "drink",
  "end",
  "fire",
  "hop",
  "move",
  "roll",
  "run",
];
export const pawsFree = (state: PlayState, type: string): boolean =>
  state.phase !== "chase" || paws.includes(type);

export const chaseDone = (state: PlayState): boolean =>
  state.phase === "chase" && (state.chase?.s ?? 0) >= roadLong;
