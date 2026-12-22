import { Vector3 } from "three";

import type { Shot } from "./story.ts";

// What comes at the dragons, as paths in story time (metres, in the set's own frame): burning trees that topple, boughs that drop, and
// boulders that bounce down off the slopes. Each is aimed at where a dragon would have been had it not dodged (`strikes`), so every one of
// them is a near miss and not scenery; `plan.ts` holds the dodges, and a test holds the two together.
const up = new Vector3(0, 1, 0);

// A tree toppling over on its stump, from standing at `from` to the ground at `land`.
export interface Topple {
  readonly shot: Shot;
  readonly foot: Vector3;
  // The way it falls (along the ground), how far over it comes to rest (radians from upright), and its size.
  readonly way: Vector3;
  readonly from: number;
  readonly land: number;
  readonly rest: number;
  readonly size: number;
}

export const treeHeight = 6;
export const stumpHeight = 0.3;

export const topples: readonly Topple[] = [
  // Down the middle of the sleepers, its crown crashing at the camera.
  {
    foot: new Vector3(0.05, 0, -12.7),
    from: 0.95,
    land: 2.14,
    rest: 1.5,
    shot: 1,
    size: 1,
    way: new Vector3(0, 0, 1),
  },
  // Across the path in the faces of the four running.
  {
    foot: new Vector3(-4.3, 0, -3.9),
    from: 2.95,
    land: 3.86,
    rest: 1.47,
    shot: 2,
    size: 1,
    way: new Vector3(1, 0, 0),
  },
  // Into the middle of the run to the portal: behind the tail of one, under the belly of the next, and all the rest must leap it.
  {
    foot: new Vector3(-4.1, 0, 4.15),
    from: 9.02,
    land: 9.98,
    rest: 1.5,
    shot: 4,
    size: 0.85,
    way: new Vector3(1, 0, 0),
  },
];

// How far over a tree is: slowly at first, then all at once, with a shudder as it lands.
export function tilt(tree: Topple, story: number): number {
  const u = (story - tree.from) / (tree.land - tree.from);
  if (u <= 0) return 0;
  if (u < 1) return tree.rest * Math.pow(u, 2.7);
  const s = story - tree.land;
  return tree.rest - 0.07 * Math.exp(-6 * s) * Math.abs(Math.sin(15 * s));
}

// The point `along` metres up a tree's trunk.
export function onTree(tree: Topple, story: number, along: number): Vector3 {
  const angle = tilt(tree, story);
  return tree.foot
    .clone()
    .addScaledVector(tree.way, Math.sin(angle) * along)
    .addScaledVector(up, stumpHeight * tree.size + Math.cos(angle) * along);
}

// The log lying across the run to the portal, already down, its broken foot toward the camera.
export const log = {
  foot: new Vector3(1.05, 0.24, 1.6),
  size: 0.85,
  way: new Vector3(-1, 0, 0),
} as const;

// A burning bough dropping from the canopy, down at `land`.
export interface Bough {
  readonly shot: Shot;
  readonly at: Vector3;
  readonly land: number;
  readonly turn: number;
}
export const boughs: readonly Bough[] = [
  { at: new Vector3(1.5, 0, -2.91), land: 4.45, shot: 2, turn: 0.5 },
  { at: new Vector3(-1.5, 0, -1.09), land: 4.72, shot: 2, turn: 2.4 },
];
const boughDrop = 0.62;
export const boughReach = 0.45;
export function boughAt(bough: Bough, story: number): Vector3 {
  const left = Math.max(0, bough.land - story) / boughDrop;
  return new Vector3(
    bough.at.x + 0.35 * left,
    0.22 + 5.2 * left * (0.45 + 0.55 * left),
    bough.at.z + 0.2 * left,
  );
}

// A boulder, given by the moment it crosses a dragon's line: where it is then and how fast it is going; before and after, it falls and
// bounces (`spring` of its speed kept at each bounce; one that keeps it all came bouncing too).
export interface Boulder {
  readonly shot: Shot;
  readonly at: number;
  readonly through: Vector3;
  readonly speed: Vector3;
  readonly radius: number;
  readonly spring: number;
  // When it comes into being and when it is blown apart (story time).
  readonly from: number;
  readonly burst?: number;
}

