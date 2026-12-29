import { body } from "./constants.ts";

// The arena: not a square ring but three round ones, at the corners of a triangle, each roped round its outside. Walkways join them,
// and across the middle of each walkway runs an electric fence that is live most of the time and short-circuits now and then: only
// while it is down can anyone cross. The announcers sit in the open pit in the middle of the triangle. Ring A, nearest the entrance,
// is the main ring. All in whole millimetres; a wrestler's middle must stay `body` inside the ropes.

export const ringRadius = 2_900;
export const ringFloor = ringRadius - body;
// The walkways are this wide (wall to wall) and the rings' centres this far apart.
export const walkHalf = 900;
export const centreGap = 7_600;
export const centres: readonly (readonly [number, number])[] = [
  [0, -4_388],
  [-3_800, 2_194],
  [3_800, 2_194],
];
// Each walkway joins two rings: their indexes, and the unit vector (thousandths) from the first to the second.
export const walks: readonly (readonly [number, number, number, number])[] = [
  [0, 1, -500, 866],
  [0, 2, 500, 866],
  [1, 2, 1_000, 0],
];
export const mainRing = 0;

const centreOf = (ring: number): readonly [number, number] =>
  centres[ring] ?? [0, 0];

// The whole-number square root (the largest r with r*r <= n).
function isqrt(n: number): number {
  if (n <= 0) return 0;
  let x = n;
  let y = Math.floor((x + 1) / 2);
  while (y < x) {
    x = y;
    y = Math.floor((x + Math.floor(n / x)) / 2);
  }
  return x;
}

// Which ring a point is in or nearest to.
export function ringOf(x: number, z: number): number {
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  centres.forEach(([cx, cz], ring) => {
    const distance = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = ring;
    }
  });
  return best;
}

// Where a point lies along a walkway: how far from its first ring's centre (along) and how far to the side (across), both in mm.
export function onWalk(
  walk: number,
  x: number,
  z: number,
): readonly [number, number] {
  const [from, , ux, uz] = walks[walk] ?? [0, 1, 1_000, 0];
  const [cx, cz] = centreOf(from);
  const dx = x - cx;
  const dz = z - cz;
  return [
    Math.trunc((dx * ux + dz * uz) / 1_000),
    Math.trunc((dz * ux - dx * uz) / 1_000),
  ];
}

const inRing = (x: number, z: number, ring: number, room: number): boolean => {
  const [cx, cz] = centreOf(ring);
  return (x - cx) * (x - cx) + (z - cz) * (z - cz) <= room * room;
};

const inWalk = (x: number, z: number, walk: number): boolean => {
  const [along, across] = onWalk(walk, x, z);
  return (
    along >= 0 && along <= centreGap && Math.abs(across) <= walkHalf - body
  );
};

export const standable = (x: number, z: number): boolean =>
  centres.some((_, ring) => inRing(x, z, ring, ringFloor)) ||
  walks.some((_, walk) => inWalk(x, z, walk));

// The nearest place a wrestler can stand to a point: the point itself, or its nearest place on a ring's floor or in a walkway.
export function clampToArena(x: number, z: number): readonly [number, number] {
  if (standable(x, z)) return [x, z];
  let best: readonly [number, number] = [x, z];
  let bestDistance = Number.POSITIVE_INFINITY;
  const consider = (px: number, pz: number): void => {
    const distance = (px - x) * (px - x) + (pz - z) * (pz - z);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = [px, pz];
    }
  };
  centres.forEach(([cx, cz]) => {
    const dx = x - cx;
    const dz = z - cz;
    const length = isqrt(dx * dx + dz * dz);
    if (length === 0) consider(cx, cz);
    else
      consider(
        cx + Math.trunc((dx * ringFloor) / length),
        cz + Math.trunc((dz * ringFloor) / length),
      );
  });
  walks.forEach(([from, , ux, uz], walk) => {
    const [along, across] = onWalk(walk, x, z);
    const a = Math.max(0, Math.min(centreGap, along));
    const c = Math.max(-(walkHalf - body), Math.min(walkHalf - body, across));
    const [cx, cz] = centreOf(from);
    consider(
      cx + Math.trunc((ux * a - uz * c) / 1_000),
      cz + Math.trunc((uz * a + ux * c) / 1_000),
    );
  });
  return best;
}

