import { BufferAttribute, CapsuleGeometry, Color, Vector3 } from "three";

export const yellow = new Color("#ffd83a");

// The body: a capsule bent hard round an arc into a deep crescent (its ends sweeping round about a hundred and sixty degrees), ridged
// along its length as a banana is, swelling in the middle, narrowing at the top to a stalk and blunt at the bottom tip, and coloured
// yellow going green toward the stalk.
const arc = 0.21;
const halfLength = 0.295;
const bodyRadius = 0.085;

// Where a point of the straight body (x across, y up its length, z out of its front) lands once bent: it curves sideways, so the
// crescent shows from the front, where its face is.
export function bend(x: number, y: number, z: number, into: Vector3): Vector3 {
  const turn = y / arc;
  return into.set(
    (arc + x) * Math.cos(turn) - arc,
    (arc + x) * Math.sin(turn),
    z,
  );
}

const girth = (t: number): number => {
  const swell = 1 - 0.3 * t * t;
  if (t > 0.7) return swell * Math.max(0.32, 1 - (t - 0.7) * 2.4);
  return t < -0.8 ? swell * 0.85 : swell;
};

export function bodyShape(): CapsuleGeometry {
  const shape = new CapsuleGeometry(
    bodyRadius,
    (halfLength - bodyRadius) * 2,
    8,
    20,
    18,
  );
  const position = shape.getAttribute("position");
  const colours = new Float32Array(position.count * 3);
  const unripe = new Color("#c8e04a");
  const stalk = new Color("#6e7a2a");
  const tip = new Color("#4a3216");
  const paint = new Color();
  const bent = new Vector3();
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    const t = y / halfLength;
    const round = Math.atan2(position.getZ(i), position.getX(i));
    // Five soft ridges along it.
    const size = girth(t) * (1 + 0.07 * Math.cos(round * 5));
    bend(position.getX(i) * size, y, position.getZ(i) * size, bent);
    position.setXYZ(i, bent.x, bent.y, bent.z);
    paint.copy(yellow);
    if (t > 0.45) paint.lerp(unripe, Math.min(0.45, (t - 0.45) * 1.2));
    if (t > 0.84) paint.lerp(stalk, Math.min(1, (t - 0.84) / 0.1));
    if (t < -0.86) paint.lerp(tip, Math.min(1, (-t - 0.86) / 0.1));
    paint.toArray(colours, i * 3);
  }
  shape.setAttribute("color", new BufferAttribute(colours, 3));
  shape.computeVertexNormals();
  return shape;
}

// Where the eyes, pupils, legs and arms sit on the bent body, left then right.
const pair = (at: (side: number) => [number, number, number]): Vector3[] =>
  [-1, 1].map((side) => bend(...at(side), new Vector3()));
export const eyesAt = pair((side) => [side * 0.036, 0.085, bodyRadius * 0.96]);
export const pupilsAt = pair((side) => [
  side * 0.036,
  0.085,
  bodyRadius + 0.026,
]);
export const legsAt = pair(() => [0, -0.17, -0.01]).map((at, side) =>
  at.setX(at.x + (side * 2 - 1) * 0.034),
);
export const armsAt = pair((side) => [side * bodyRadius * 0.95, 0, 0]);
