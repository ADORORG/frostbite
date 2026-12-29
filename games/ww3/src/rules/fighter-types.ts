import type { KindName } from "./kinds.ts";

// Where a wrestler comes from: their home node, which is where their Road begins.
export const homes = [
  "falls",
  "foundry",
  "strip",
  "exchange",
  "undercity",
  "isles",
  "harbor",
  "badlands",
  "swamp",
  "social",
  "genesis",
  "wilds",
  "hype",
] as const;
export type Home = (typeof homes)[number];

// Brawler, technician, high-flyer, powerhouse, showman: how a wrestler likes to fight, which shapes the computer's choices and the
// moves a wrestler falls back on.
export type Style = "B" | "H" | "P" | "S" | "T";
export type Weight = 0 | 1 | 2 | 3;
export type Tier = "fun" | "legend" | "main" | "npc";
export type Stats = readonly [number, number, number, number, number];

export type FighterRow = readonly [
  id: string,
  home: Home,
  weight: Weight,
  style: Style,
  stats: Stats,
  moves: readonly [KindName, KindName, KindName],
];

export interface Fighter {
  readonly id: string;
  readonly index: number;
  readonly home: Home;
  readonly weight: Weight;
  readonly style: Style;
  readonly stats: Stats;
  readonly tier: Tier;
  // The three named moves (finisher first) and the move each kind of attack uses.
  readonly moves: readonly [KindName, KindName, KindName];
  readonly finisher: KindName;
  readonly toss: KindName;
  readonly strike: KindName;
  readonly hold: KindName;
  readonly dive: KindName;
  readonly run: KindName;
}
