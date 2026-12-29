import type { MatchState } from "../match/types.ts";

// The Road to Genesis Mania, as the rules hold it: which week it is, what is on screen, and everything the player has earned so far.
export const phase = {
  bet: 8,
  book: 6,
  drill: 4,
  drilled: 5,
  gym: 3,
  inspect: 2,
  match: 9,
  climb: 15,
  walkout: 16,
  practice: 17,
  meditate: 14,
  over: 12,
  picks: 7,
  result: 10,
  select: 0,
  shop: 13,
  story: 1,
  undercard: 11,
} as const;
export type Phase = (typeof phase)[keyof typeof phase];

// The five belts, as bits.
export const belt = {
  cold: 4,
  gas: 8,
  genesis: 16,
  mythic: 2,
  tag: 1,
} as const;

// What a week's match is, for the cards and the payouts.
export const booking = {
  cage: 4,
  enforcers: 6,
  hometown: 1,
  ladder: 7,
  main: 8,
  none: 0,
  rest: 9,
  scramble: 3,
  street: 5,
  tag: 2,
} as const;
export type Booking = (typeof booking)[keyof typeof booking];

export interface Drill {
  gym: number;
  tick: number;
  score: number;
  misses: number;
  rng: number;
  // Hash Lift: the middle of the zone. Proof Parry: the cue's direction and the tick it opens. Combo Compile: the code and how far in.
  zone: number;
  cue: number;
  cueAt: number;
  code: number[];
  at: number;
}

export interface Outcome {
  readonly booking: Booking;
  readonly won: boolean;
  readonly method: number;
  readonly ticks: number;
  readonly clout: number;
  readonly xp: number;
  readonly payout: number;
  readonly belt: number;
  readonly falls: number;
}

export interface RoadState {
  phase: Phase;
  week: number;
  tick: number;
  ended: boolean;
  rng: number;
  fighter: number;
  partner: number;
  // What training has added to the five stats, and a head start in momentum for the next match.
  boost: [number, number, number, number, number];
  momentum: number;
  xp: number;
  clout: number;
  // $DUN in hand, the gear and home tiers bought, and every payment in or out as pairs (why, how much).
  dun: number;
  gear: number;
  home: number;
  ledger: number[];
  // The dances learned, each the dance times four plus its best stars; and whether the Fate Gate picked the wrestler.
  moves: number[];
  fated: boolean;
  // This week's errands done on the high street (the café 1, the arcade 2, the tape rental 4).
  errands: number;
  street: boolean;
  belts: number;
  gyms: number;
  stick: number;
  drill: Drill | null;
  stars: number;
  booking: Booking;
  bet: number;
  picks: number;
  undercard: number[];
  passed: boolean;
  match: MatchState | null;
  last: Outcome | null;
  // Days lived on the Road (a sleep at home ends one), the calm meditations today, the days in a row with three, whether Flow State is
  // earned (1), and the screen a meditation or a spar goes back to.
  day: number;
  calm: number;
  streak: number;
  flow: number;
  resume: number;
  // The day of the last spar at the Sparring Grounds (0 before any), and whether one is on now.
  sparred: number;
  sparring: boolean;
  // Brawls (`brawl.ts`): the day of the last (0 before any), where the one on now is (0 none; `sparring` is set too), and the places
  // won in (as bits).
  brawled: number;
  brawling: number;
  brawls: number;
  // Practice at the outdoor rings: two for each spar won, one for each lost.
  practice: number;
  // The WAGMI mountain: the climbs made (0 to 3) and the day of the last try (0 before any).
  summit: number;
  climbed: number;
  // The climb's power-up: 0 ready, the ticks left while it runs, -1 once spent.
  surge: number;
  // The best walkout's style (CAT WALK at 500), whether the main event's fight is made (1), and what its tickets sold for.
  catwalk: number;
  contender: number;
  tickets: number;
  // Practice (`practice.ts`): the walks on the Dance Studio's runway, its dance classes, its battles danced and the dancers beaten (as
  // bits), and the Hover Park's games of H.O.V.E.R. played and riders beaten (as bits).
  walks: number;
  classes: number;
  fought: number;
  battles: number;
  played: number;
  bowl: number;
  // The merch and ticket takings piled up at home, not yet collected (`fame.ts`), and the day of the last private match on the roof.
  vault: number;
  roofed: number;
  // Which Genesis Mania the Road is on (0 the first, to 8; `manias.ts`), and whether the ninth's main event is won.
  mania: number;
  ninth: boolean;
  // Milestone flags, as bits (see milestones.ts), and the score once the Road is over.
  flags: number;
  score: number;
}
