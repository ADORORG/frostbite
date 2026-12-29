import { stepInt } from "@frostbite/game-sdk/seeded";

import { fighterAt, fighters, idOf } from "../fighters.ts";
import {
  matchKind,
  stip,
  type Entrant,
  type MatchSetup,
} from "../match/types.ts";
import { belt, booking, type Booking, type RoadState } from "./types.ts";
import { signatures } from "./dance.ts";

// Who the player meets on the Road, week by week, and the Genesis Mania undercard. A wrestler is never booked against themselves:
// wherever the player would meet their own double, the next name on that spot's list takes the place.

const duos: readonly (readonly [string, string])[] = [
  ["freddy-frost", "sia-stables"],
  ["maxi-max", "hard-cap-hank"],
  ["ledge", "treasure"],
  ["uni", "vee-three"],
  ["pump", "fun"],
  ["mo", "nero"],
  ["lynx", "linka"],
  ["froggo", "rare-ribbit"],
  ["paper-hands-petey", "diamond-hands-diane"],
];

// A spot on a card: the first of its names that is not taken.
function spot(names: readonly string[], taken: ReadonlySet<number>): number {
  for (const name of names) {
    const index = idOf(name);
    if (!taken.has(index)) return index;
  }
  return idOf(names[0] ?? "");
}

export function homeFolk(fighter: number): readonly number[] {
  const self = fighterAt(fighter);
  const legend = self.tier === "legend";
  return fighters
    .filter(
      (other) =>
        other.index !== fighter &&
        other.tier !== "npc" &&
        (legend
          ? other.tier === "legend"
          : other.home === self.home && other.tier !== "legend"),
    )
    .map(({ index }) => index);
}

const tagChampions = (fighter: number): readonly [number, number] => {
  const pump = idOf("pump");
  const fun = idOf("fun");
  return fighter === pump || fighter === fun
    ? [idOf("uni"), idOf("vee-three")]
    : [pump, fun];
};

// The player's partner for tag matches: their own other half, or someone from home (never one of the champions).
export function partnerFor(
  fighter: number,
  rng: number,
): { readonly partner: number; readonly rng: number } {
  const self = fighterAt(fighter).id;
  for (const [a, b] of duos) {
    if (a === self) return { partner: idOf(b), rng };
    if (b === self) return { partner: idOf(a), rng };
  }
  const champions = tagChampions(fighter);
  const folk = homeFolk(fighter).filter((index) => !champions.includes(index));
  const pool = folk.length > 0 ? folk : [idOf("wagmi-wally")];
  const pick = stepInt(rng, pool.length);
  return { partner: pool[pick.value] ?? idOf("wagmi-wally"), rng: pick.state };
}

// The hometown rival: someone from home who is not the partner, picked by the Road's own seed.
export function rivalFor(road: RoadState): number {
  const folk = homeFolk(road.fighter).filter((index) => index !== road.partner);
  const pool = folk.length > 0 ? folk : [idOf("dusty")];
  return pool[road.rng % pool.length] ?? idOf("dusty");
}

const cpu = (fighter: number, team: number, level: number): Entrant => ({
  cpu: true,
  dances: level >= 4 ? 1 : 0,
  fighter,
  level,
  team,
});

export function you(road: RoadState, team: number): Entrant {
  const boost: [number, number, number, number, number] = [...road.boost];
  if (road.street) boost[0] -= 1;
  boost[4] += road.gear;
  const dances = signatures(road);
  const showdown = road.booking === booking.main ? dances * 250 : 0;
  return {
    boost,
    cpu: false,
    dances,
    fighter: road.fighter,
    flow: road.flow === 1,
    level: 0,
    momentum: Math.min(1_000, road.momentum + showdown),
    team,
  };
}

// The two bookings a week offers (the second is -1 when there is no choice).
export function choicesFor(road: RoadState): readonly [Booking, Booking] {
  switch (road.week) {
    case 1:
      return [booking.hometown, booking.none];
    case 2:
      return [booking.tag, booking.scramble];
    case 3:
      return [booking.cage, booking.street];
    case 4:
      return road.passed
        ? [booking.ladder, booking.rest]
        : [booking.enforcers, booking.none];
    default:
      return [booking.main, booking.none];
  }
}

