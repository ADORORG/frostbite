import { Color, Vector3 } from "three";

import { reachable } from "../rules/act.ts";
import {
  braziers,
  eggs,
  incubator,
  runeStones,
  vines,
} from "../rules/level.ts";
import { crackedWalls } from "../rules/secrets.ts";
import { has } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import { shrineOpen } from "../rules/world.ts";
import { eggColours } from "./bubble.ts";
import { type Beacon, beckonMost, setBeacons } from "./fx/beckon.ts";
import type { Glows } from "./fx/glow.ts";

// Everything the dragon can use or break glows, and tells by its colour what to do with it: amber for a cold brazier waiting for fire,
// cyan for a stone to be read, an egg's own neon, green for the incubator; and what can be destroyed never keeps one colour: cracked
// walls beat between hot pink and orange (blast them), vines between acid green and yellow (burn them). The nearer the dragon, the
// brighter and the faster; dragon vision shows them all from afar.
export type BeaconKind = "light" | "read" | "take" | "home" | "burn" | "break";

interface Thing {
  readonly kind: BeaconKind;
  readonly at: Vector3;
  readonly half: Vector3;
  readonly colours: readonly [Color, Color];
  readonly there: (state: PlayState) => boolean;
}

const amber = new Color("#ff9a2e");
const ember = new Color("#ff5a14");
const cyan = new Color("#38e8ff");
const sky = new Color("#7ab8ff");
const green = new Color("#46ff8a");
const lime = new Color("#8dff2e");
const yellow = new Color("#ffe04a");
const pink = new Color("#ff2f7e");
const orange = new Color("#ff8a1e");
const violet = new Color("#b06aff");

const metres = (mm: number): number => mm / 1000;
const over = (
  point: { readonly x: number; readonly z: number },
  height: number,
  half: number,
): { at: Vector3; half: Vector3 } => ({
  at: new Vector3(metres(point.x), height / 2, metres(point.z)),
  half: new Vector3(half, height / 2, half),
});
const filling = (
  box: {
    readonly x0: number;
    readonly x1: number;
    readonly z0: number;
    readonly z1: number;
  },
  height: number,
): { at: Vector3; half: Vector3 } => ({
  at: new Vector3(
    metres(box.x0 + box.x1) / 2,
    height / 2,
    metres(box.z0 + box.z1) / 2,
  ),
  half: new Vector3(
    metres(box.x1 - box.x0) / 2 + 0.12,
    height / 2,
    metres(box.z1 - box.z0) / 2 + 0.12,
  ),
});
const eggColour = (index: number): Color => {
  const [r, g, b] = eggColours[index] ?? [1, 1, 1];
  return new Color().setRGB(r, g, b);
};
const exploring = (state: PlayState): boolean => state.phase === "explore";

export const things: readonly Thing[] = [
  ...braziers.map((point, index): Thing => ({
    ...over(point, 1.25, 0.72),
    colours: [amber, ember],
    kind: "light",
    there: (state) => exploring(state) && !has(state.lit, index),
  })),
  ...runeStones.map((point, index): Thing => ({
    ...over(point, 2, 0.55),
    colours: [cyan, sky],
    kind: "read",
    there: (state) => exploring(state) && !has(state.read, index),
  })),
  ...eggs.slice(0, 2).map((point, index): Thing => ({
    ...over(point, 1.05, 0.56),
    colours: [eggColour(index), violet],
    kind: "take",
    there: (state) => exploring(state) && !has(state.eggs, index),
  })),
  ...eggs.slice(2).map((point): Thing => ({
    ...over(point, 1.2, 1.3),
    colours: [eggColour(2), pink],
    kind: "take",
    there: (state) => exploring(state) && shrineOpen(state),
  })),
  ...vines.map((vine, index): Thing => ({
    ...filling(vine, 3.6),
    colours: [lime, yellow],
    kind: "burn",
    there: (state) => exploring(state) && !has(state.burnt, index),
  })),
  ...crackedWalls.map((wall, index): Thing => ({
    ...filling(wall, 3),
    colours: [pink, orange],
    kind: "break",
    there: (state) => exploring(state) && !has(state.broken, index),
  })),
  {
    ...over(incubator, 1.4, 1.1),
    colours: [green, cyan],
    kind: "home",
    there: (state) => state.phase === "out",
  },
];

