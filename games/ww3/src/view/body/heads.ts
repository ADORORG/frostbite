import { Vector3 } from "three";

import type { Species } from "../../roster/looks.ts";
import type { Frame } from "./frame.ts";
import { tables } from "./head-tables.ts";
import {
  ball,
  capsule,
  ellipsoid,
  jointAt,
  regions,
  type Element,
  type Options,
  type Region,
} from "./shape.ts";

// Every species' head, sculpted in the head's finer pass on top of the same neck: a person's skull, cheeks, nose, jaw and ears; a dog's
// snout and pricked ears; a frog's wide mouth and the bumps its eyes sit in; a dragon's horns. Each element is one line, in head units
// (metres for an adult head, before the head's own scale), from the head joint: "b" a ball (x y z radius), "c" a capsule (x y z to x y z,
// radius), "e" an ellipsoid (x y z, radii); then its region and the joints it follows ("head", "jaw", or shares like "head:.6,jaw:.4");
// "neg" carves instead of adding, "hard" keeps an edge crisp. A line starting "2" is sculpted on both sides, mirrored across x. Robots,
// blocks and pixel heads are built of hard pieces instead (see `face.ts`), so only their neck melts.

export interface Eyes {
  // How far each eye sits from its eye joint (head units, for the left; the right mirrors), and its size against a person's.
  readonly shift: readonly [number, number, number];
  readonly size: number;
  // Eyes that are all dark (no whites), and whether a brow is drawn over them.
  readonly dark: boolean;
  readonly brows: boolean;
}

export interface Crown {
  readonly centre: readonly [number, number, number];
  readonly radii: readonly [number, number, number];
}

export interface HeadPlan {
  readonly elements: Element[];
  readonly eyes: Eyes;
  readonly hard: boolean;
  // The lobe of the left ear from the joint of the head, on whoever has one to wear a stud in.
  readonly ear?: readonly [number, number, number];
  // The skull, where hair and hats sit: the first ellipsoid of the species' table (a hard head's box, for the others).
  readonly crown: Crown;
}

const hardCrown: Crown = {
  centre: [0, 0.112, 0.004],
  radii: [0.088, 0.094, 0.092],
};

function crownOf(table: string | undefined): Crown {
  const line = (table ?? "")
    .split("\n")
    .find((row) => row.trim().startsWith("e "));
  const n = (line ?? "").trim().split(/\s+/).slice(1, 7).map(Number);
  if (n.length < 6 || n.some((value) => Number.isNaN(value))) return hardCrown;
  return {
    centre: [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0],
    radii: [n[3] ?? 0, n[4] ?? 0, n[5] ?? 0],
  };
}

// Where the eyes sit on each head, and what they are like; every species not listed has a person's eyes.
const eyesOf: Readonly<Partial<Record<Species, Eyes>>> = {
  alien: { brows: false, dark: true, shift: [0.01, 0, -0.004], size: 1.65 },
  ape: { brows: true, dark: false, shift: [0, -0.004, -0.004], size: 1 },
  bird: {
    brows: false,
    dark: false,
    shift: [0.006, 0.012, -0.006],
    size: 1.45,
  },
  blob: { brows: false, dark: false, shift: [0, 0.012, 0.012], size: 1.3 },
  block: { brows: false, dark: true, shift: [0.006, 0.02, 0.02], size: 1.1 },
  cat: { brows: false, dark: false, shift: [0.008, 0.002, -0.004], size: 1.3 },
  dog: { brows: true, dark: false, shift: [0.005, 0.012, -0.002], size: 1.1 },
  dragon: {
    brows: false,
    dark: false,
    shift: [0.012, 0.022, -0.01],
    size: 0.95,
  },
  fox: { brows: false, dark: false, shift: [0.008, 0.006, -0.004], size: 1.15 },
  frog: { brows: false, dark: false, shift: [0.02, 0.062, -0.035], size: 1.45 },
  hippo: {
    brows: false,
    dark: false,
    shift: [0.012, 0.036, -0.012],
    size: 0.95,
  },
  kraken: {
    brows: false,
    dark: false,
    shift: [0.006, 0.008, -0.002],
    size: 1.2,
  },
  penguin: { brows: false, dark: false, shift: [0, 0.012, -0.002], size: 0.95 },
  pixel: { brows: false, dark: true, shift: [0.004, 0.02, 0.03], size: 1 },
  squirrel: { brows: false, dark: false, shift: [0.006, 0.01, 0], size: 1.25 },
  whale: {
    brows: false,
    dark: false,
    shift: [0.038, -0.02, -0.02],
    size: 0.85,
  },
};
const personEyes: Eyes = {
  brows: true,
  dark: false,
  shift: [0, 0, 0],
  size: 1.22,
};

