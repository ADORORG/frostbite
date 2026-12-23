import {
  Mesh,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  Vector3,
} from "three";

import type { Tone } from "../palette.ts";
import {
  coils,
  fineness,
  laid,
  loose,
  type Plenty,
  shapes,
  type Spring,
} from "./clouds.ts";
import { growing, type Scalp } from "./roots.ts";
import { chance, drawLocks, type Lock, strandLook } from "./strands.ts";

// Curls from every root, long on top and close at the sides (Kai's), moving at their ends.
export function curlyTop(
  head: Object3D,
  scalp: Scalp,
  tone: Tone,
  plenty: Plenty,
): readonly Spring[] {
  const spring = new Object3D();
  const look = strandLook(
    {
      galaxy: { value: 0 },
      pull: { value: spring.position },
      spread: { value: new Vector3(0.1, 0.1, 0.1) },
      thick: fineness(plenty.detail)[2] * 1.15,
    },
    tone,
  );
  const long: Lock[] = [];
  const close: Lock[] = [];
  const e = scalp.unit;
  scalp.roots.forEach((root, i) => {
    if (root.deep < 0.04 || chance(i * 1.9) > plenty.amount * 1.1) return;
    const top = Math.min(
      1,
      Math.max(0, (root.at.y - scalp.centre.y - e * 0.7) / (e * 1.5)),
    );
    const front = Math.max(0, root.out.z);
    const along = root.out
      .clone()
      .multiplyScalar(1.1)
      .add(
        new Vector3(
          (chance(i + 3) - 0.5) * 1.3,
          0.35 + 0.35 * top,
          (chance(i + 4) - 0.4) * 1.2 + front * 0.2,
        ),
      )
      .normalize();
    const own: Lock["own"] = [
      0.35 + 0.65 * chance(i + 5),
      chance(i + 6),
      0,
      chance(i + 7),
    ];
    if (top > 0.12 && chance(i * 2.7) < 0.72)
      long.push({
        matrix: growing(
          root.at.clone().addScaledVector(root.out, -0.002),
          along,
          new Vector3(root.out.x, -0.4, 0.6 + front),
          (chance(i + 8) - 0.5) * 2.2,
          (0.55 + 0.75 * top) * (0.75 + 0.5 * chance(i + 9)),
        ),
        own,
      });
    else
      close.push({
        matrix: growing(
          root.at.clone().addScaledVector(root.out, -0.0025),
          along,
          new Vector3(0, -1, 0),
          chance(i + 8) * 6,
          (0.2 + 0.18 * top) * Math.min(1, 0.45 + root.deep * 0.8),
        ),
        own: [own[0] * 0.55, own[1], own[2], own[3]],
      });
  });
  head.add(
    ...drawLocks(shapes(loose, plenty.detail, 5), look, long),
    ...drawLocks(shapes(coils, plenty.detail, 9), look, close),
  );
  return [{ joint: spring, rest: new Vector3() }];
}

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
export function planet(size: number, colour: string, band: string): Mesh {
  const made = new Mesh(
    new SphereGeometry(size, 20, 14),
    new MeshStandardMaterial({
      color: colour,
      emissive: band,
      emissiveIntensity: 0.35,
      roughness: 0.6,
    }),
  );
  made.name = "planet";
  return made;
}
