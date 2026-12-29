// Every kind of move a wrestler can do, by what the rules need of it: what sort of move it is, how hard it lands, how long it takes, how
// long it keeps the one it lands on down, and whether it has to lift them. The view gives each kind its animation; the roster gives each
// wrestler's moves their names.
export type Category = "aerial" | "hold" | "run" | "strike" | "throw";

export interface Kind {
  readonly category: Category;
  readonly damage: number;
  // Strikes and runs: ticks before contact. Throws and aerials: ticks from the start to the landing.
  readonly impact: number;
  // Ticks the one doing it is busy, start to finish.
  readonly length: number;
  // Ticks the one it lands on stays down (0: only staggered).
  readonly down: number;
  readonly lift: boolean;
}

const strike = (damage: number, impact: number, length: number, down = 0) =>
  ({ category: "strike", damage, down, impact, length, lift: false }) as const;
const run = (damage: number, length: number, down: number) =>
  ({ category: "run", damage, down, impact: 4, length, lift: false }) as const;
const toss = (damage: number, length: number, down: number, lift: boolean) =>
  ({
    category: "throw",
    damage,
    down,
    impact: Math.floor((length * 7) / 10),
    length,
    lift,
  }) as const;
const dive = (damage: number, length: number, down: number) =>
  ({
    category: "aerial",
    damage,
    down,
    impact: length,
    length,
    lift: false,
  }) as const;
const hold = (damage: number) =>
  ({
    category: "hold",
    damage,
    down: 0,
    impact: 0,
    length: 0,
    lift: false,
  }) as const;

export const kinds = {
  armbar: hold(3),
  armdrag: toss(58, 18, 30, false),
  backbreaker: toss(124, 28, 56, true),
  bearhug: hold(3),
  belly: toss(132, 30, 60, true),
  chokeslam: toss(158, 34, 70, true),
  chop: strike(58, 6, 16),
  clutch: hold(3),
  crab: hold(4),
  crossbody: run(115, 26, 50),
  cutter: toss(132, 24, 60, false),
  ddt: toss(128, 26, 62, false),
  driver: toss(155, 36, 70, true),
  dropkick: dive(120, 24, 50),
  elbowdrop: dive(160, 26, 64),
  flurry: strike(85, 10, 26),
  forearm: strike(62, 6, 16),
  headbutt: strike(70, 7, 20),
  jab: strike(40, 4, 12),
  knee: strike(80, 6, 18),
  lariat: run(120, 22, 54),
  legdrop: dive(155, 26, 64),
  lock: hold(3),
  moonsault: dive(185, 32, 72),
  neckbreaker: toss(112, 24, 54, false),
  powerbomb: toss(165, 36, 74, true),
  rana: toss(122, 28, 56, false),
  shoulder: run(105, 20, 44),
  sleeper: hold(3),
  slam: toss(118, 26, 54, true),
  snapmare: toss(64, 18, 32, false),
  spear: run(130, 24, 58),
  spinebuster: toss(136, 28, 60, true),
  splash: dive(170, 28, 68),
  stomp: strike(32, 6, 18),
  suplex: toss(120, 30, 58, true),
  superkick: strike(95, 8, 22, 40),
} as const satisfies Record<string, Kind>;

export type KindName = keyof typeof kinds;
export const kindNames: readonly string[] = Object.keys(kinds).sort();

export const isKindName = (name: string): name is KindName =>
  Object.hasOwn(kinds, name);

// The kind at an index of `kindNames` (the order the rules number them in); a number out of range is a jab.
export function kindAt(index: number): Kind {
  const name = kindNames[index];
  return name !== undefined && isKindName(name) ? kinds[name] : kinds.jab;
}

export function kindIndex(name: KindName): number {
  return kindNames.indexOf(name);
}
