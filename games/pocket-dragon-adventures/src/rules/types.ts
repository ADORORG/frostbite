// A run of Pocket Dragon Adventures as the rules hold it: everything is a whole number or a flag, so a run replays the same everywhere.
export type Phase = "explore" | "escape" | "out" | "hatching";
export type Cause = "hatched" | "fainted" | "time" | "left";

// A rock falling in the Fire Run: where it will land, and on which tick.
export interface Rock {
  readonly x: number;
  readonly z: number;
  readonly lands: number;
}

// A bolt of the charged blast in flight: where it will burst, on which tick, and how far the burst reaches.
export interface Bolt {
  readonly x: number;
  readonly z: number;
  readonly lands: number;
  readonly reach: number;
}

// A banana of the bunch behind the shrine gate: where it is, the tick it runs out on, the tick it was sent flying (-1 while it runs) and
// whether it ran off instead, and the tick it backs off until after a nibble.
export interface Banana {
  readonly x: number;
  readonly z: number;
  readonly out: number;
  readonly gone: number;
  readonly fled: boolean;
  readonly rest: number;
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
  // Ticks left before it has clawed its way out of where the floor fell away (0 when it is not down there), and how often it fell.
  readonly falling: number;
  readonly falls: number;
  // The sanctum's snare: when it springs on the world's clock (-1 before), whether its gate has been smashed, and whether the dragon got clear.
  readonly snareAt: number;
  readonly gateBlown: boolean;
  readonly unsnared: boolean;
  // The ticks the dragon got out of the Depths and put the eggs in the incubator (-1 before).
  readonly outAt: number;
  readonly hatchAt: number;

  // Feats, kept as they happen.
  readonly breathed: boolean;
  readonly dodgedLaser: boolean;
  readonly dodgedBlade: boolean;
  readonly hoppedLava: boolean;
  // The world's own clock: the traps, the rocks and the collapse keep it, and it runs at half speed in dragon vision.
  readonly world: number;
  // The charged blast: whether it is being charged and how far (ticks), the bolt in flight (null when none), and how many were thrown.
  readonly charging: boolean;
  readonly charge: number;
  readonly bolt: Bolt | null;
  readonly blasts: number;
  // Dragon vision: ticks left of it, ticks before it may be used again, and how many times it has been used; whether the hop in the air
  // is a vision leap, and how many hops it has taken in the air since it left the ground.
  readonly vision: number;
  readonly visionRest: number;
  readonly visions: number;
  readonly leaping: boolean;
  readonly airHops: number;
  // The cracked walls broken, and the clue scrolls picked up (bits).
  readonly broken: number;
  readonly scrolls: number;
  // Flying: whether it is flapping (held), and how long it has flown this jump; the dashes it has made this jump; and the combo: moves
  // made this jump, the length of the last finished jump's chain, how many combos it has made, and the longest.
  readonly flapping: boolean;
  readonly flown: number;
  readonly dashes: number;
  readonly chain: number;
  readonly lastChain: number;
  readonly combos: number;
  readonly bestChain: number;
  // The relics picked up (bits); the flute's rest after a call, the helper's stay, and how many calls it has made.
  readonly relics: number;
  readonly callRest: number;
  readonly helper: number;
  readonly calls: number;
  // The moment playing (see moments.ts), the tick it began, and the moments already played (bits).
  readonly moment: number;
  readonly momentAt: number;
  // Ticks spent reading, which the run's time leaves out.
  readonly pondered: number;
  readonly played: number;
  // The banana bunch (empty until the seal burns open), and whether the satchel of $DUN in the shrine is picked up.
  readonly bananas: readonly Banana[];
  readonly satchel: boolean;
}
