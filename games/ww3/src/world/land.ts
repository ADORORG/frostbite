import { courts } from "./town-map.ts";

// The island the town stands on, all of it open to walk: how high the ground is anywhere, where the shore runs, how deep the sea is, and
// what the ground is made of. The town in the middle is level; past its last buildings the land rolls up into hills, Mt. WAGMI stands to
// the north-west, and beaches run down all round into a warm shallow sea. Nothing here is in the rules: walking decides nothing.

export const seaLevel = -0.75;
// How far down the sea's floor is, and how far out the tide turns a swimmer back (metres past the shore).
const seaFloor = -2.6;
export const tide = { starts: 46, turns: 70 } as const;

// Mt. WAGMI: its middle, how far its foot reaches and how high its crown is, and the ways across it: `face` out toward the town, `across`
// along the face, to the right as the town sees it.
export const mountainAt = { x: -84, z: -112 } as const;
const reach = Math.hypot(mountainAt.x, mountainAt.z);
export const face = { x: -mountainAt.x / reach, z: -mountainAt.z / reach };
export const across = { x: face.z, z: -face.x };
export const mountainFoot = 60;
export const crown = 34;

const smooth = (from: number, to: number, value: number): number => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const apart = (a: number, b: number): number =>
  Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const swell = (angle: number, at: number, wide: number): number =>
  Math.exp(-((apart(angle, at) / wide) ** 2));

// How far from the middle of town the shore is, going out at `angle`: round, with bays and heads; further out behind the mountain, and
// close in by the Waterfront.
const mountainWay = Math.atan2(mountainAt.z, mountainAt.x);
export const shoreAt = (angle: number): number =>
  130 +
  8 * Math.sin(angle * 3 + 1) +
  4 * Math.sin(angle * 7 + 0.6) +
  86 * swell(angle, mountainWay, 0.66) -
  30 * swell(angle, Math.PI / 6, 0.42);

// Metres in from the shore at a point (less than nothing: out at sea).
export const inlandAt = (x: number, z: number): number =>
  shoreAt(Math.atan2(z, x)) - Math.hypot(x, z);

// The hill over the level ground it stands on.
function mountainHeight(x: number, z: number): number {
  const dx = x - mountainAt.x;
  const dz = z - mountainAt.z;
  const u = dx * face.x + dz * face.z;
  const v = dx * across.x + dz * across.z;
  const t = Math.hypot(u + 4, v * 0.9) / mountainFoot;
  if (t >= 1) return 0;
  const rise = (1 - t * t) ** 2;
  const ridges =
    2.4 * Math.sin(u * 0.19 + 1.3) * Math.sin(v * 0.16 + 0.4) +
    1.3 * Math.sin(u * 0.43 + v * 0.29) +
    0.7 * Math.sin(v * 0.61 - u * 0.22);
  return crown * rise + ridges * Math.sqrt(rise);
}

// How hilly it is at a point (0 to 1): not in town, nor at the mountain's foot, nor on the beach; and gentle over the Farmland's fields.
const townSide = 100;
function hilly(x: number, z: number, inland: number): number {
  const out = smooth(townSide, townSide + 26, Math.hypot(x, z));
  const clear = smooth(
    mountainFoot + 2,
    mountainFoot + 26,
    Math.hypot(x - mountainAt.x, z - mountainAt.z),
  );
  const farm = courts[4];
  const fields =
    farm === undefined
      ? 0
      : 1 - smooth(60, 90, Math.hypot(x - farm.x * 2, z - farm.z * 2));
  return out * clear * smooth(8, 34, inland) * (1 - fields * 0.7);
}

// How high the ground is before it is laid out in squares.
function rawHeight(x: number, z: number): number {
  const inland = inlandAt(x, z);
  const beach =
    seaFloor +
    (0 - seaFloor) * smooth(-34, 16, inland) +
    0.05 * Math.sin(x * 0.7) * Math.sin(z * 0.6) * smooth(20, 2, inland);
  const much = hilly(x, z, inland);
  const hills =
    much === 0
      ? 0
      : 5.4 +
        3.6 * Math.sin(x * 0.062 + 0.8) * Math.cos(z * 0.055 - 0.4) +
        2.2 * Math.sin(x * 0.11 - z * 0.09 + 2) +
        0.7 * Math.sin(x * 0.31 + z * 0.23);
  return beach + hills * much + mountainHeight(x, z);
}

// The ground is drawn as a sheet of two-metre squares, each cut corner to corner, and stood on as it is drawn, so no foot floats or sinks.
export const sheet = { across: 192, deep: 198, step: 2, x: -234, z: -234 };
const heights = new Float32Array((sheet.across + 1) * (sheet.deep + 1));
for (let row = 0; row <= sheet.deep; row += 1)
  for (let col = 0; col <= sheet.across; col += 1)
    heights[row * (sheet.across + 1) + col] = rawHeight(
      sheet.x + col * sheet.step,
      sheet.z + row * sheet.step,
    );
// The height at a corner of the sheet's squares.
export const cornerAt = (col: number, row: number): number =>
  heights[row * (sheet.across + 1) + col] ?? seaFloor;

// The height of the ground (metres; the town's is 0), under water as well as over it.
export function heightAt(x: number, z: number): number {
  const u = (x - sheet.x) / sheet.step;
  const v = (z - sheet.z) / sheet.step;
  const col = Math.floor(u);
  const row = Math.floor(v);
  if (col < 0 || row < 0 || col >= sheet.across || row >= sheet.deep)
    return rawHeight(x, z);
  const a = u - col;
  const b = v - row;
  const near = cornerAt(col, row);
  const far = cornerAt(col + 1, row + 1);
  return a > b
    ? near + (cornerAt(col + 1, row) - near) * (a - b) + (far - near) * b
    : near + (cornerAt(col, row + 1) - near) * (b - a) + (far - near) * a;
}

// The Waterfront's pier: planks out over the water, from the beach (metres from the middle of town, out along its angle).
export const pier = {
  angle: Math.PI / 6,
  from: 92,
  half: 1.9,
  high: 0.32,
  to: 134,
} as const;
export function onPier(x: number, z: number, spare = 0): boolean {
  const along = x * Math.cos(pier.angle) + z * Math.sin(pier.angle);
  const side = -x * Math.sin(pier.angle) + z * Math.cos(pier.angle);
  return (
    along > pier.from - spare &&
    along < pier.to + spare &&
    Math.abs(side) < pier.half + spare
  );
}

// How deep the water is at a point (0 on land).
export const depthAt = (x: number, z: number): number =>
  Math.max(0, seaLevel - heightAt(x, z));

// What there is to stand on at a point: the ground, or the pier's planks.
export const floorAt = (x: number, z: number): number =>
  onPier(x, z) ? Math.max(pier.high, heightAt(x, z)) : heightAt(x, z);

// How high a body so tall stands at a point: on the ground, or, where the water is over its chest, afloat with its chest at the surface.
export const footingAt = (x: number, z: number, tall = 1.75): number =>
  onPier(x, z)
    ? floorAt(x, z)
    : Math.max(heightAt(x, z), seaLevel - tall * 0.72);

// How steep the ground is going from a point along (dx, dz), a unit way: metres up for each metre on.
export const slopeAlong = (
  x: number,
  z: number,
  dx: number,
  dz: number,
): number =>
  heightAt(x + dx * 0.5, z + dz * 0.5) - heightAt(x - dx * 0.5, z - dz * 0.5);
