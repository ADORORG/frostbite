import { Quaternion, Vector3 } from "three";

import type { Frame } from "./frame.ts";
import { at } from "./joints.ts";

// A wrestler as a sculptor's clay: soft elements (balls, capsules, ellipsoids) whose fields add up, the skin being where the sum reaches
// the threshold, exactly as Blender's metaballs work. Each element follows one or more joints, colours its region of the skin (a top's
// chest, the trunks, the kneepads, the boots...) and grows by its share of each build (broad shoulders, a feminine figure, muscle, a
// belly), so one melted body serves every wrestler from the leanest cruiserweight to the roundest super heavyweight.
export const threshold = 0.6;

export const regions = [
  "skin",
  "hand",
  "chest",
  "belly",
  "sleeve",
  "forearm",
  "cuff",
  "trunks",
  "thigh",
  "knee",
  "shin",
  "boots",
  "belt",
  "muzzle",
  "horn",
] as const;
export type Region = (typeof regions)[number];

export const grows = ["broad", "feminine", "muscle", "belly"] as const;
export type Grow = Readonly<Record<(typeof grows)[number], number>>;
export const plain: Grow = { belly: 0, broad: 0, feminine: 0, muscle: 0 };

export interface Element {
  readonly bones: readonly (readonly [number, number])[];
  readonly centre: Vector3;
  readonly grow: Grow;
  readonly half: number;
  readonly kind: "ball" | "capsule" | "ellipsoid";
  readonly negative: boolean;
  readonly radii: Vector3;
  readonly radius: number;
  readonly region: Region;
  readonly stiffness: number;
  readonly turn: Quaternion;
}

export interface Options {
  readonly bones: readonly (readonly [string, number])[];
  readonly grow?: Partial<Grow>;
  readonly negative?: boolean;
  readonly region?: Region;
  readonly stiffness?: number;
}

// How far a field reaches for the skin to stand `visible` out from the element's core.
export const reachFor = (visible: number, stiffness: number): number =>
  visible / Math.sqrt(1 - Math.cbrt(threshold / stiffness));

const xAxis = new Vector3(1, 0, 0);
export const yAxis = new Vector3(0, 1, 0);
const one = new Vector3(1, 1, 1);

function element(
  kind: Element["kind"],
  centre: Vector3,
  size: { half: number; radii: Vector3; visible: number; turn: Quaternion },
  options: Options,
): Element {
  const stiffness = options.stiffness ?? 3;
  return {
    bones: options.bones.map(([name, weight]) => [at(name), weight] as const),
    centre,
    grow: { ...plain, ...options.grow },
    half: size.half,
    kind,
    negative: options.negative ?? false,
    radii: size.radii,
    radius: reachFor(size.visible, stiffness),
    region: options.region ?? "skin",
    stiffness,
    turn: size.turn,
  };
}

export const ball = (
  centre: Vector3,
  visible: number,
  options: Options,
): Element =>
  element(
    "ball",
    centre,
    { half: 0, radii: one, turn: new Quaternion(), visible },
    options,
  );

export function capsule(
  from: Vector3,
  to: Vector3,
  visible: number,
  options: Options,
): Element {
  const axis = to.clone().sub(from);
  const length = axis.length();
  const turn = new Quaternion().setFromUnitVectors(
    xAxis,
    length > 0 ? axis.normalize() : xAxis,
  );
  return element(
    "capsule",
    from.clone().add(to).multiplyScalar(0.5),
    { half: length / 2, radii: one, turn, visible },
    options,
  );
}

export const ellipsoid = (
  centre: Vector3,
  radii: Vector3,
  options: Options,
  turn = new Quaternion(),
): Element =>
  element("ellipsoid", centre, { half: 0, radii, turn, visible: 1 }, options);

// Where a joint stands in the bound pose.
export const jointAt = (frame: Frame, name: string): Vector3 =>
  (frame.position[at(name)] ?? new Vector3()).clone();
export const v = (x: number, y: number, z: number): Vector3 =>
  new Vector3(x, y, z);
