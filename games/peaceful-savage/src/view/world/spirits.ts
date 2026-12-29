import {
  BufferGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Quaternion,
  SphereGeometry,
  Uint16BufferAttribute,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import type { HeroId } from "../../rules/constants.ts";
import {
  bindingsOf,
  coarser,
  people,
  placeOf,
  shapeOf,
} from "../body/people.ts";
import { noise } from "../palette.ts";
import { danceJoint } from "./spirit-steps.ts";

// The ancestors as they are seen when they come home: people, whole, drawn in gold light (bright where a cheek, a fold or a hand turns
// away from the eye, clear through the middle). There are three of them to look at: a mother with a great crown of hair, a father in a
// long robe with his locs standing up, and a grandmother in a tall headwrap; a gathering is
// made of many of each (gathering.ts).

// What a shape hangs on: so much of it on each of some joints, by how high it is and which side.
type Hung = (x: number, y: number) => readonly (readonly [string, number])[];
const on =
  (joint: string): Hung =>
  () => [[joint, 1]];
// A long robe goes with the hips, and lower down with whichever leg is under it.
const robed: Hung = (x, y) => {
  const leg = Math.max(0, Math.min(1, (0.85 - y) / 0.4)) * 0.75;
  const low = leg * Math.max(0, Math.min(1, (0.5 - y) / 0.25)) * 0.7;
  const left = Math.max(0, Math.min(1, 0.5 + x * 3));
  const back = Math.max(0, Math.min(1, (y - 0.95) / 0.25));
  return [
    ["pelvis", (1 - leg) * (1 - back)],
    ["chest", (1 - leg) * back],
    ["hipL", (leg - low) * left],
    ["hipR", (leg - low) * (1 - left)],
    ["kneeL", low * left],
    ["kneeR", low * (1 - left)],
  ];
};

// Only where it is, which way it faces and what it hangs on, so shapes of every make can be joined.
function plainOf(shape: BufferGeometry, hung?: Hung): BufferGeometry {
  const plain = new BufferGeometry();
  if (hung === undefined) {
    plain.setAttribute("bone", shape.getAttribute("skinIndex"));
    plain.setAttribute("much", shape.getAttribute("skinWeight"));
  } else {
    const at = shape.getAttribute("position");
    const bone = new Uint16Array(at.count * 4);
    const much = new Float32Array(at.count * 4);
    for (let i = 0; i < at.count; i += 1) {
      const most = [...hung(at.getX(i), at.getY(i))]
        .sort(([, a], [, b]) => b - a)
        .slice(0, 4);
      const all = most.reduce((sum, [, share]) => sum + share, 0);
      most.forEach(([joint, share], k) => {
        bone[i * 4 + k] = danceJoint(joint);
        much[i * 4 + k] = share / Math.max(1e-6, all);
      });
    }
    plain.setAttribute("bone", new Uint16BufferAttribute(bone, 4));
    plain.setAttribute("much", new Float32BufferAttribute(much, 4));
  }
  plain.setAttribute("position", shape.getAttribute("position"));
  plain.setAttribute("normal", shape.getAttribute("normal"));
  plain.setIndex(shape.index);
  return plain;
}

const headOf = (hero: HeroId): Vector3 => {
  const person = people[hero];
  const head = bindingsOf(person).get("head")?.invert();
  const centre = placeOf(person.hair.centre);
  return head === undefined ? centre : centre.applyMatrix4(head);
};

function bodyOf(
  hero: HeroId,
  wears: readonly string[],
  fine: boolean,
): BufferGeometry[] {
  const { names, parts } = people[hero];
  const joints = names.map(danceJoint);
  return parts
    .filter(({ name }) => wears.includes(name))
    .map((part) =>
      plainOf(
        coarser(
          shapeOf(part, (packed) => joints[packed] ?? 0),
          (part.name === "face" ? 0.01 : 0.021) * (fine ? 1 : 2.7),
        ),
      ),
    );
}

// A shape turned on a wheel and then gathered into folds, deeper toward its hem.
function folded(
  outline: readonly (readonly [number, number])[],
  folds: number,
  deep: number,
  hung: Hung,
): BufferGeometry {
  const shape = new LatheGeometry(
    outline.map(([r, y]) => new Vector2(r, y)),
    folds * 6,
  );
  const at = shape.getAttribute("position");
  const top = Math.max(...outline.map(([, y]) => y));
  const foot = Math.min(...outline.map(([, y]) => y));
  for (let i = 0; i < at.count; i += 1) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const down = (top - y) / Math.max(0.001, top - foot);
    const much =
      1 + deep * down * Math.sin(Math.atan2(z, x) * folds + Math.sin(y * 3));
    at.setXYZ(i, x * much, y, z * much * 0.86);
  }
  shape.computeVertexNormals();
  return plainOf(shape, hung);
}

