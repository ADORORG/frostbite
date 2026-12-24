import {
  type InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from "three";

import { matter } from "../matter.ts";
import type { Tone } from "../palette.ts";
import {
  coils,
  fineness,
  loose,
  type Plenty,
  shapes,
  type Spring,
} from "./clouds.ts";
import { heartOf } from "./galaxy.ts";
import { growing, type Scalp } from "./roots.ts";
import { chance, drawLocks, type Lock, strandLook } from "./strands.ts";

// Kai's hair: a short afro nobody has combed into a ball. It grows out in tufts, each a handful of coils that gather toward its tip, some long
// and some short, so its edge is a crown of curls against the light.
export function freeAfro(
  head: Object3D,
  scalp: Scalp,
  tone: Tone,
  plenty: Plenty,
): { drawn: readonly InstancedMesh[]; springs: readonly Spring[] } {
  const e = scalp.unit;
  const joint = new Object3D();
  const rest = scalp.centre.clone().add(new Vector3(0, e * 1.12, -e * 0.72));
  joint.position.copy(rest);
  head.add(joint);
  const radii = new Vector3(e * 4.05, e * 3.72, e * 4);
  // Off the face: over the brow in front, and beside the face only behind the temples; the ears look out from under it.
  const keep = (at: Vector3): boolean => {
    const x = Math.abs(at.x);
    const y = at.y + rest.y - scalp.centre.y;
    const z = at.z + rest.z - scalp.centre.z;
    if (z > e * 0.3 && y < e * (2.35 - 0.045 * (x / e) ** 2))
      return x > e * 3.1 && z < e * 1.2 && y > e * 0.7;
    if (z > -e * 1.1 && y < e * 0.9) return false;
    return y > -e * 2.3;
  };
  const look = strandLook(
    {
      galaxy: { value: 0 },
      pull: { value: new Vector3() },
      spread: { value: radii },
      thick: fineness(plenty.detail)[2] * 1.12,
    },
    tone,
  );
  const locks: Lock[] = [];
  const way = new Vector3();
  const at = new Vector3();
  const tufts = 250;
  const each = 8;
  for (let k = 0; k < tufts; k += 1) {
    const high = 1 - (2 * (k + 0.5)) / tufts;
    const turn = k * 2.39996;
    const flat = Math.sqrt(1 - high * high);
    way
      .set(Math.cos(turn) * flat, high, Math.sin(turn) * flat)
      .add(
        new Vector3(
          chance(k + 0.1) - 0.5,
          chance(k + 0.2) - 0.5,
          chance(k + 0.3) - 0.5,
        ).multiplyScalar(0.12),
      )
      .normalize();
    // How far this tuft stands out: most fill the round of it, a few stand well clear.
    const reach = 0.87 + 0.09 * chance(k + 0.4) + 0.14 * chance(k + 0.6) ** 4;
    for (let n = 0; n < each; n += 1) {
      const id = k * 17 + n;
      if (chance(id + 0.9) > plenty.amount) continue;
      const deep = n / (each - 1);
      // The tuft narrows toward its tip.
      const wide = e * (0.8 - 0.5 * deep);
      at.copy(way)
        .multiply(radii)
        .multiplyScalar(reach * (0.6 + 0.4 * deep))
        .add(
          new Vector3(
            chance(id + 1) - 0.5,
            chance(id + 2) - 0.5,
            chance(id + 3) - 0.5,
          ).multiplyScalar(wide),
        );
      if (!keep(at)) continue;
      const grow = way
        .clone()
        .add(
          new Vector3(
            chance(id + 4) - 0.5,
            chance(id + 5) - 0.35,
            chance(id + 6) - 0.5,
          ).multiplyScalar(0.9 - 0.3 * deep),
        )
        .normalize();
      locks.push({
        matrix: growing(
          at.clone(),
          grow,
          new Vector3(0, -1, 0),
          (chance(id + 7) - 0.5) * 3,
          0.62 + 0.36 * chance(id + 8),
        ),
        own: [
          0.12 + 0.75 * deep * chance(id + 9),
          chance(id + 10) * 0.5,
          0,
          chance(id + 11),
        ],
      });
    }
  }
  const drawn = drawLocks(
    shapes([...coils, ...loose.slice(0, 2)], plenty.detail, 23),
    look,
    locks,
  );
  const heart = new Mesh(
    heartOf(radii.clone().multiplyScalar(0.86), keep),
    matter(new MeshStandardMaterial({ color: "#060303", roughness: 1 }), tone, {
      key: "heart-of-hair",
    }),
  );
  heart.name = "heart of the hair";
  joint.add(heart, ...drawn);
  // The hairline: short coils from the roots along the brow and temples, standing up and back into it.
  const edge = scalp.roots.flatMap((root, i): Lock[] => {
    if (root.at.z - scalp.centre.z < -e * 1.4 || root.deep > 2.6) return [];
    if (root.deep < 0.25 || chance(i * 1.7) > plenty.amount) return [];
    const along = root.out
      .clone()
      .add(
        new Vector3(
          Math.sign(root.at.x) * 0.35 * chance(i + 1),
          0.5 * chance(i + 2),
          (chance(i + 3) - 0.6) * 0.6,
        ),
      )
      .normalize();
    // Further in from the edge a second and a third coil stand on the first, up to where the tufts begin.
    const layers = root.deep > 1.1 ? 3 : root.deep > 0.6 ? 2 : 1;
    return Array.from({ length: layers }, (_, n) => ({
      matrix: growing(
        root.at.clone().addScaledVector(along, n * e * 0.72 - 0.002),
        along,
        new Vector3(0, -1, 0),
        chance(i + 5 + n) * 5,
        Math.min(0.85, 0.2 + root.deep * 0.4) *
          (0.75 + 0.5 * chance(i + 6 + n)),
      ),
      own: [
        0.16 + 0.16 * n + 0.2 * chance(i + 7 + n),
        chance(i + 8 + n) * 0.45,
        0,
        chance(i + 9),
      ],
    }));
  });
  head.add(...drawLocks(shapes(coils, plenty.detail, 43), look, edge));
  return { drawn, springs: [{ joint, rest }] };
}
