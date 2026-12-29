import { startState } from "@frostbite/game-sdk/seeded";

import { startOf } from "../arena.ts";
import {
  fullHealth,
  fullStamina,
  ironLimit,
  matchLimit,
} from "../constants.ts";
import { fighterAt } from "../fighters.ts";
import { toward } from "../geometry.ts";
import { kindIndex } from "../kinds.ts";
import { firstNews, startPrice } from "./feed.ts";
import { fenceCycle } from "./fences.ts";
import { propsFor } from "./props.ts";
import {
  method,
  mode,
  stip,
  type Entrant,
  type MatchSetup,
  type MatchState,
  type Wrestler,
} from "./types.ts";

// Where wrestlers start: two teams square off in the main ring; three or more spread over the three rings.
function startAt(setup: MatchSetup, index: number): readonly [number, number] {
  const teams = new Set(setup.entrants.map(({ team }) => team)).size;
  const entrant = setup.entrants[index];
  const member =
    entrant === undefined
      ? 0
      : setup.entrants
          .slice(0, index)
          .filter(({ team }) => team === entrant.team).length;
  return startOf(index, entrant?.team ?? 0, member, teams);
}

const capped = (value: number): number => Math.max(1, Math.min(12, value));

export function wrestlerFor(entrant: Entrant, x: number, z: number): Wrestler {
  const fighter = fighterAt(entrant.fighter);
  const boost = entrant.boost ?? [0, 0, 0, 0, 0];
  const [pow, spd, tec, tou, cha] = fighter.stats.map((value, at) =>
    capped(value + (boost[at] ?? 0)),
  );
  const maxHealth = fullHealth + (tou ?? 0) * 20;
  return {
    cha: cha ?? 1,
    climbing: 0,
    clinch: 0,
    combo: 0,
    comboTimer: 0,
    count: 0,
    cpu: entrant.cpu,
    dive: kindIndex(fighter.dive),
    diveHits: 0,
    dives: 0,
    downs: 0,
    escape: 0,
    face: toward(-x, -z),
    falls: 0,
    fighter: fighter.index,
    finisher: kindIndex(fighter.finisher),
    finishers: 0,
    finishing: false,
    flow: entrant.flow === true ? 1 : 0,
    flowing: 0,
    health: Math.min(maxHealth, entrant.health ?? maxHealth),
    held: 0,
    armour: 0,
    dances: Math.max(0, Math.min(3, entrant.dances ?? 0)),
    hits: 0,
    hold: kindIndex(fighter.hold),
    item: -1,
    kickouts: 0,
    level: entrant.level,
    maxHealth,
    mode: mode.idle,
    momentum: entrant.momentum ?? 0,
    moons: 0,
    move: -1,
    other: -1,
    pow: pow ?? 1,
    pressure: 0,
    protect: 0,
    queued: -1,
    queuedUntil: 0,
    rests: 0,
    reverseFrom: -1,
    reverseUntil: -1,
    run: kindIndex(fighter.run),
    running: false,
    spd: spd ?? 1,
    sprint: false,
    stamina: fullStamina,
    stick: 8,
    strike: kindIndex(fighter.strike),
    style: fighter.style,
    target: -1,
    team: entrant.team,
    tec: tec ?? 1,
    think: 20,
    timer: 0,
    toss: kindIndex(fighter.toss),
    tou: tou ?? 1,
    tx: 0,
    tz: 0,
    uses: 0,
    weight: fighter.weight,
    willReverse: false,
    x,
    z,
    zaps: 0,
  };
}

// A match at its opening bell. The generator's state comes from the run, so the same run always wrestles the same way.
export function createMatch(setup: MatchSetup, rng: number): MatchState {
  return {
    decidedBy: -1,
    events: [],
    feed: startState(Math.imul(rng ^ 0x9e37_79b9, 0x85eb_ca6b)),
    finished: false,
    items: [],
    kind: setup.kind,
    limit: setup.stip === stip.iron ? ironLimit : matchLimit,
    method: method.none,
    news: -1,
    newsAt: -1,
    nextNews: firstNews,
    outage: setup.stip === stip.brawl ? Number.MAX_SAFE_INTEGER : 0,
    over: false,
    price: startPrice,
    props: propsFor(setup.stip === stip.brawl ? (setup.venue ?? 0) : 0),
    rng,
    sparks: (rng >>> 7) % fenceCycle,
    stip: setup.stip,
    tick: 0,
    trend: 0,
    venue: setup.stip === stip.brawl ? (setup.venue ?? 0) : 0,
    voltage: 0,
    winner: -1,
    wrestlers: setup.entrants.map((entrant, index) => {
      const [x, z] = startAt(setup, index);
      return wrestlerFor(entrant, x, z);
    }),
  };
}

// A copy deep enough that a tick can change it without touching the state it came from.
export function copyMatch(match: MatchState): MatchState {
  return {
    ...match,
    events: [],
    items: match.items.map((each) => ({ ...each })),
    props: match.props.map((each) => ({ ...each })),
    wrestlers: match.wrestlers.map((wrestler) => ({ ...wrestler })),
  };
}
