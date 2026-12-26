import { startState } from "@frostbite/game-sdk/seeded";

import { full, startPotions } from "./constants.ts";
import { braziers, plasmaMotes, spawn, traps, vines } from "./level.ts";
import { cores, lamps, pumps } from "./places.ts";
import type { PlayState } from "./types.ts";

// How many things fire can work on: the braziers, then the vines, then the traps, then the lamps outside the Lair, its power cores and its rocket, in
// that order in `heat`.
export const lampHeat = braziers.length + vines.length + traps.length;
export const coreHeat = lampHeat + lamps.length;
export const pumpHeat = coreHeat + cores.length + 1;
export const heatCount = pumpHeat + pumps.length;
export const vineHeat = braziers.length;
export const trapHeat = braziers.length + vines.length;

// A new run: the dragon arriving in the Beam Hall's beam, facing north, whole and rested, with one potion; every brazier cold, every
// vine grown, every trap live, no rune read, no egg or shard found.
export function startRun(seed: number): PlayState {
  return {
    breathed: false,
    breathing: false,
    burnt: 0,
    caught: 0,
    cause: null,
    dark: 0,
    dodgedBlade: false,
    dodgedLaser: false,
    drunk: 0,
    eggs: 0,
    ended: false,
    escapeAt: -1,
    facing: 0,
    fire: full,
    fireRest: 0,
    found: 0,
    front: 0,
    hatchAt: -1,
    health: full,
    heat: new Array<number>(heatCount).fill(0),
    hoppedLava: false,
    hurt: 0,
    lastHurt: -1,
    leaping: false,
    airborne: 0,
    airHops: 0,
    broken: 0,
    scrolls: 0,
    flapping: false,
    falling: 0,
    falls: 0,
    snareAt: -1,
    gateBlown: false,
    unsnared: false,
    flown: 0,
    dashes: 0,
    chain: 0,
    lastChain: 0,
    combos: 0,
    bestChain: 0,
    relics: 0,
    callRest: 0,
    helper: 0,
    calls: 0,
    moment: 0,
    momentAt: 0,
    felt: [0, 0, 0],
    grew: 0,
    pondered: 0,
    played: 0,
    bananas: [],
    satchel: false,
    aloft: false,
    bornAt: -1,
    bornTick: -1,
    bornDry: false,
    bornHealth: 0,
    climbing: 0,
    climbs: 0,
    gifts: 0,
    chase: null,
    lair: null,
    lives: 0,
    revived: -1,
    vault: false,
    well: false,
    bestBlast: 0,
    blasts: 0,
    bolt: null,
    charge: 0,
    charging: false,
    breaths: 0,
    hops: 0,
    lit: 0,
    motes: new Array<number>(Math.ceil(plasmaMotes.length / 30)).fill(0),
    nextRock: 0,
    nova: 0,
    novaRest: 0,
    novas: 0,
    outAt: -1,
    phase: "explore",
    plasma: 0,
    potions: startPotions,
    read: 0,
    rng: startState(seed),
    rocks: [],
    rollRest: 0,
    rolling: 0,
    rolls: 0,
    running: false,
    scorched: false,
    scorching: 0,
    scratched: false,
    shards: 0,
    spent: 0,
    stamina: full,
    tick: 0,
    vision: 0,
    visionRest: 0,
    visions: 0,
    way: -1,
    world: 0,
    x: spawn.x,
    z: spawn.z,
  };
}

// Whether a bit is set in a set.
export const has = (set: number, index: number): boolean =>
  ((set >> index) & 1) === 1;
// How many bits of a set are set.
export function countOf(set: number): number {
  let count = 0;
  for (let rest = set; rest !== 0; rest >>>= 1) count += rest & 1;
  return count;
}
