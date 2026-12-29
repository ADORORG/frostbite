import { stepInt } from "@frostbite/game-sdk/seeded";

import { idOf } from "../fighters.ts";
import { createMatch } from "../match/create.ts";
import { matchKind, stip, type MatchState } from "../match/types.ts";
import { homeFolk, you } from "./bookings.ts";
import { phase, type RoadState } from "./types.ts";

// Sparring at the Sparring Grounds, out in the Parkland: once a day, from the town, a practice singles match against someone from the
// player's own hometown, picked by the Road's own seed. Practice pays a little experience (more for a win) and nothing else: no Clout,
// no purse, no bet, no belt, and the momentum carried to the next real match is kept. Then back to the town, as before.

export const spar = 22;
export const sparXp = { lost: 20, won: 40 } as const;

// Starts a spar, or says why not.
export function startSpar(road: RoadState, seed: number): string | null {
  if (road.sparred === road.day) return "sparred today already: sleep on it";
  const folk = homeFolk(road.fighter);
  const pick = stepInt(road.rng, Math.max(1, folk.length));
  road.rng = pick.state;
  const partner = folk[pick.value] ?? idOf("wagmi-wally");
  const momentum = road.momentum;
  road.momentum = 0;
  road.match = createMatch(
    {
      entrants: [
        you(road, 0),
        { cpu: true, fighter: partner, level: 0, team: 1 },
      ],
      kind: matchKind.singles,
      stip: stip.none,
    },
    seed,
  );
  road.momentum = momentum;
  road.resume = road.phase;
  road.sparred = road.day;
  road.sparring = true;
  road.phase = phase.match;
  return null;
}

// The end of a spar: the experience, and back to the town.
export function endSpar(road: RoadState, match: MatchState): void {
  road.xp += match.winner === 0 ? sparXp.won : sparXp.lost;
  // Practice at the outdoor rings counts toward contention: two for a win, one for a good go.
  road.practice += match.winner === 0 ? 2 : 1;
  road.sparring = false;
  road.match = null;
  road.phase = road.resume === phase.shop ? phase.shop : phase.story;
}