// Hair of so many tufts round a head, each standing out from it: round ones for a cloud of curls, long ones for locs.
function tufts(
  fine: boolean,
  many: number,
  size: number,
  long: number,
  far: Vector3,
  seed: number,
): BufferGeometry[] {
  const random = noise(seed);
  const up = new Vector3(0, 1, 0);
  const count = fine ? many : Math.round(many / 4);
  return Array.from({ length: count }, (_, k) => {
    const high = 1 - ((k + 0.5) / count) * 1.35;
    const a = k * 2.39996;
    const flat = Math.sqrt(Math.max(0, 1 - high * high));
    const way = new Vector3(Math.cos(a) * flat, high, Math.sin(a) * flat);
    const one = new SphereGeometry(
      size * (0.8 + random() * 0.45) * (fine ? 1 : 1.8),
      fine ? 6 : 4,
      fine ? 4 : 3,
    );
    one.scale(1, long * (0.8 + random() * 0.4), 1);
    one.applyQuaternion(new Quaternion().setFromUnitVectors(up, way));
    one.translate(way.x * far.x, way.y * far.y, way.z * far.z);
    return plainOf(one, on("head"));
  });
}

const placed = (
  shapes: readonly BufferGeometry[],
  at: Vector3,
): BufferGeometry[] => shapes.map((shape) => shape.translate(at.x, at.y, at.z));

// Whose body each of the three has.
export const bodies: readonly HeroId[] = ["heerah", "ali", "heerah"];
const makes: readonly ((fine: boolean) => BufferGeometry[])[] = [
  // A mother: her hair a great cloud.
  (fine) => [
    ...bodyOf("heerah", ["face", "bare", "arms", "top", "bottom"], fine),
    ...placed(
      tufts(fine, 120, 0.052, 1, new Vector3(0.19, 0.17, 0.165), 3),
      headOf("heerah").add(new Vector3(0, 0.07, -0.035)),
    ),
  ],
  // A father: a long robe, and his locs standing up.
  (fine) => [
    ...bodyOf("ali", ["face", "bare", "top"], fine),
    folded(
      [
        [0.4, 0.02],
        [0.37, 0.3],
        [0.29, 0.75],
        [0.215, 1.1],
        [0.2, 1.24],
      ],
      9,
      0.1,
      robed,
    ),
    ...placed(
      tufts(fine, 70, 0.014, 5.2, new Vector3(0.13, 0.17, 0.13), 5),
      headOf("ali").add(new Vector3(0, 0.03, -0.02)),
    ),
  ],
  // A grandmother: a tall wrap round her head, and a shawl.
  (fine) => [
    ...bodyOf("heerah", ["face", "bare", "arms", "top", "bottom"], fine),
    ...placed(
      [
        folded(
          [
            [0.088, -0.005],
            [0.108, 0.03],
            [0.112, 0.08],
            [0.135, 0.15],
            [0.13, 0.22],
            [0.07, 0.27],
            [0, 0.275],
          ],
          7,
          -0.05,
          on("head"),
        ),
      ],
      headOf("heerah").add(new Vector3(0, 0.035, -0.02)),
    ),
    folded(
      [
        [0.27, 1.02],
        [0.25, 1.16],
        [0.2, 1.31],
        [0.1, 1.41],
      ],
      8,
      0.09,
      on("chest"),
    ),
  ],
];

// One shape for each of the three, made when a gathering first needs them; far simpler ones where the picture is drawn in software.
const known = new Map<boolean, readonly BufferGeometry[]>();
export function spiritShapes(fine: boolean): readonly BufferGeometry[] {
  const made =
    known.get(fine) ??
    makes.map((make) => {
      const parts = make(fine);
      return mergeGeometries(parts) ?? parts[0] ?? new SphereGeometry(0.3);
    });
  known.set(fine, made);
  return made;
}
