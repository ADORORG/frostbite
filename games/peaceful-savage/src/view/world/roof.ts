// The shape of the Savage house's shell: one sheet, like a wave caught as it breaks. It is highest over the office at the east end, dips
// low toward the front door, rises again over the kitchen, and at the west end curls right over and comes down to the ground. Its front
// edge (the lip) leans out over the meadow, and from the lip it turns back under itself to the wall in a deep smooth scoop.
const smooth = (from: number, to: number, value: number): number => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

type Knots = readonly (readonly [number, number])[];

// A smooth curve through a few knots.
function through(knots: Knots): (x: number) => number {
  const slope = knots.map((_, k) => {
    const [ax, ay] = knots[Math.max(0, k - 1)] ?? [0, 0];
    const [bx, by] = knots[Math.min(knots.length - 1, k + 1)] ?? [1, 0];
    return (by - ay) / (bx - ax);
  });
  return (x) => {
    let k = 0;
    while (k < knots.length - 2 && x > (knots[k + 1]?.[0] ?? 0)) k += 1;
    const [ax, ay] = knots[k] ?? [0, 0];
    const [bx, by] = knots[k + 1] ?? [1, 0];
    const wide = bx - ax;
    const t = Math.max(0, Math.min(1, (x - ax) / wide));
    const [t2, t3] = [t * t, t * t * t];
    return (
      ay * (2 * t3 - 3 * t2 + 1) +
      by * (3 * t2 - 2 * t3) +
      (slope[k] ?? 0) * wide * (t3 - 2 * t2 + t) +
      (slope[k + 1] ?? 0) * wide * (t3 - t2)
    );
  };
}

export const ends = 12.9;
// The crown of the roof along the house, its front lip, and how far the lip leans out before the wall.
export const crownAt = through([
  [-12.9, 5.3],
  [-10.5, 6.4],
  [-7.6, 6.95],
  [-4, 6.3],
  [0.5, 5.7],
  [4, 6],
  [7.5, 7.15],
  [10.4, 8.05],
  [12.9, 7.6],
]);
export const lipAt = through([
  [-12.9, 4.15],
  [-10.5, 5.3],
  [-7.6, 5.75],
  [-4, 4.95],
  [0, 4],
  [3, 4.05],
  [6, 4.95],
  [9, 6.65],
  [10.8, 6.95],
  [12.9, 5.7],
]);
export const frontAt = through([
  [-12.9, -2.15],
  [-7.6, -2.7],
  [-3, -1.95],
  [0, -1.6],
  [5, -1.45],
  [9.4, -2.3],
  [12.9, -1.5],
]);
export const back = 15.5;

// How high the roof is over any spot of the house.
export function roofAt(x: number, z: number): number {
  const front = frontAt(x);
  const v = Math.max(0, Math.min(1, (z - front) / (back - front)));
  const crown = crownAt(x);
  const low = v < 0.5 ? lipAt(x) : crown - 1.6;
  return low + (crown - low) * Math.sin(Math.PI * v) ** 0.55;
}

export type Spot = readonly [number, number, number];

// The roof past its ends, `a` from the edge of it (0) to where it stops (1), for a line across the house at `z`. At the front of the west
// end it swells out and comes down to the ground; behind that, beside the stair and the windows, it only turns its edge down. At the
// front of the east end it comes down in a fin before the great window.
export function curlAt(side: "east" | "west", a: number, z: number): Spot {
  const s = side === "west" ? -1 : 1;
  const x = s * ends;
  const high = roofAt(x, z);
  const [from, to] = side === "west" ? [1.5, 3.4] : [-0.5, 0.75];
  const near = 1 - smooth(from, to, z);
  const foot = (high - 0.4) * (1 - near) - 0.45 * near;
  const swell = (side === "west" ? 0.62 : 0.55) * near + 0.1;
  const eased = a * a * (3 - 2 * a) * 0.35 + a * 0.65;
  return [
    x +
      s * (Math.sin(Math.min(1, a * 1.08) * Math.PI) * swell + a * 0.12 * near),
    high + (foot - high) * eased,
    z,
  ];
}

// The front edge of the shell from its foot at the west end, up and over the whole house, down to its foot at the east end.
export function lipLine(): readonly Spot[] {
  const west = Array.from({ length: 17 }, (_, k) =>
    curlAt("west", 1 - k / 16, frontAt(-ends)),
  );
  const over = Array.from({ length: 61 }, (_, k): Spot => {
    const x = -ends + ((k + 0.5) / 61.5) * ends * 2;
    return [x, lipAt(x), frontAt(x)];
  });
  const east = Array.from({ length: 17 }, (_, k) =>
    curlAt("east", k / 16, frontAt(ends)),
  );
  return [...west, ...over, ...east];
}

// Where the scoop from each point of the lip meets the wall (across and up): the outline of the wall of the house as it is seen.
export function wallLine(): readonly (readonly [number, number])[] {
  const lip = lipLine();
  const last = lip.length - 1;
  return lip.map(([x, y], k): [number, number] => {
    const t = k / last;
    if (k <= 16) {
      const a = k / 16;
      return [-11.95 + 0.25 * Math.sin(a * Math.PI) * 0, y * 0.86 - 0.05 * a];
    }
    if (k >= last - 16) return [11.98, y * 0.9];
    const down = 0.5 + 0.35 * smooth(0.25, 0.5, t) * smooth(0.75, 0.55, t);
    return [Math.max(-11.95, Math.min(11.98, x * 0.945)), y - down];
  });
}

// The scoop itself: from a point of the lip (`q` 0) back and round to the wall (1).
export function scoopAt(
  lip: Spot,
  wall: readonly [number, number],
  q: number,
): Spot {
  const turn = (q * Math.PI) / 2;
  const [x, y, z] = lip;
  const over = 1 - Math.cos(turn);
  // A hand's breadth inside the tiles from the start, so the two never lie in one place.
  const away = Math.hypot(wall[0] - x, wall[1] - y) || 1;
  const within = 0.1 * Math.min(1, q * 7) * (1 - over);
  return [
    x + (wall[0] - x) * (over + within / away),
    y + (wall[1] - y) * (over + within / away),
    z - z * Math.sin(turn),
  ];
}
