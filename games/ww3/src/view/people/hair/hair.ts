import { type InstancedMesh, Object3D, Vector3 } from "three";

import type { Tone } from "../matter.ts";
import type { PackedPerson } from "../pack.ts";
import { cloudOfCoils, frame, type Plenty, type Spring } from "./clouds.ts";
import { freeAfro } from "./free.ts";
import { locs } from "./locs.ts";
import { type Scalp, scalpOf } from "./roots.ts";
import { closeHair } from "./styles.ts";

// Coily hair, grown from the scalp it was measured on and kept off the face: a `cloud` (a full round afro), `tufts` (a short free one), two
// `puffs`, `locs`, or a close `crop`.
export type HairStyle = "cloud" | "crop" | "locs" | "puffs" | "tufts";
export interface HairLook {
  // Its colour at the ends, in the light.
  readonly colour: string;
  // How large a cloud or puffs are (1).
  readonly size?: number;
  readonly style: HairStyle;
}

export interface Hair {
  // The joints a bounce moves, each with where it rests.
  readonly springs: readonly Spring[];
  // How much of it is drawn (0 to 1), for someone far off.
  thin(share: number): void;
}

interface Grown {
  readonly drawn: readonly InstancedMesh[];
  readonly springs: readonly Spring[];
}

function cloud(
  head: Object3D,
  scalp: Scalp,
  tone: Tone,
  plenty: Plenty,
  size: number,
): Grown {
  const e = scalp.unit;
  const joint = new Object3D();
  const rest = scalp.centre
    .clone()
    .add(new Vector3(0, e * 2.3 * size, -e * 1.25));
  joint.position.copy(rest);
  head.add(joint);
  const radii = new Vector3(e * 7.1, e * 6.2, e * 6.1).multiplyScalar(size);
  // Off the face: above the brow in front, and behind the line of the ears below it.
  const keep = (at: Vector3): boolean => {
    const y = at.y + rest.y - scalp.centre.y;
    const z = at.z + rest.z - scalp.centre.z;
    const x = Math.abs(at.x);
    const brow = e * (2.75 - 0.05 * (x / e) ** 2);
    if (z > e * 0.2 && y < brow) return x > e * 3.5 && z < e * 0.45;
    if (z > -e * 0.9 && y < e * 1.4) return x > e * 3.2;
    return y > -e * 3.4;
  };
  const drawn = cloudOfCoils(
    joint,
    radii,
    Math.round(3100 * size * size),
    1.28,
    tone,
    plenty,
    3,
    keep,
  );
  // Curls from the hairline itself, framing the face.
  frame(head, scalp, tone, plenty);
  return { drawn, springs: [{ joint, rest }] };
}

function puffs(
  head: Object3D,
  scalp: Scalp,
  tone: Tone,
  plenty: Plenty,
  size: number,
): Grown {
  const e = scalp.unit;
  const springs: Spring[] = [];
  const drawn: InstancedMesh[] = [];
  const bases = [1, -1].map((s) =>
    scalp.centre.clone().add(new Vector3(s * e * 2.15, e * 2.35, -e * 1.1)),
  );
  bases.forEach((base, k) => {
    const s = k === 0 ? 1 : -1;
    const out = new Vector3(s * 0.74, 0.62, -0.22).normalize();
    const joint = new Object3D();
    const rest = base.clone().addScaledVector(out, e * 2.55);
    joint.position.copy(rest);
    head.add(joint);
    springs.push({ joint, rest });
    const r = e * 3.15 * size;
    drawn.push(
      ...cloudOfCoils(
        joint,
        new Vector3(r, r * 0.97, r),
        1150,
        0.86,
        tone,
        plenty,
        7 + k,
        // Not inside the head.
        (at) => at.clone().add(rest).distanceTo(scalp.centre) > e * 3.05,
      ),
    );
  });
  closeHair(head, scalp, tone, plenty, (root) =>
    Math.abs(root.x) < e * 0.05 ? null : (bases[root.x > 0 ? 0 : 1] ?? null),
  );
  return { drawn, springs };
}

export const hairOf = (
  head: Object3D,
  person: PackedPerson,
  tone: Tone,
  look: HairLook,
  how: Omit<Plenty, "colour">,
): Hair => hairOn(head, scalpOf(person), tone, look, how);

// The same, on a scalp measured some other way.
export function hairOn(
  head: Object3D,
  scalp: Scalp,
  tone: Tone,
  look: HairLook,
  how: Omit<Plenty, "colour">,
): Hair {
  const plenty: Plenty = { ...how, colour: look.colour };
  const { size = 1 } = look;
  const close = (): void => closeHair(head, scalp, tone, plenty, null);
  const grow: Readonly<Record<HairStyle, () => Grown>> = {
    cloud: () => cloud(head, scalp, tone, plenty, size),
    crop: () => {
      close();
      return { drawn: [], springs: [] };
    },
    locs: () => {
      close();
      return { drawn: [], springs: locs(head, scalp, tone, plenty) };
    },
    puffs: () => puffs(head, scalp, tone, plenty, size),
    tufts: () => {
      close();
      return freeAfro(head, scalp, tone, plenty);
    },
  };
  const { drawn, springs } = grow[look.style]();
  return {
    springs,
    thin(share) {
      for (const mesh of drawn)
        mesh.count = Math.max(1, Math.round(mesh.instanceMatrix.count * share));
    },
  };
}
