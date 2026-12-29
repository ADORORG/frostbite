import { Matrix4, Quaternion, Vector3 } from "three";

import { joints } from "./joints.ts";

// How a body is proportioned against the adult the joints are written for: each part of the skeleton scales by its own factor.
export interface Proportions {
  readonly arms: number;
  readonly feet: number;
  readonly hands: number;
  readonly head: number;
  readonly legs: number;
  readonly torso: number;
  readonly width: number;
}

// The body the animals' heads were sculpted on.
export const sculpted: Proportions = {
  arms: 1.05,
  feet: 1.2,
  hands: 1.4,
  head: 1.34,
  legs: 0.93,
  torso: 1.04,
  width: 1.1,
};

// The skeleton in the pose it is bound in: each joint's offset in its parent's frame, the turn it rests in, and where it is in the
// body's space (the root on the ground at the origin).
export interface Frame {
  readonly local: readonly Vector3[];
  readonly position: readonly Vector3[];
  readonly proportions: Proportions;
  readonly rest: readonly Quaternion[];
  readonly world: readonly Matrix4[];
}

const partOf: Readonly<Record<string, keyof Proportions>> = {
  ankle: "legs",
  brow: "head",
  cape: "torso",
  chest: "torso",
  clavicle: "torso",
  elbow: "arms",
  eye: "head",
  forearm: "arms",
  head: "head",
  hem: "torso",
  hip: "torso",
  jaw: "head",
  knee: "legs",
  lid: "head",
  mouth: "head",
  neck: "torso",
  shoulder: "torso",
  spine1: "torso",
  spine2: "torso",
  toes: "feet",
  wrist: "arms",
};
const broad = new Set(["clavicle", "hip", "shoulder"]);
const zAxis = new Vector3(0, 0, 1);

// The scaled offset of a joint: its part's factor, and the body's width across for the joints that set how broad it is.
function offsetOf(
  name: string,
  at: readonly [number, number, number],
  proportions: Proportions,
): Vector3 {
  const base = name.replace(/[LR]$/, "");
  if (base === "pelvis")
    return new Vector3(
      0,
      0.08 * proportions.feet +
        0.84 * proportions.legs +
        0.06 * proportions.torso,
      0,
    );
  const part = partOf[base] ?? "hands";
  const factor = proportions[part];
  return new Vector3(
    at[0] * (broad.has(base) ? proportions.width : factor),
    at[1] * factor,
    at[2] * factor,
  );
}

export function frameOf(proportions: Proportions): Frame {
  const local: Vector3[] = [];
  const rest: Quaternion[] = [];
  const world: Matrix4[] = [];
  const position: Vector3[] = [];
  const indexOf = new Map<string, number>();
  for (const spec of joints) {
    const offset = offsetOf(spec.name, spec.at, proportions);
    const turn = new Quaternion().setFromAxisAngle(zAxis, spec.rest);
    const parent =
      spec.parent === null ? undefined : world[indexOf.get(spec.parent) ?? 0];
    const own = new Matrix4().compose(offset, turn, new Vector3(1, 1, 1));
    const matrix =
      parent === undefined ? own : new Matrix4().multiplyMatrices(parent, own);
    indexOf.set(spec.name, local.length);
    local.push(offset);
    rest.push(turn);
    world.push(matrix);
    position.push(new Vector3().setFromMatrixPosition(matrix));
  }
  return { local, position, proportions, rest, world };
}
