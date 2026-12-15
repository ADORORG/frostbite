// A run of Pocket Dragon Adventures as the rules hold it: everything is a whole number or a flag, so a run replays the same everywhere.
export type Phase = "explore" | "escape" | "out" | "hatching";
export type Cause = "hatched" | "fainted" | "time" | "left";

// A rock falling in the Fire Run: where it will land, and on which tick.
export interface Rock {
  readonly x: number;
  readonly z: number;
  readonly lands: number;
}

export interface PlayState {
  readonly tick: number;
  readonly ended: boolean;
  readonly cause: Cause | null;
  readonly phase: Phase;
  // The seeded generator's state, for the rocks of the Fire Run.
  readonly rng: number;

  // The dragon: where it stands (millimetres), the way it faces and the way it is steered (-1 when not), and what it is doing.
  readonly x: number;
  readonly z: number;
  readonly facing: number;
  readonly way: number;
  readonly running: boolean;
  readonly breathing: boolean;
  // Ticks left in a roll, in a hop, and before the next roll may start.
  readonly rolling: number;
  readonly airborne: number;
  readonly rollRest: number;
  // Ticks left of the safety after a hit, and the tick of the last hurt (-1 before any).
  readonly hurt: number;
  readonly lastHurt: number;
  // Out of a thousand each.
  readonly health: number;
  readonly stamina: number;
  readonly fire: number;
  // Ticks before spent fire starts to come back.
  readonly fireRest: number;
  readonly potions: number;
  readonly drunk: number;
  // Ticks stood on molten floor, in a row.
  readonly scorching: number;
  // Plasma: how many motes gathered and how many spent, which motes are gone (thirty to a word), and the plasma nova: ticks left of it,
  // ticks before another may start, and how many were unleashed.
  readonly plasma: number;
  readonly spent: number;
  readonly motes: readonly number[];
  readonly nova: number;
  readonly novaRest: number;
  readonly novas: number;
  // The most things one nova has caught at once.
  readonly bestBlast: number;
  // How many rolls and hops so far, and how many ticks of fire breathed.
  readonly rolls: number;
  readonly hops: number;
  readonly breaths: number;

  // The world, as bit sets: braziers lit (seven), vines burnt (three), rune traps put out (six), rune stones read (three), eggs found
  // (three), shards gathered (twenty-four) and potions picked up (two).
  readonly lit: number;
  readonly burnt: number;
  readonly dark: number;
  readonly read: number;
  readonly eggs: number;
  readonly shards: number;
  readonly found: number;
  // How many ticks of fire each thing that burns has taken: the braziers, then the vines, then the traps.
  readonly heat: readonly number[];

  // The escape: the tick the collapse began (-1 before), the collapse's front (an x the dragon must stay west of), the rocks falling,
  // when the next rock falls, and how the escape went.
  readonly escapeAt: number;
  readonly front: number;
  readonly rocks: readonly Rock[];
  readonly nextRock: number;
  readonly caught: number;
  readonly scratched: boolean;
  readonly scorched: boolean;
  // The ticks the dragon got out of the Depths and put the eggs in the incubator (-1 before).
  readonly outAt: number;
  readonly hatchAt: number;

  // Feats, kept as they happen.
  readonly breathed: boolean;
  readonly dodgedLaser: boolean;
  readonly dodgedBlade: boolean;
  readonly hoppedLava: boolean;
}