// The match a booking is, with the player always first.
export function setupFor(road: RoadState, chosen: Booking): MatchSetup {
  const taken = new Set([road.fighter, road.partner]);
  const one = (names: readonly string[]): number => {
    const index = spot(names, taken);
    taken.add(index);
    return index;
  };
  switch (chosen) {
    case booking.tag: {
      const [a, b] = tagChampions(road.fighter);
      return {
        entrants: [
          you(road, 0),
          cpu(road.partner, 0, 2),
          cpu(a, 1, 2),
          cpu(b, 1, 2),
        ],
        kind: matchKind.tag,
        stip: stip.none,
      };
    }
    case booking.scramble:
      return {
        entrants: [
          you(road, 0),
          cpu(one(["king-snoozy", "noggles-ned"]), 1, 2),
          cpu(one(["pixel-punk-pete", "genesis-kitty"]), 2, 2),
          cpu(one(["captain-sea", "voxel-vic"]), 3, 2),
        ],
        kind: matchKind.scramble,
        stip: stip.none,
      };
    case booking.cage:
      return {
        entrants: [
          you(road, 0),
          cpu(one(["mount-gawks", "cal-celsius"]), 1, 3),
        ],
        kind: matchKind.singles,
        stip: stip.cage,
      };
    case booking.street:
      return {
        entrants: [
          you(road, 0),
          cpu(road.partner, 0, 3),
          cpu(one(["margin-call-marv", "saif-moon"]), 1, 3),
          cpu(one(["terrance-luna", "cal-celsius"]), 1, 3),
        ],
        kind: matchKind.tag,
        stip: stip.none,
      };
    case booking.enforcers:
      return {
        entrants: [
          you(road, 0),
          cpu(idOf("enforcer-red-tape"), 1, 2),
          cpu(idOf("enforcer-fine-print"), 1, 2),
        ],
        kind: matchKind.handicap,
        stip: stip.none,
      };
    case booking.ladder:
      return {
        entrants: [
          you(road, 0),
          cpu(one(["ethan-reum", "cole-basin"]), 1, 3),
          cpu(one(["brotha-bynance", "avalanche-andy"]), 2, 3),
          cpu(one(["solano-sam", "polly-gonn"]), 3, 3),
        ],
        kind: matchKind.triple,
        stip: stip.gwei,
      };
    case booking.main:
      return {
        entrants: [
          you(road, 0),
          cpu(one(["treasury-titan", "the-whale"]), 1, 4),
          cpu(one(["shhh-toshi", "block-zero"]), 2, 5),
        ],
        kind: matchKind.triple,
        stip: stip.iron,
      };
    default:
      return {
        entrants: [you(road, 0), cpu(rivalFor(road), 1, 1)],
        kind: matchKind.singles,
        stip: stip.none,
      };
  }
}

// The belt a booking is for (0 for none).
export function beltFor(chosen: Booking): number {
  if (chosen === booking.tag) return belt.tag;
  if (chosen === booking.scramble) return belt.mythic;
  if (chosen === booking.cage) return belt.cold;
  if (chosen === booking.ladder) return belt.gas;
  return chosen === booking.main ? belt.genesis : 0;
}

// The Genesis Mania undercard: six matches, each a list of sides, each side a list of names. Matches 3 and 4 take picks.
export const undercard: readonly (readonly (readonly (readonly string[])[])[])[] =
  [
    [
      [["freddy-frost", "runa-stone"]],
      [["mount-gawks", "tap-root"]],
      [["ledge", "hodl-holt"]],
    ],
    [
      [["pump", "fun"]],
      [["maxi-max", "hard-cap-hank"]],
      [["captain-sea", "funky-mint"]],
    ],
    [[["margin-call-marv", "saif-moon"]], [["terrance-luna", "cal-celsius"]]],
    [
      [
        ["froggo", "wagmi-wally"],
        ["rare-ribbit", "fomo-flo"],
        ["swamp-boss", "dee-ogee"],
      ],
      [
        ["hound-wif-hat", "fee-spike"],
        ["bonk-hammerhead", "dusty"],
        ["bouncy-hippo", "pudge-waddleton"],
      ],
    ],
    [
      [["king-snoozy", "noggles-ned"]],
      [["pixel-punk-pete", "axl"]],
      [["genesis-kitty", "voxel-vic"]],
      [["inscription-ike", "stella-lumens"]],
    ],
    [
      [["ethan-reum", "cole-basin"]],
      [["brotha-bynance", "kray-kraken"]],
      [["solano-sam", "polly-gonn"]],
    ],
  ];

// The fighters on each side of an undercard match for this Road, with the player (and the main event's two) taken off it.
export function undercardSides(
  road: RoadState,
): readonly (readonly (readonly number[])[])[] {
  const main = setupFor(road, booking.main).entrants.map(
    ({ fighter }) => fighter,
  );
  const taken = new Set([road.fighter, ...main]);
  return undercard.map((sides) =>
    sides.map((members) =>
      members.map((names) => {
        const index = spot(names, taken);
        taken.add(index);
        return index;
      }),
    ),
  );
}
