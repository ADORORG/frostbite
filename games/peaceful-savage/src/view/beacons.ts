import { Vector3 } from "three";

import { type Candidate, candidatesOf } from "../rules/act.ts";
import { zoneAt } from "../rules/geometry.ts";
import { things } from "../rules/things.ts";
import type { PlayState } from "../rules/types.ts";
import { nextOf } from "./compass.ts";
import { type Beacon, beckonMost, setBeacons } from "./fx/beckon.ts";
import { groundAt } from "./world/ground.ts";

// What can be used glows as the lead comes near, brighter and faster the nearer: what the story waits for from across the room, in gold; a
// thread, a scroll and a relic in the blue-white of maridium; anything else of the house only from a few steps off, softly, and only until
// it has been used once. Nothing glows in a challenge, or while the show is on.
export interface Beacons {
  update(state: PlayState, dt: number): void;
}

interface Look {
  readonly far: number;
  readonly power: number;
  readonly tint: readonly [number, number, number];
}

const gold = [1, 0.62, 0.16] as const;
const pale = [0.5, 0.78, 1] as const;
const warm = [0.9, 0.56, 0.3] as const;

// How big each is, from its middle, in metres (and how high its middle is): what is not here is about as big as a chair.
const usual = [0.5, 0.65, 0.5] as const;
const sizes: Readonly<Record<string, readonly [number, number, number]>> = {
  ali: [0.42, 0.95, 0.42],
  bed: [0.8, 0.25, 0.8],
  bench: [0.9, 0.6, 0.5],
  bigbed: [1.1, 0.5, 1.1],
  books: [1.6, 1.3, 0.4],
  clue: [0.4, 0.2, 0.4],
  couch: [2, 0.5, 0.6],
  deck: [0.34, 0.5, 0.56],
  drawer: [0.8, 0.55, 0.5],
  fireeast: [0.6, 0.45, 0.6],
  firewest: [0.6, 0.45, 0.6],
  fridge: [0.55, 1.1, 0.55],
  heerah: [0.42, 0.92, 0.42],
  kai: [0.4, 0.75, 0.4],
  kaibed: [0.6, 0.45, 1.1],
  lamp: [0.32, 1.1, 0.32],
  loom: [1, 1.2, 0.45],
  mirror: [0.6, 1.15, 0.4],
  thread: [0.4, 0.25, 0.4],
  tree: [0.95, 1.5, 0.95],
  wardrobe: [0.6, 1.2, 0.9],
  window: [0.4, 1.4, 1],
  zora: [0.75, 0.8, 0.75],
  zorabed: [0.6, 0.45, 1.1],
};

const nameOf = ({ target }: Candidate): string => {
  if ("id" in target) return target.id;
  if (target.kind === "thing") return things[target.index]?.id ?? "";
  return target.kind;
};

// How a thing glows now, or null where it does not.
export function lookOf(
  state: PlayState,
  candidate: Candidate,
  goal: { readonly x: number; readonly z: number } | null,
): Look | null {
  const { at, target } = candidate;
  if (goal !== null && Math.hypot(goal.x - at.x, goal.z - at.z) < 900)
    return { far: 12, power: 1, tint: gold };
  switch (target.kind) {
    case "clue":
    case "relic":
    case "thread":
      return { far: 6, power: 0.85, tint: pale };
    case "bed":
    case "family":
      return { far: 6, power: 0.7, tint: gold };
    case "story":
      return target.id === "tree" ? null : { far: 6, power: 0.75, tint: gold };
    case "lamp":
      return state.lamps[target.index] === true
        ? null
        : { far: 3.4, power: 0.5, tint: warm };
    case "mirror":
      return state.mirrorsUsed[target.index] === true
        ? null
        : { far: 3.4, power: 0.5, tint: pale };
    case "thing":
      return state.thingsTouched[target.index] === true
        ? null
        : { far: 3, power: 0.42, tint: warm };
    // The sly snakes have a look of their own.
    case "grey":
      return null;
  }
}

const near = 1.6;

export function createBeacons(): Beacons {
  // Each keeps a beat of its own, so it can quicken without a jump.
  const beats = new Map<string, number>();
  return {
    update(state, dt) {
      if (state.lead === null || state.ended || state.moment !== null) {
        setBeacons([]);
        return;
      }
      const room = zoneAt(state);
      const goal = nextOf(state)?.at ?? null;
      const lit = candidatesOf(state)
        .flatMap((candidate) => {
          if (zoneAt(candidate.at) !== room) return [];
          const look = lookOf(state, candidate, goal);
          if (look === null) return [];
          const far =
            Math.hypot(candidate.at.x - state.x, candidate.at.z - state.z) /
            1_000;
          return far > look.far ? [] : [{ candidate, far, look }];
        })
        .sort((a, b) => b.look.power - a.look.power || a.far - b.far)
        .slice(0, beckonMost)
        .map(({ candidate, far, look }): Beacon => {
          const name = nameOf(candidate);
          const close =
            1 - Math.max(0, Math.min(1, (far - near) / (look.far - near)));
          const key = `${name}${String(candidate.at.x)}`;
          const beat = (beats.get(key) ?? 0) + dt * (2 + 3.4 * close);
          beats.set(key, beat);
          const power =
            look.power * (0.2 + 0.8 * close) * (0.68 + 0.32 * Math.sin(beat));
          const [wide, high, deep] = sizes[name] ?? usual;
          const [x, z] = [candidate.at.x / 1_000, candidate.at.z / 1_000];
          return {
            // (Clear of the floor, which is not to glow.)
            at: new Vector3(x, groundAt(x, z) + high + 0.1, z),
            half: new Vector3(wide * 1.2, high * 1.15, deep * 1.2),
            tint: new Vector3(...look.tint).multiplyScalar(power),
          };
        });
      setBeacons(lit);
    },
  };
}
