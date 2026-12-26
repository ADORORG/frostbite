import {
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  SphereGeometry,
  Vector3,
} from "three";

import { matter } from "../matter.ts";
import type { Tone } from "../palette.ts";
import { coils, fineness, laid, type Plenty, shapes } from "./clouds.ts";
import { growing, type Scalp } from "./roots.ts";
import { chance, drawLocks, type Lock, strandLook } from "./strands.ts";

// Close hair over the whole scalp, so nothing shows through under locs or a cloud: short coils, or (with somewhere to go) hair drawn flat
// over the head toward it.
export function closeHair(
  head: Object3D,
  scalp: Scalp,
  tone: Tone,
  plenty: Plenty,
  toward: ((root: Vector3) => Vector3 | null) | null,
): void {
  const flat = toward !== null;
  const look = strandLook(
    {
      galaxy: { value: 0 },
      pull: { value: new Vector3() },
      spread: { value: new Vector3(1, 1, 1) },
      thick: fineness(plenty.detail)[2] * (flat ? 0.9 : 1.1),
    },
    tone,
  );
  const locks: Lock[] = [];
  scalp.roots.forEach((root, i) => {
    if (root.deep < 0.02 || chance(i * 1.3) > plenty.amount * 1.15) return;
    const goal = toward === null ? null : toward(root.at);
    const own: Lock["own"] = [
      0.3 + 0.4 * chance(i + 5),
      chance(i + 6) * 0.8,
      0,
      chance(i + 7),
    ];
    if (flat) {
      if (goal === null) return;
      const way = goal.clone().sub(root.at);
      const far = way.length();
      way.addScaledVector(root.out, -way.dot(root.out)).normalize();
      way.addScaledVector(root.out, 0.05).normalize();
      locks.push({
        matrix: growing(
          root.at.clone().addScaledVector(root.out, 0.0004),
          way,
          root.out.clone().negate(),
          0,
          Math.min(1, 0.25 + far * 9) * (0.6 + 0.4 * chance(i + 9)),
        ),
        own,
      });
      return;
    }
    locks.push({
      matrix: growing(
        root.at.clone().addScaledVector(root.out, -0.0025),
        root.out
          .clone()
          .add(new Vector3(0, 0.35, -0.2))
          .normalize(),
        new Vector3(0, -1, 0),
        chance(i + 8) * 6,
        0.2 * Math.min(1, 0.5 + root.deep) * (0.7 + 0.6 * chance(i + 9)),
      ),
      own,
    });
  });
  head.add(
    ...drawLocks(shapes(flat ? laid : coils, plenty.detail, 31), look, locks),
  );
}

// A worlds' handful of planets, for Mama's hair.
export function planet(
  size: number,
  colour: string,
  band: string,
  tone: Tone,
): Mesh {
  const made = new Mesh(
    new SphereGeometry(size, 20, 14),
    matter(
      new MeshStandardMaterial({
        color: colour,
        emissive: band,
        emissiveIntensity: 0.35,
        roughness: 0.6,
      }),
      tone,
      { key: "planet" },
    ),
  );
  made.name = "planet";
  return made;
}
