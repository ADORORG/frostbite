import type { Style } from "../fighter-types.ts";

// What a wrestler is doing. The rules move each mode on by its timer; the view poses each one.
export const mode = {
  climb: 13,
  celebrate: 18,
  dive: 14,
  down: 6,
  held: 12,
  holding: 11,
  idle: 0,
  out: 17,
  pinned: 10,
  pinning: 9,
  rising: 7,
  stagger: 8,
  strike: 1,
  taunt: 15,
  tieHeld: 3,
  tieLead: 2,
  toss: 4,
  tossed: 5,
  whipped: 16,
} as const;
export type Mode = (typeof mode)[keyof typeof mode];

// What a climb is of.
export const climbOf = { corner: 0, door: 2, ladder: 1 } as const;

// Match types and stipulations.
export const matchKind = {
  handicap: 4,
  scramble: 3,
  singles: 0,
  tag: 2,
  triple: 1,
} as const;
export type MatchKind = (typeof matchKind)[keyof typeof matchKind];

// A brawl is fought out in the town, with no ring: see props.ts.
export const stip = {
  brawl: 5,
  cage: 3,
  gwei: 4,
  iron: 1,
  ladder: 2,
  none: 0,
} as const;
export type Stip = (typeof stip)[keyof typeof stip];

// How a match was won.
export const method = {
  decision: 5,
  escape: 4,
  eliminated: 6,
  ladder: 3,
  none: 0,
  pin: 1,
  submission: 2,
} as const;
export type Method = (typeof method)[keyof typeof method];

// Something that happened on a tick, for the view and the sound: `code * 16 + wrestler`.
export const event = {
  bell: 17,
  climb: 13,
  count1: 5,
  count2: 6,
  count3: 7,
  diveHit: 3,
  diveMiss: 4,
  elimination: 14,
  escape: 19,
  finisher: 11,
  hit: 1,
  kickout: 8,
  ladderTop: 18,
  noCount: 23,
  ropeBreak: 10,
  reversal: 16,
  slam: 2,
  tap: 9,
  taunt: 12,
  tieUp: 21,
  whiff: 20,
  whip: 22,
  zap: 15,
  // A fence short-circuits (who is the walkway); a dance-off stops the ring; an item is used or picked up, and a headline breaks
  // (each with its kind added to the code: `used + item`, `grabbed + item`, `news + headline`, and who is 0 for a headline).
  short: 24,
  danceOff: 25,
  // Flow State: a wrestler's shield of calm goes up.
  flow: 26,
  // In a brawl: thrown into one of the place's things (who), and that thing broken (who is the thing).
  crash: 27,
  smash: 28,
  used: 32,
  grabbed: 40,
  news: 48,
} as const;

// The power-ups the market and the world drop into the rings.
export const item = {
  coffin: 3,
  diamond: 4,
  green: 0,
  red: 1,
  rug: 5,
  tears: 2,
} as const;
export const itemCount = 6;

// What breaks on the big screens: each moves the market and drops its power-ups.
export const news = {
  airdrop: 5,
  crash: 1,
  halt: 7,
  halving: 6,
  panic: 2,
  pump: 0,
  rug: 4,
  whale: 3,
} as const;
export const newsCount = 8;

// A power-up lying in a ring until someone picks it up or it fades.
export interface FloorItem {
  kind: number;
  x: number;
  z: number;
  until: number;
}

// One of a brawl's things in the way, a box round (x, z) with half-widths hx and hz; `hits` crashes left before it breaks, and the tick of
// the last one.
export interface Prop {
  kind: number;
  x: number;
  z: number;
  hx: number;
  hz: number;
  hits: number;
  at: number;
}

export interface Wrestler {
  fighter: number;
  team: number;
  cpu: boolean;
  // How sharp the computer plays (1 to 5); 0 for the player.
  level: number;
  pow: number;
  spd: number;
  tec: number;
  tou: number;
  cha: number;
  weight: number;
  style: Style;
  // The kinds (as numbered by `kindNames`) this wrestler's attacks use.
  finisher: number;
  toss: number;
  strike: number;
  hold: number;
  dive: number;
  run: number;
  x: number;
  z: number;
  face: number;
  mode: Mode;
  timer: number;
  // The kind of move under way, -1 for none, -2 for a whip.
  move: number;
  // Who the move is with, -1 for nobody.
  other: number;
  finishing: boolean;
  health: number;
  maxHealth: number;
  stamina: number;
  momentum: number;
  stick: number;
  held: number;
  running: boolean;
  sprint: boolean;
  combo: number;
  // Knees and headbutts thrown in this tie-up.
  clinch: number;
  comboTimer: number;
  // A button pressed while busy, kept for a few ticks, -1 for none.
  queued: number;
  queuedUntil: number;
  escape: number;
  count: number;
  pressure: number;
  // The ticks a reversal press counts on (the computer decides when the attack starts instead).
  reverseFrom: number;
  reverseUntil: number;
  willReverse: boolean;
  think: number;
  target: number;
  // Where a dive or a whip is headed, and what a climb is of.
  tx: number;
  tz: number;
  climbing: number;
  // Extra to beat to kick out, after a finisher.
  protect: number;
  falls: number;
  downs: number;
  kickouts: number;
  dives: number;
  diveHits: number;
  finishers: number;
  hits: number;
  // The power-up in hand (-1 for none) and its swings left; ticks of Diamond Hands; signature dances; and what this match counted.
  item: number;
  uses: number;
  armour: number;
  // Flow State: 0 not earned, 1 ready, 2 spent; and the ticks of shield left.
  flow: number;
  flowing: number;
  dances: number;
  moons: number;
  rests: number;
  zaps: number;
}

export interface MatchState {
  kind: MatchKind;
  stip: Stip;
  tick: number;
  limit: number;
  rng: number;
  wrestlers: Wrestler[];
  over: boolean;
  // The winning team, -1 while it goes or when nobody won.
  winner: number;
  method: Method;
  // Who won it for their team (pinned, made tap, climbed or escaped), -1 for none, and whether a finisher set up that fall.
  decidedBy: number;
  finished: boolean;
  events: number[];
  voltage: number;
  // The market and the news: the feed's own generator (so headlines never change the wrestling's luck), the index and its drift, the
  // latest headline and when it broke, when the next one breaks, and the power-ups on the floor.
  feed: number;
  price: number;
  trend: number;
  news: number;
  newsAt: number;
  nextNews: number;
  items: FloorItem[];
  // Where a brawl is (0 in the arena) and its things.
  venue: number;
  props: Prop[];
  // Each fence's place in its cycle is offset by `sparks`; until `outage` every fence is down.
  sparks: number;
  outage: number;
}

export interface Entrant {
  readonly fighter: number;
  readonly team: number;
  readonly cpu: boolean;
  readonly level: number;
  // Added to the fighter's stats (training on the Road), and a head start in momentum.
  readonly boost?: readonly [number, number, number, number, number];
  readonly momentum?: number;
  readonly health?: number;
  // Signature dances mastered (0 to 3).
  readonly dances?: number;
  // Flow State earned (meditation on the Road): once this match.
  readonly flow?: boolean;
}

export interface MatchSetup {
  readonly kind: MatchKind;
  readonly stip: Stip;
  readonly entrants: readonly Entrant[];
  readonly venue?: number;
}