// How far a point is from the nearest rope (a ring's edge, or a walkway's wall).
export function toRopes(x: number, z: number): number {
  let nearest = Number.POSITIVE_INFINITY;
  centres.forEach(([cx, cz], ring) => {
    if (!inRing(x, z, ring, ringRadius)) return;
    const dx = x - cx;
    const dz = z - cz;
    nearest = Math.min(nearest, ringRadius - isqrt(dx * dx + dz * dz));
  });
  walks.forEach((_, walk) => {
    const [along, across] = onWalk(walk, x, z);
    if (along < ringRadius - 200 || along > centreGap - ringRadius + 200)
      return;
    if (Math.abs(across) > walkHalf) return;
    nearest = Math.min(nearest, walkHalf - Math.abs(across));
  });
  return nearest === Number.POSITIVE_INFINITY ? 0 : nearest;
}

// The fence a move from one point to another crosses (its walkway's index), or -1: the fence is the line across the middle of a walkway.
export function fenceCrossed(
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  for (let walk = 0; walk < walks.length; walk += 1) {
    const [alongA, acrossA] = onWalk(walk, ax, az);
    const [alongB] = onWalk(walk, bx, bz);
    const middle = centreGap / 2;
    if (Math.abs(acrossA) > walkHalf) continue;
    if (
      alongA < middle !== alongB < middle &&
      Math.abs(alongA - middle) < 1_500
    )
      return walk;
  }
  return -1;
}

// Where a fence stands (the middle of its walkway).
export function fenceAt(walk: number): readonly [number, number] {
  const [from, to] = walks[walk] ?? [0, 1];
  const [ax, az] = centreOf(from);
  const [bx, bz] = centreOf(to);
  return [Math.trunc((ax + bx) / 2), Math.trunc((az + bz) / 2)];
}

// The turnbuckle posts: three on the outside of each ring, facing away from the pit.
export const posts: readonly (readonly [number, number])[] = centres.flatMap(
  ([cx, cz]) => {
    const length = isqrt(cx * cx + cz * cz);
    const ox = Math.trunc((cx * 1_000) / length);
    const oz = Math.trunc((cz * 1_000) / length);
    // The outward direction and the same turned 70 degrees each way (cos 70 = 342, sin 70 = 940).
    return [
      [ox, oz],
      [
        Math.trunc((ox * 342 - oz * 940) / 1_000),
        Math.trunc((oz * 342 + ox * 940) / 1_000),
      ],
      [
        Math.trunc((ox * 342 + oz * 940) / 1_000),
        Math.trunc((oz * 342 - ox * 940) / 1_000),
      ],
    ].map(
      ([dx, dz]) =>
        [
          cx + Math.trunc(((dx ?? 0) * (ringRadius - 150)) / 1_000),
          cz + Math.trunc(((dz ?? 0) * (ringRadius - 150)) / 1_000),
        ] as const,
    );
  },
);

// The ladder stands in the main ring, a little toward the entrance; a cage's door is on the main ring's entrance side.
export const ladderAt: readonly [number, number] = [
  0,
  (centres[mainRing]?.[1] ?? 0) - 1_200,
];
export const doorAt: readonly [number, number] = [
  0,
  (centres[mainRing]?.[1] ?? 0) - ringFloor,
];

// Whether a point is near a ring's middle (for an Iron-Node pin).
export const nearMiddle = (x: number, z: number, reach: number): boolean =>
  centres.some(
    ([cx, cz]) => (x - cx) * (x - cx) + (z - cz) * (z - cz) <= reach * reach,
  );

// Where the i-th of n wrestlers starts, by how many teams there are: two teams square off in the main ring; three or more spread over
// the three rings, two to a ring.
export function startOf(
  index: number,
  teamOf: number,
  member: number,
  teams: number,
): readonly [number, number] {
  if (teams === 2) {
    const [cx, cz] = centreOf(mainRing);
    return [
      cx + (teamOf === 0 ? -1_500 : 1_500),
      cz + ([400, -900, 1_500][member % 3] ?? 0),
    ];
  }
  const ring = index % 3;
  const [cx, cz] = centreOf(ring);
  return [cx + (index < 3 ? -900 : 900), cz + (index < 3 ? 300 : -300)];
}