const near = 3;
const afar = 15;
const breaks = (kind: BeaconKind): boolean =>
  kind === "burn" || kind === "break";

// How far a thing is from a place on the floor (from its sides, not its middle).
export function farFrom(thing: Thing, x: number, z: number): number {
  return Math.hypot(
    Math.max(0, Math.abs(x - thing.at.x) - thing.half.x),
    Math.max(0, Math.abs(z - thing.at.z) - thing.half.z),
  );
}

export interface Beacons {
  // Lights what beckons, writing its motes from glow `first` on; returns how many glows it wrote.
  update(
    state: PlayState,
    hero: Vector3,
    time: number,
    dt: number,
    glows: Glows,
    first: number,
  ): number;
}

const tint = new Color();
const spot = new Vector3();

export function createBeacons(): Beacons {
  // Each keeps its own beat, so it can quicken without a jump.
  const beats = things.map((_, index) => index * 1.7);
  const shown: (Beacon & { far: number })[] = [];
  return {
    update(state, hero, time, dt, glows, first) {
      shown.length = 0;
      let written = 0;
      const seeing = state.vision > 0;
      const now = reachable(state);
      const list = things
        .map((thing, index) => ({
          far: farFrom(thing, hero.x, hero.z),
          index,
          thing,
        }))
        .filter(
          ({ far, thing }) =>
            far < (seeing ? afar * 2 : afar) && thing.there(state),
        )
        .sort((a, b) => a.far - b.far)
        .slice(0, beckonMost);
      for (const { far, index, thing } of list) {
        const close =
          1 - Math.min(1, Math.max(0, (far - near) / (afar - near)));
        const ready = now !== null && far < 1.5 && !breaks(thing.kind);
        beats[index] =
          (beats[index] ?? 0) + dt * (2 + 3.2 * close + (ready ? 3 : 0));
        const beat = beats[index] ?? 0;
        // A heart's double beat for what can be broken; a slow swell for the rest.
        const pulse = breaks(thing.kind)
          ? 0.35 +
            0.65 *
              Math.max(
                Math.max(0, Math.sin(beat)) ** 3,
                0.7 * Math.max(0, Math.sin(beat - 0.9)) ** 3,
              )
          : 0.62 + 0.38 * Math.sin(beat);
        const turn = breaks(thing.kind)
          ? 0.5 + 0.5 * Math.sin(beat * 0.5)
          : 0.25 + 0.25 * Math.sin(beat * 0.37);
        tint.copy(thing.colours[0]).lerp(thing.colours[1], turn);
        const power = pulse * (seeing ? 1.5 : 0.22 + 0.95 * close);
        shown.push({
          at: thing.at,
          far,
          half: thing.half,
          tint: new Vector3(tint.r, tint.g, tint.b).multiplyScalar(power),
        });
        // Sparks of its colour rising off it, and a pool of its light on the floor.
        if (close <= 0.05 && !seeing) continue;
        for (let k = 0; k < 5; k += 1) {
          const rise = (time * (0.22 + 0.05 * (k % 3)) + k * 0.29 + index) % 1;
          const round = k * 2.4 + index + time * 0.4;
          const wide = Math.max(thing.half.x, 0.3) + 0.08;
          const deep = Math.max(thing.half.z, 0.3) + 0.08;
          spot.set(
            thing.at.x + Math.cos(round) * wide,
            0.1 + rise * thing.half.y * 2.1,
            thing.at.z + Math.sin(round) * deep,
          );
          glows.set(
            first + written,
            spot,
            0.05 + 0.03 * (k % 2),
            tint,
            1.5 * (1 - rise) * Math.min(1, power),
            0,
          );
          written += 1;
        }
      }
      setBeacons(shown, time);
      return written;
    },
  };
}
