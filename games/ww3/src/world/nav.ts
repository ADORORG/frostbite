import { depthAt, heightAt, onPier } from "./land.ts";
import { free } from "./solids.ts";
import { plaza } from "./town-map.ts";

// How anybody finds their way anywhere on the island, the townsfolk and a player who taps the map: the ground in squares, which of them can be stood on and how pleasant each is
// to walk (pavement before grass, grass before the road, never deep water), the cheapest way through them, and then only the corners of it,
// so nobody walks in steps.

export type Point = readonly [number, number];

const cell = 1.5;
const half = 134;
const side = Math.floor((half * 2) / cell);
const shut = 255;
const toCell = (value: number): number =>
  Math.max(0, Math.min(side - 1, Math.floor((value + half) / cell)));
const middleOf = (at: number): number => (at + 0.5) * cell - half;

let costs: Uint8Array | null = null;
function costsOf(): Uint8Array {
  if (costs !== null) return costs;
  const made = new Uint8Array(side * side);
  for (let row = 0; row < side; row += 1)
    for (let col = 0; col < side; col += 1) {
      const x = middleOf(col);
      const z = middleOf(row);
      const wet = !onPier(x, z) && depthAt(x, z) > 0.2;
      const steep =
        Math.abs(heightAt(x + 1, z) - heightAt(x - 1, z)) +
          Math.abs(heightAt(x, z + 1) - heightAt(x, z - 1)) >
        1.7;
      if (wet || steep || !free(x, z, 0.55)) made[row * side + col] = shut;
      else {
        const road = Math.abs(Math.hypot(x, z) - plaza.ring) < 2.4;
        made[row * side + col] = road ? 22 : heightAt(x, z) > 0.4 ? 14 : 10;
      }
    }
  costs = made;
  return made;
}

// Whether somebody can walk straight from one point to another.
export function straight(a: Point, b: Point): boolean {
  const map = costsOf();
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const steps = Math.max(1, Math.ceil(far / 0.6));
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const col = toCell(a[0] + (b[0] - a[0]) * t);
    const row = toCell(a[1] + (b[1] - a[1]) * t);
    if (map[row * side + col] === shut) return false;
  }
  return true;
}

// The nearest square to a point that can be stood on.
function standing(map: Uint8Array, x: number, z: number): number {
  const col = toCell(x);
  const row = toCell(z);
  for (let ring = 0; ring < 7; ring += 1)
    for (let r = -ring; r <= ring; r += 1)
      for (let c = -ring; c <= ring; c += 1) {
        if (Math.max(Math.abs(r), Math.abs(c)) !== ring) continue;
        const at = [row + r, col + c] as const;
        if (at[0] < 0 || at[1] < 0 || at[0] >= side || at[1] >= side) continue;
        if (map[at[0] * side + at[1]] !== shut) return at[0] * side + at[1];
      }
  return -1;
}

const around = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.42],
  [1, -1, 1.42],
  [-1, 1, 1.42],
  [-1, -1, 1.42],
] as const;

const spent = new Float32Array(side * side);
const rank = new Float32Array(side * side);
const back = new Int32Array(side * side);

// A heap of squares, the most promising (by `rank`) on top. Its room is kept from one search to the next.
const heap: number[] = [];
const ranked = (at: number): number => rank[heap[at] ?? 0] ?? 0;
function swap(a: number, b: number): void {
  const held = heap[a] ?? 0;
  heap[a] = heap[b] ?? 0;
  heap[b] = held;
}
function push(item: number): void {
  heap.push(item);
  let at = heap.length - 1;
  while (at > 0) {
    const up = (at - 1) >> 1;
    if (ranked(up) <= ranked(at)) break;
    swap(at, up);
    at = up;
  }
}
function pop(): number {
  const top = heap[0] ?? 0;
  const last = heap.pop() ?? 0;
  if (heap.length === 0) return top;
  heap[0] = last;
  let at = 0;
  for (;;) {
    let best = at;
    for (const below of [at * 2 + 1, at * 2 + 2])
      if (below < heap.length && ranked(below) < ranked(best)) best = below;
    if (best === at) return top;
    swap(at, best);
    at = best;
  }
}

// The way from one point to another, as the corners to walk to in turn (the last is the point itself); none if there is no way there.
export function wayTo(from: Point, to: Point): Point[] {
  if (straight(from, to)) return [to];
  const map = costsOf();
  const start = standing(map, from[0], from[1]);
  const goal = standing(map, to[0], to[1]);
  if (start < 0 || goal < 0) return [];
  const goalCol = goal % side;
  const goalRow = Math.floor(goal / side);
  spent.fill(Infinity);
  back.fill(-1);
  heap.length = 0;
  spent[start] = 0;
  rank[start] = 0;
  push(start);
  for (let turns = 0; heap.length > 0 && turns < 12_000; turns += 1) {
    const here = pop();
    if (here === goal) break;
    const col = here % side;
    const row = Math.floor(here / side);
    const so = spent[here] ?? 0;
    for (const [dc, dr, long] of around) {
      const c = col + dc;
      const r = row + dr;
      if (c < 0 || r < 0 || c >= side || r >= side) continue;
      const next = r * side + c;
      const cost = map[next] ?? shut;
      if (cost === shut) continue;
      const through = so + cost * long;
      if (through >= (spent[next] ?? Infinity)) continue;
      spent[next] = through;
      back[next] = here;
      rank[next] = through + Math.hypot(c - goalCol, r - goalRow) * 13;
      push(next);
    }
  }
  if ((back[goal] ?? -1) < 0 && goal !== start) return [];
  const squares: Point[] = [to];
  for (let at = goal; at >= 0 && at !== start; at = back[at] ?? -1)
    squares.push([middleOf(at % side), middleOf(Math.floor(at / side))]);
  squares.reverse();
  // Only the corners: on from each to the furthest that can be walked to straight.
  const corners: Point[] = [];
  let here: Point = from;
  let at = 0;
  while (at < squares.length) {
    let reach = at;
    for (
      let look = Math.min(squares.length - 1, at + 24);
      look > at;
      look -= 1
    ) {
      const there = squares[look];
      if (there !== undefined && straight(here, there)) {
        reach = look;
        break;
      }
    }
    const next = squares[reach];
    if (next === undefined) break;
    corners.push(next);
    here = next;
    at = reach + 1;
  }
  return corners;
}
