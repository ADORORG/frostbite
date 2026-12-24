import { type InstancedMesh, Object3D, Vector3 } from "three";

import type { HeroId } from "../../rules/constants.ts";
import type { PackedPerson } from "../body/people.ts";
import type { Tone } from "../palette.ts";
import { cloudOfCoils, frame, type Plenty, type Spring } from "./clouds.ts";
import { freeAfro } from "./free.ts";
import { locs } from "./locs.ts";
import { type Scalp, scalpOf } from "./roots.ts";
import { closeHair, planet } from "./styles.ts";

// Each one's hair, as in the book: Daddy's locs like a flame, Mama's galaxy afro under her headband, Kai's afro, free and full, Zora's two galaxy puffs
// tied with gold. Hair grows from the scalp it was measured on, and keeps off the face.
export interface Hair {
  // The joints a bounce moves, each with where it rests.
  readonly springs: readonly Spring[];
  // Where Zora's puffs are tied, for their gold beads.
  readonly ties: readonly Object3D[];
  // How much of the hair is drawn (0 to 1), for someone far off.
  thin(share: number): void;
}

const afro = (
  head: Object3D,
  scalp: Scalp,
  tone: Tone,
  galaxy: { value: number },
  plenty: Plenty,
): { drawn: readonly InstancedMesh[]; springs: readonly Spring[] } => {
  const e = scalp.unit;
  const joint = new Object3D();
  const rest = scalp.centre.clone().add(new Vector3(0, e * 2.3, -e * 1.25));
  joint.position.copy(rest);
  head.add(joint);
  const radii = new Vector3(e * 7.1, e * 6.2, e * 6.1);
  // Off the face: above the headband in front, and behind the line of the ears below it; and parted where the feathers stand.
  const keep = (at: Vector3): boolean => {
    const y = at.y + rest.y - scalp.centre.y;
    const z = at.z + rest.z - scalp.centre.z;
    const x = Math.abs(at.x);
    // (Behind the feathers the curls stand back, so they rise out of hair and not out of a gap.)
    const back = e * (2.15 - 0.3 * Math.max(0, y / e - 2.6));
    if (z > back && y > e * 2.4 && Math.abs(at.x - e * 0.9) < e * 1.25)
      return false;
    const brow = e * (2.75 - 0.05 * (x / e) ** 2);
    if (z > e * 0.2 && y < brow) return x > e * 3.5 && z < e * 0.45;
    if (z > -e * 0.9 && y < e * 1.4) return x > e * 3.2;
    return y > -e * 3.4;
  };
  const drawn = cloudOfCoils(
    joint,
    radii,
    3100,
    1.28,
    tone,
    galaxy,
    plenty,
    3,
    keep,
  );
  // Curls from the hairline itself, framing her face.
  frame(head, scalp, tone, galaxy, radii, plenty);
  const worlds = [
    planet(e * 0.42, "#d98a4a", "#7a2f12", tone),
    planet(e * 0.3, "#4aa6d9", "#123f7a", tone),
    planet(e * 0.23, "#d85fa8", "#5a1248", tone),
  ];
  const spots = [
    new Vector3(-0.62, 0.46, 0.66),
    new Vector3(0.7, 0.3, 0.68),
    new Vector3(0.2, 0.86, 0.5),
  ];
  worlds.forEach((world, k) => {
    const spot = spots[k];
    if (spot !== undefined)
      world.position
        .copy(spot)
        .normalize()
        .multiply(radii)
        .multiplyScalar(1.14);
    joint.add(world);
  });
  return { drawn, springs: [{ joint, rest }] };
};

const puffs = (
  head: Object3D,
  scalp: Scalp,
  tone: Tone,
  galaxy: { value: number },
  plenty: Plenty,
): {
  drawn: readonly InstancedMesh[];
  springs: readonly Spring[];
  ties: readonly Object3D[];
} => {
  const e = scalp.unit;
  const springs: Spring[] = [];
  const ties: Object3D[] = [];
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
    const r = e * 3.15;
    drawn.push(
      ...cloudOfCoils(
        joint,
        new Vector3(r, r * 0.97, r),
        1150,
        0.86,
        tone,
        galaxy,
        plenty,
        7 + k,
        // Not inside the head.
        (at) => at.clone().add(rest).distanceTo(scalp.centre) > e * 3.05,
      ),
    );
    const tie = new Object3D();
    tie.position.copy(base).addScaledVector(out, e * 0.42);
    tie.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), out);
    head.add(tie);
    ties.push(tie);
  });
  closeHair(head, scalp, tone, plenty, (root) => {
    if (Math.abs(root.x) < e * 0.05) return null;
    return bases[root.x > 0 ? 0 : 1] ?? null;
  });
  return { drawn, springs, ties };
};

export function hairOf(
  hero: HeroId,
  head: Object3D,
  person: PackedPerson,
  tone: Tone,
  galaxy: { value: number },
  plenty: Plenty,
): Hair {
  const scalp = scalpOf(person);
  const thin =
    (drawn: readonly InstancedMesh[]) =>
    (share: number): void => {
      for (const mesh of drawn) {
        const whole = mesh.instanceMatrix.count;
        mesh.count = Math.max(1, Math.round(whole * share));
      }
    };
  switch (hero) {
    case "ali":
      closeHair(head, scalp, tone, plenty, null);
      return {
        springs: locs(head, scalp, tone, plenty),
        thin: thin([]),
        ties: [],
      };
    case "heerah": {
      const { drawn, springs } = afro(head, scalp, tone, galaxy, plenty);
      return { springs, thin: thin(drawn), ties: [] };
    }
    case "kai": {
      closeHair(head, scalp, tone, plenty, null);
      const { drawn, springs } = freeAfro(head, scalp, tone, plenty);
      return { springs, thin: thin(drawn), ties: [] };
    }
    case "zora": {
      const { drawn, springs, ties } = puffs(head, scalp, tone, galaxy, plenty);
      return { springs, thin: thin(drawn), ties };
    }
  }
}