const fall = 12;
export const boulders: readonly Boulder[] = [
  // Bounding across the four on the run: over, under, over, under.
  {
    at: 5.38,
    from: 4,
    radius: 0.46,
    shot: 2,
    speed: new Vector3(-3.03, 0, 4.31),
    spring: 1,
    through: new Vector3(0.5, 1.13, 0.55),
  },
  // Off the slopes at the four flying, from the left, from the right, and from the left again.
  {
    at: 7.45,
    from: 6.75,
    radius: 0.5,
    shot: 3,
    speed: new Vector3(5.4, -2.6, 0.6),
    spring: 0.45,
    through: new Vector3(-0.45, 1.38, 2.1),
  },
  {
    at: 7.75,
    from: 7,
    radius: 0.55,
    shot: 3,
    speed: new Vector3(-5.2, -2.2, 0.4),
    spring: 0.45,
    through: new Vector3(1.35, 1.1, 2.55),
  },
  {
    at: 8.1,
    from: 7.4,
    radius: 0.5,
    shot: 3,
    speed: new Vector3(4.6, -3, 0.8),
    spring: 0.45,
    through: new Vector3(0.35, 1.2, 4.1),
  },
  // Head on, and blown apart by the lava dragon a length short of its nose.
  {
    at: 8.68,
    burst: 8.55,
    from: 7.75,
    radius: 0.62,
    shot: 3,
    speed: new Vector3(0.35, -2.4, -8.5),
    spring: 0.45,
    through: new Vector3(-1.3, 1.3, 5.15),
  },
  // As big as a house, bounding out of the trees at the portal's mouth as the last of them get there; Blinky blows it to bits.
  {
    at: 11.1,
    burst: 10.95,
    from: 9.7,
    radius: 1.7,
    shot: 4,
    speed: new Vector3(-5.4, -4, 0.9),
    spring: 1,
    through: new Vector3(1.3, 1.72, 6.1),
  },
];
export const [great] = boulders.slice(-1);

// Whether a place is in the great boulder's way down (so no tree stands there).
export function inItsWay(x: number, z: number): boolean {
  const off = z - (6.1 - ((x - 1.3) * 0.9) / 5.4);
  return x > 0 && Math.abs(off) < 2;
}

export function boulderAt(boulder: Boulder, story: number): Vector3 {
  const s = story - boulder.at;
  const back = s < 0;
  let left = Math.abs(s);
  let y = boulder.through.y;
  let rise = back ? -boulder.speed.y : boulder.speed.y;
  // Backward, one that loses speed at its bounces came straight down off the slope.
  const bounces = !back || boulder.spring === 1 ? 6 : 0;
  for (let k = 0; k < bounces; k += 1) {
    const drop = Math.max(0, y - boulder.radius);
    const down = (rise + Math.sqrt(rise * rise + 2 * fall * drop)) / fall;
    if (down >= left) break;
    left -= down;
    rise = (fall * down - rise) * boulder.spring;
    y = boulder.radius;
    if (rise < 0.6) {
      rise = 0;
      left = 0;
    }
  }
  return new Vector3(
    boulder.through.x + boulder.speed.x * s,
    y + rise * left - (fall / 2) * left * left,
    boulder.through.z + boulder.speed.z * s,
  );
}

// The story times a boulder hits the ground, for its dust and the shake.
export function landings(boulder: Boulder, until: number): readonly number[] {
  const step = 1 / 120;
  const found: number[] = [];
  let before = boulderAt(boulder, boulder.from).y;
  let falling = true;
  for (let t = boulder.from + step; t < until; t += step) {
    const { y } = boulderAt(boulder, t);
    if (falling && y > before) found.push(t);
    falling = y < before;
    before = y;
  }
  return found;
}

// Every near miss: when, in which shot, which dragon (its place in the shot's cast) and how far the hazard's surface is from a point then.
export interface Strike {
  readonly story: number;
  readonly shot: Shot;
  readonly slot: number;
  gap(point: Vector3): number;
}

const toTree = (tree: Topple, story: number, radius: number) => {
  const foot = onTree(tree, story, 0);
  const way = onTree(tree, story, 1).sub(foot);
  return (point: Vector3): number => {
    const along = Math.max(
      0,
      Math.min(treeHeight, point.clone().sub(foot).dot(way)),
    );
    return foot.clone().addScaledVector(way, along).distanceTo(point) - radius;
  };
};
const toBoulder = (boulder: Boulder, story: number) => {
  const at = boulderAt(boulder, story);
  return (point: Vector3): number => at.distanceTo(point) - boulder.radius;
};

export const strikes: readonly Strike[] = [
  ...topples.slice(0, 2).flatMap((tree) =>
    (tree.shot === 1 ? [1] : [0, 1, 2, 3]).map((slot) => {
      // Each of the four runners meets the fallen trunk as it gets to it.
      const story =
        tree.shot === 1 ? tree.land : ([3.894, 3.982, 4.071, 4.159][slot] ?? 0);
      return {
        gap: toTree(tree, story, 0.2),
        shot: tree.shot,
        slot,
        story,
      };
    }),
  ),
  ...boughs.map((bough, k) => ({
    gap: (point: Vector3): number =>
      boughAt(bough, bough.land).distanceTo(point) - boughReach,
    shot: bough.shot,
    slot: k === 0 ? 3 : 0,
    story: bough.land,
  })),
  ...boulders.slice(0, 1).flatMap((boulder) =>
    [6.04, 5.71, 5.38, 5.05].map((story, slot) => ({
      gap: toBoulder(boulder, story),
      shot: boulder.shot,
      slot,
      story,
    })),
  ),
  ...boulders.slice(1, 4).map((boulder, k) => ({
    gap: toBoulder(boulder, boulder.at),
    shot: boulder.shot,
    slot: [1, 3, 2][k] ?? 0,
    story: boulder.at,
  })),
];
