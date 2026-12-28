import { mapSize, mapToTown } from "./ui/minimap.ts";
import { depthAt } from "./world/land.ts";
import { wayTo, type Point } from "./world/nav.ts";
import { settle } from "./world/solids.ts";
import { doorAt, nearestDoor } from "./world/town-map.ts";
import { walkTo, type Walker } from "./world/walker.ts";

// Tap to walk, anywhere on the island: the way there round whatever stands in it, followed one corner at a time on the hoverboard (which
// the player stays on after, until K).

export interface Route {
  // Sets off for a point.
  to(walker: Walker, point: Point): void;
  // Steps along; false once there (or with nowhere to go).
  step(walker: Walker, dt: number): boolean;
  stop(): void;
  going(): boolean;
}

// The way to a point, however wet: to the last dry ground before it, then straight on out.
function wayOut(from: Point, there: Point): Point[] {
  const far = Math.hypot(...there);
  for (let out = far; out > 30; out -= 4) {
    const last: Point = [(there[0] * out) / far, (there[1] * out) / far];
    if (depthAt(...last) > 0.2) continue;
    const way = wayTo(from, last);
    if (way.length > 0) return out === far ? way : [...way, there];
  }
  const way = wayTo(from, there);
  return way.length > 0 ? way : [there];
}

// Getting nowhere for this long (seconds) is as far as it goes.
const patience = 1.2;

export function createRoute(): Route {
  let points: Point[] = [];
  let left = Infinity;
  let still = 0;
  return {
    going: () => points.length > 0,
    step(walker, dt) {
      const next = points[0];
      if (next === undefined) return false;
      if (walkTo(walker, next[0], next[1], dt)) {
        points.shift();
        left = Infinity;
        return points.length > 0;
      }
      const now = Math.hypot(next[0] - walker.x, next[1] - walker.z);
      still = now < left - 0.02 ? 0 : still + dt;
      left = Math.min(left, now);
      if (still > patience) points = [];
      return points.length > 0;
    },
    stop() {
      points = [];
    },
    // Riding there puts the player on the board, and they stay on it (K steps off).
    to(walker, [x, z]) {
      const there = settle(x, z);
      points = wayOut([walker.x, walker.z], there);
      left = Infinity;
      still = 0;
      walker.board = true;
    },
  };
}

// How near a door a tap means the door.
const byDoor = 7;

// Taps on the small map, while walking in town: the door tapped, or the spot if there is none by it (the map is drawn round the walker,
// and may be shown stretched).
export function onMapTap(
  map: HTMLElement,
  walker: Walker,
  go: (point: Point) => void,
): void {
  map.addEventListener("click", (event) => {
    if (walker.where !== "town") return;
    const box = map.getBoundingClientRect();
    const stretch = box.width > 0 ? mapSize / box.width : 1;
    const [x, z] = mapToTown(
      (event.clientX - box.left) * stretch,
      (event.clientY - box.top) * stretch,
      walker.x,
      walker.z,
    );
    const door = doorAt(nearestDoor(x, z));
    go(Math.hypot(door[0] - x, door[1] - z) < byDoor ? door : [x, z]);
  });
}
