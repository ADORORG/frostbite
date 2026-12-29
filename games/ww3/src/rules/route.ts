import {
  centres,
  centreGap,
  onWalk,
  ringFloor,
  ringOf,
  ringRadius,
  walks,
} from "./arena.ts";

// The way from one place in the arena to another, for the computer's wrestlers: straight across a ring or along a walkway, but
// between them through the mouths of the walkways, never over the announcers' pit.

const inDisc = (x: number, z: number, ring: number): boolean => {
  const [cx, cz] = centres[ring] ?? [0, 0];
  return (x - cx) * (x - cx) + (z - cz) * (z - cz) <= ringFloor * ringFloor;
};

// The walkway a point is in (out of every ring), or -1.
export function walkwayAt(x: number, z: number): number {
  if (centres.some((_, ring) => inDisc(x, z, ring))) return -1;
  return walks.findIndex((_, walk) => {
    const [along, across] = onWalk(walk, x, z);
    return along > 0 && along < centreGap && Math.abs(across) < 1_200;
  });
}

// The walkway joining two rings.
export const walkBetween = (a: number, b: number): number =>
  walks.findIndex(
    ([from, to]) => (from === a && to === b) || (from === b && to === a),
  );

// Where a walkway opens into a ring: on its middle line, just inside the ring's floor.
export function mouth(walk: number, ring: number): readonly [number, number] {
  const [from, to, ux, uz] = walks[walk] ?? [0, 1, 1_000, 0];
  const [cx, cz] = centres[ring] ?? [0, 0];
  const sign = ring === from ? 1 : ring === to ? -1 : 0;
  const reach = ringRadius - 300;
  return [
    cx + Math.trunc((sign * ux * reach) / 1_000),
    cz + Math.trunc((sign * uz * reach) / 1_000),
  ];
}

const ends = (walk: number): readonly [number, number] => {
  const [from, to] = walks[walk] ?? [0, 1];
  return [from, to];
};

// The ring two walkways share.
const shared = (a: number, b: number): number => {
  const [p, q] = ends(a);
  return ends(b).includes(p) ? p : q;
};

// The stops on the way from a ring to another ring.
const across = (from: number, to: number): (readonly [number, number])[] => {
  if (from === to) return [];
  const walk = walkBetween(from, to);
  return [mouth(walk, from), mouth(walk, to)];
};

function stops(
  sx: number,
  sz: number,
  tx: number,
  tz: number,
): (readonly [number, number])[] {
  const startWalk = walkwayAt(sx, sz);
  const endWalk = walkwayAt(tx, tz);
  if (startWalk >= 0 && startWalk === endWalk) return [];
  const startRing = ringOf(sx, sz);
  const endRing = ringOf(tx, tz);
  if (startWalk >= 0 && endWalk >= 0) {
    const hub = shared(startWalk, endWalk);
    return [mouth(startWalk, hub), mouth(endWalk, hub)];
  }
  if (startWalk >= 0) {
    const out = ends(startWalk).includes(endRing) ? endRing : startRing;
    return [mouth(startWalk, out), ...across(out, endRing)];
  }
  if (endWalk >= 0) {
    const into = ends(endWalk).includes(startRing) ? startRing : endRing;
    return [...across(startRing, into), mouth(endWalk, into)];
  }
  return across(startRing, endRing);
}

// The next place to head for on the way from (sx, sz) to (tx, tz).
export function waypoint(
  sx: number,
  sz: number,
  tx: number,
  tz: number,
): readonly [number, number] {
  const near = (x: number, z: number): boolean =>
    (x - sx) * (x - sx) + (z - sz) * (z - sz) <= 400 * 400;
  const next = stops(sx, sz, tx, tz).find(([x, z]) => !near(x, z));
  return next ?? [tx, tz];
}