function bonesOf(word: string): Options["bones"] {
  return word.split(",").map((part) => {
    const [name = "head", weight = "1"] = part.split(":");
    return [name, Number(weight)] as const;
  });
}

function regionOf(word: string): Region {
  const found = regions.find((region) => region === word);
  if (found === undefined) throw new RangeError(`No region is called ${word}.`);
  return found;
}

// One line of a table, sculpted once, or twice mirrored.
function sculpt(
  line: string,
  h: (x: number, y: number, z: number) => Vector3,
  scale: number,
): Element[] {
  const [code = "", ...words] = line.trim().split(/\s+/);
  const both = code.startsWith("2");
  const kind = both ? code.slice(1) : code;
  const numbers = words.filter((word) => /^-?\.?\d/.test(word)).map(Number);
  const [region = "skin", bones = "head", ...flags] = words.slice(
    numbers.length,
  );
  const options: Options = {
    bones: bonesOf(bones),
    negative: flags.includes("neg"),
    region: regionOf(region),
    stiffness: flags.includes("hard") ? 5 : 3,
  };
  const n = (index: number): number => numbers[index] ?? 0;
  const made = (sign: number): Element => {
    if (kind === "b")
      return ball(h(n(0) * sign, n(1), n(2)), n(3) * scale, options);
    if (kind === "c")
      return capsule(
        h(n(0) * sign, n(1), n(2)),
        h(n(3) * sign, n(4), n(5)),
        n(6) * scale,
        options,
      );
    return ellipsoid(
      h(n(0) * sign, n(1), n(2)),
      new Vector3(n(3), n(4), n(5)).multiplyScalar(scale),
      options,
    );
  };
  return both ? [made(1), made(-1)] : [made(1)];
}

export function headOf(frame: Frame, species: Species): HeadPlan {
  const { head, torso, width } = frame.proportions;
  const top = jointAt(frame, "head");
  const neck = jointAt(frame, "neck");
  const h = (x: number, y: number, z: number): Vector3 =>
    top.clone().add(new Vector3(x, y, z).multiplyScalar(head));
  const throat = 0.062 * (width + head) * 0.5;
  const neckBones = (upper: boolean): Options => ({
    bones: upper
      ? [
          ["head", 0.5],
          ["neck", 0.5],
        ]
      : [
          ["neck", 0.8],
          ["chest", 0.2],
        ],
    grow: { muscle: 0.2 },
  });
  const elements: Element[] = [
    capsule(
      neck.clone().add(new Vector3(0, -0.045 * torso, -0.012)),
      neck.clone().add(new Vector3(0, 0.035 * torso, -0.008)),
      throat,
      neckBones(false),
    ),
    capsule(
      neck.clone().add(new Vector3(0, 0.03 * torso, -0.008)),
      h(0, 0.02, -0.004),
      throat,
      neckBones(true),
    ),
  ];
  const table = tables[species];
  for (const line of (table ?? "")
    .split("\n")
    .filter((row) => row.trim() !== ""))
    elements.push(...sculpt(line, h, head));
  return {
    crown: crownOf(table),
    elements,
    eyes: eyesOf[species] ?? personEyes,
    hard: table === undefined,
  };
}
