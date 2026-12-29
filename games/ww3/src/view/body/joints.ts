// The skeleton every person in ZoriginZ is built on: 66 joints, from the root on the ground to each finger's last knuckle, the eyes, their
// lids, the brows, the jaw, the corners of the mouth, and two that only cloth follows (a hem and a cape). Each joint has its parent, its
// offset from the parent in the parent's frame (metres, for an adult standing 1.75 m, facing +z; the person's left is +x), a turn it
// rests in (the arms hang 45 degrees out and the legs 3, so the body is bound with its limbs apart), and its limits: how far it may turn
// from that rest about each axis. Ball joints (shoulders, hips, neck, wrists) turn every way within their range; hinges (elbows, knees,
// fingers) only one way, so no pose can break a body.
export interface JointSpec {
  readonly at: readonly [number, number, number];
  readonly limits: readonly [Range, Range, Range];
  readonly name: string;
  readonly parent: string | null;
  // The turn about z the joint rests in, in radians.
  readonly rest: number;
}

export type Range = readonly [number, number];

// One row a joint: name, parent, offset x y z, then the low and high limit about x, y and z (degrees), then the rest turn about z
// (degrees). A sided row is written for the left; the right mirrors it: x, the y and z limits and the rest turn change sign.
const centre = `
root - 0 0 0 -180 180 -180 180 -180 180 0
pelvis root 0 .98 0 -40 40 -45 45 -25 25 0
spine1 pelvis 0 .1 -.01 -30 40 -25 25 -20 20 0
spine2 spine1 0 .12 0 -25 35 -25 25 -20 20 0
chest spine2 0 .13 .01 -20 30 -20 20 -15 15 0
neck chest 0 .14 -.01 -40 45 -55 55 -30 30 0
head neck 0 .08 .01 -35 35 -45 45 -25 25 0
jaw head 0 .025 .045 0 25 0 0 0 0 0
hem pelvis 0 -.12 0 -45 45 -10 10 -25 25 0
cape chest 0 .12 -.12 -10 75 -15 15 -20 20 0`;
const sided = `
eye head .031 .075 .075 -25 25 -35 35 0 0 0
lid head .031 .075 .075 -10 75 0 0 0 0 0
brow head .034 .1 .085 -20 20 0 0 -25 25 0
mouth head .021 .033 .094 0 0 0 0 -35 35 0
clavicle chest .03 .16 -.01 -15 15 -20 20 -10 30 0
shoulder clavicle .15 -.02 -.01 -175 60 -90 90 -60 130 45
elbow shoulder 0 -.29 0 -150 0 0 0 0 0 0
forearm elbow 0 -.13 0 0 0 -90 90 0 0 0
wrist forearm 0 -.13 0 -30 25 0 0 -70 70 0
thumb1 wrist -.008 -.03 .03 -40 40 -30 30 -45 20 0
thumb2 thumb1 0 -.032 .012 0 0 0 0 -70 10 0
thumb3 thumb2 0 -.028 .006 0 0 0 0 -80 10 0
index1 wrist 0 -.09 .033 -15 15 0 0 -95 25 0
index2 index1 0 -.045 0 0 0 0 0 -110 0 0
index3 index2 0 -.027 0 0 0 0 0 -80 0 0
middle1 wrist 0 -.092 .011 -15 15 0 0 -95 25 0
middle2 middle1 0 -.049 0 0 0 0 0 -110 0 0
middle3 middle2 0 -.029 0 0 0 0 0 -80 0 0
ring1 wrist 0 -.09 -.011 -15 15 0 0 -95 25 0
ring2 ring1 0 -.045 0 0 0 0 0 -110 0 0
ring3 ring2 0 -.027 0 0 0 0 0 -80 0 0
pinky1 wrist 0 -.084 -.033 -15 15 0 0 -95 25 0
pinky2 pinky1 0 -.035 0 0 0 0 0 -110 0 0
pinky3 pinky2 0 -.021 0 0 0 0 0 -80 0 0
hip pelvis .1 -.06 0 -120 40 -45 45 -35 45 3
knee hip 0 -.42 .01 0 150 0 0 0 0 0
ankle knee 0 -.42 -.02 -45 50 -20 20 -25 25 0
toes ankle 0 -.06 .12 -60 35 0 0 0 0 0`;

const radians = (degrees: number): number => (degrees * Math.PI) / 180;
const rows = (table: string): string[] =>
  table.split("\n").filter((row) => row.trim() !== "");
const words = (row: string): string[] => row.trim().split(/\s+/);
const sidedNames = new Set(rows(sided).map((row) => words(row)[0] ?? ""));

function parse(row: string, side: "" | "L" | "R"): JointSpec {
  const [name = "", parent = "-", ...rest] = words(row);
  const value = (index: number): number => Number(rest[index] ?? 0);
  const s = side === "R" ? -1 : 1;
  const range = (low: number, high: number, mirror: boolean): Range =>
    mirror && s < 0
      ? [radians(-high), radians(-low)]
      : [radians(low), radians(high)];
  const owned = (joint: string): string =>
    sidedNames.has(joint) ? `${joint}${side}` : joint;
  return {
    at: [value(0) * s, value(1), value(2)],
    limits: [
      range(value(3), value(4), false),
      range(value(5), value(6), true),
      range(value(7), value(8), true),
    ],
    name: owned(name),
    parent: parent === "-" ? null : owned(parent),
    rest: radians(value(9)) * s,
  };
}

export const joints: readonly JointSpec[] = [
  ...rows(centre).map((row) => parse(row, "")),
  ...(["L", "R"] as const).flatMap((side) =>
    rows(sided).map((row) => parse(row, side)),
  ),
];

export const jointIndex: ReadonlyMap<string, number> = new Map(
  joints.map((spec, index) => [spec.name, index]),
);

// The index of a joint by name. Every name the view asks for is a joint, so an unknown name (a mistake) answers the root.
export const at = (name: string): number => jointIndex.get(name) ?? 0;

// Clamps a turn about each axis to the joint's limits.
export function clampJoint(
  spec: JointSpec,
  x: number,
  y: number,
  z: number,
): readonly [number, number, number] {
  const [lx, ly, lz] = spec.limits;
  const clamp = (value: number, [low, high]: Range): number =>
    Math.min(high, Math.max(low, value));
  return [clamp(x, lx), clamp(y, ly), clamp(z, lz)];
}
