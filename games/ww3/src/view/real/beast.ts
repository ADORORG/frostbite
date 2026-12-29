import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Uint16BufferAttribute,
  Vector3,
} from "three";

import type { Look, Species } from "../../roster/looks.ts";
import { headBuilt, wrestlerFrame } from "../body/base.ts";
import type { Frame } from "../body/frame.ts";
import { at } from "../body/joints.ts";
import { headOf } from "../body/heads.ts";
import { type Dress, shade } from "../body/palette.ts";
import { regions } from "../body/shape.ts";
import { noise } from "../people/matter.ts";
import { hideOf } from "./hide.ts";
import type { Growing } from "./scalp.ts";
import { type Comb, tressesOf } from "./tresses.ts";
import { num } from "./num.ts";

// The head of somebody who is not a person, on an athlete's shoulders: their kind's own head as it was sculpted, brought to the size and the
// neck of this body, in its own colours; and the coat that grows on it.

export interface Beast {
  readonly coat: BufferGeometry | null;
  readonly shape: BufferGeometry;
}

// How much larger than a person's each kind's head is, and how much lower it sits.
const larger: Partial<Record<Species, number>> = {
  ape: 1.24,
  blob: 1.3,
  dragon: 1.3,
  frog: 1.3,
  hippo: 1.36,
  kraken: 1.25,
  whale: 1.5,
};
export const beastSize = (species: Species): number => larger[species] ?? 1.16;
const lower = 0.03;

const muzzle = regions.indexOf("muzzle");
const horn = regions.indexOf("horn");

export function beastOf(
  look: Look,
  dress: Dress,
  frame: Frame,
  detail: number,
  amount: number,
  seed: number,
): Beast {
  const built = headBuilt(look.species, Math.min(1.2, detail * 0.7));
  const clay = wrestlerFrame();
  const big = beastSize(look.species);
  const size = big / clay.proportions.head;
  const from = clay.position[at("head")] ?? new Vector3();
  const to = (frame.position[at("head")] ?? new Vector3())
    .clone()
    .setY((frame.position[at("head")]?.y ?? 1.6) - lower * big);
  const tones = regions.map((name) => new Color(dress.colour[name]));
  const count = built.positions.length / 3;
  const places = new Float32Array(count * 3);
  const colours = new Float32Array(count * 3);
  const tone = new Color();
  for (let i = 0; i < count; i += 1) {
    const n = (axis: number): number => num(built.positions, i * 3 + axis);
    places[i * 3] = (n(0) - from.x) * size + to.x;
    places[i * 3 + 1] = (n(1) - from.y) * size + to.y;
    places[i * 3 + 2] = (n(2) - from.z) * size + to.z;
    const [a, b] = [num(built.regions, i * 2), num(built.regions, i * 2 + 1)];
    tone.copy(tones[a] ?? tone).lerp(tones[b] ?? tone, num(built.blend, i));
    tone.multiplyScalar(0.85 * (built.occlusion[i] ?? 1) ** 2);
    colours.set([tone.r, tone.g, tone.b], i * 3);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(places, 3));
  shape.setAttribute("normal", new Float32BufferAttribute(built.normals, 3));
  shape.setAttribute("color", new Float32BufferAttribute(colours, 3));
  shape.setAttribute(
    "skinIndex",
    new Uint16BufferAttribute(built.skinIndex, 4),
  );
  shape.setAttribute(
    "skinWeight",
    new Float32BufferAttribute(built.skinWeight, 4),
  );
  shape.setIndex(built.triangles);
  const coat =
    hideOf[look.species] === "fur"
      ? furOn(
          built.regions,
          places,
          built.normals,
          to,
          eyeOf(look, big),
          amount,
          seed,
        )
      : null;
  return { coat, shape };
}

// Where the left eye is on that head, from its joint, and how large it is.
function eyeOf(
  look: Look,
  big: number,
): { readonly at: Vector3; readonly size: number } {
  const { eyes } = headOf(wrestlerFrame(), look.species);
  const [x, y, z] = eyes.shift;
  return {
    at: new Vector3(0.031 + x, 0.075 + y, 0.075 + z).multiplyScalar(big),
    size: 0.0118 * eyes.size * big,
  };
}

// A coat of short fur all over it: lying back from the face and down the neck, longer on the cheeks and the throat, none on a nose, a beak or
// round the eyes.
function furOn(
  region: readonly number[],
  places: Float32Array,
  facing: readonly number[],
  head: Vector3,
  eye: { readonly at: Vector3; readonly size: number },
  amount: number,
  seed: number,
): BufferGeometry | null {
  const next = noise(seed * 31 + 11);
  const roots: Growing[] = [];
  const pale = new Set<Growing>();
  const count = places.length / 3;
  const many = Math.round(3200 * (0.3 + 0.7 * amount));
  for (let k = 0; k < many; k += 1) {
    const i = Math.floor(next() * count);
    if (region[i * 2] === horn) continue;
    const place = new Vector3().fromArray(places, i * 3).sub(head);
    const out = new Vector3().fromArray(facing, i * 3);
    // (The eyes, and what is round them.)
    place.x = Math.abs(place.x);
    const near = place.distanceTo(eye.at);
    place.fromArray(places, i * 3).sub(head);
    if (near < eye.size * 1.75) continue;
    const root: Growing = { at: place, beard: 0, deep: 1, out, tache: 0 };
    roots.push(root);
    if (region[i * 2] === muzzle) pale.add(root);
  }
  const combed = (root: Growing, chance: number): Comb => {
    const low = Math.max(0, Math.min(1, (0.05 - root.at.y) / 0.1));
    const back = Math.max(0, Math.min(1, (0.09 - root.at.z) / 0.12));
    const way = new Vector3(
      Math.sign(root.at.x) * 0.3,
      -0.35 - 0.5 * low,
      -0.9,
    );
    way.addScaledVector(root.out, -way.dot(root.out)).normalize();
    return {
      fall: 0.12,
      long: 0.007 + 0.011 * back * (0.6 + 0.8 * chance) + 0.006 * low,
      other: pale.has(root),
      steps: 3,
      toward: way.addScaledVector(root.out, 0.42),
      wide: 0.0075,
    };
  };
  return tressesOf(
    roots,
    combed,
    { centre: new Vector3(0, 0.08, 0), half: new Vector3(0.001, 0.001, 0.001) },
    head,
    seed,
  );
}

export const furTones = (
  look: Look,
  dress: Dress,
): readonly [string, string] => [shade(look.skin, 0.94), dress.colour.muzzle];
