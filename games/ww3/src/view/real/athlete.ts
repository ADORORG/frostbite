import { Matrix4, Quaternion, Vector3 } from "three";

import type { Frame, Proportions } from "../body/frame.ts";
import { at, joints } from "../body/joints.ts";
import athletes from "./data/athletes.json" with { type: "json" };
import type { PackedSheet, PackedSurface, Shares } from "./sheets.ts";
import { num } from "./num.ts";

// The athletes as packed, and the skeleton somebody grown from them has: every joint where that body's own is, in the turns the game's poses
// are written for.
export type Sex = "f" | "m";
type Places = Readonly<Record<string, readonly number[] | undefined>>;

export interface PackedAthlete {
  readonly at: Places;
  readonly builds: Readonly<Record<string, Places | undefined>>;
  readonly eyes: readonly (readonly number[])[];
  readonly eyesMove: Readonly<
    Record<string, readonly (readonly number[])[] | undefined>
  >;
  readonly hairCentre: readonly number[];
  readonly height: number;
  readonly mouth: PackedSheet & {
    readonly lash: PackedSurface;
    readonly teeth: PackedSurface;
  };
  readonly skin: PackedSheet;
  readonly skull: {
    readonly centre: readonly number[];
    readonly radii: readonly number[];
  };
  // Half the space between the eyes: heads are measured in it.
  readonly unit: number;
  readonly wears: Readonly<Record<string, PackedSheet | undefined>>;
}

interface Athletes {
  readonly joints: readonly string[];
  readonly looks: readonly string[];
  readonly picture: string;
  readonly sexes: Readonly<Record<Sex, PackedAthlete>>;
  readonly skin: Readonly<Record<"arms" | "bare" | "face", PackedSurface>>;
}
export const packed: Athletes = athletes;

// Where each joint the pack names is in the skeleton.
export const boneOf = Uint16Array.from(packed.joints, at);

const zAxis = new Vector3(0, 0, 1);

const summed = (
  still: readonly number[],
  moves: (name: string) => readonly number[] | undefined,
  shares: Shares,
): number[] =>
  Object.entries(shares).reduce(
    (sum, [name, share]) => {
      const move = moves(name);
      return move === undefined
        ? sum
        : sum.map((n, axis) => n + num(move, axis) * share);
    },
    [...still],
  );

// What on a head is where the head was sculpted, on somebody who is not a person.
const sculpted = /^(brow|eye|jaw|lid|mouth)/;

// `size`: how large a head that is not a person's is (none for a person).
export function frameFrom(
  one: PackedAthlete,
  shares: Shares,
  size?: number,
): Frame {
  const local: Vector3[] = [];
  const rest: Quaternion[] = [];
  const world: Matrix4[] = [];
  const position: Vector3[] = [];
  const unit = new Vector3(1, 1, 1);
  for (const spec of joints) {
    const [x = 0, y = 0, z = 0] = summed(
      one.at[spec.name] ?? [],
      (name) => one.builds[name]?.[spec.name],
      shares,
    );
    const offset =
      size !== undefined && sculpted.test(spec.name)
        ? new Vector3(...spec.at).multiplyScalar(size)
        : new Vector3(x, y, z);
    const turn = new Quaternion().setFromAxisAngle(zAxis, spec.rest);
    const own = new Matrix4().compose(offset, turn, unit);
    const parent = spec.parent === null ? undefined : world[at(spec.parent)];
    const matrix =
      parent === undefined ? own : new Matrix4().multiplyMatrices(parent, own);
    local.push(offset);
    rest.push(turn);
    world.push(matrix);
    position.push(new Vector3().setFromMatrixPosition(matrix));
  }
  // How it is proportioned beside the body everything worn or carried was measured for.
  const long = (joint: string, was: number): number =>
    (local[at(joint)]?.length() ?? was) / was;
  const proportions: Proportions = {
    arms: long("elbowL", 0.29),
    feet: 1,
    hands: 1.05,
    head: size ?? 1,
    legs: long("kneeL", 0.42),
    torso:
      ((position[at("neck")]?.y ?? 1.5) - (position[at("pelvis")]?.y ?? 1)) /
      0.49,
    width: (position[at("shoulderL")]?.x ?? 0.19) / 0.19,
  };
  return { local, position, proportions, rest, world };
}

export const eyesFrom = (
  one: PackedAthlete,
  shares: Shares,
): readonly (readonly number[])[] =>
  one.eyes.map((eye, side) =>
    summed(eye, (name) => one.eyesMove[name]?.[side], shares),
  );
