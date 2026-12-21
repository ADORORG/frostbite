import {
  type Bone,
  type BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  Quaternion,
  TorusGeometry,
  Vector3,
} from "three";

import type { BoneName } from "../dragons/rig-map.ts";
import { type HoloUniforms, withHolo } from "./holo.ts";
import { hang } from "./wardrobe.ts";

// The gold an outfit hangs on a dragon: a chain of links round the base of its neck, lowest at the front; a diamond medallion that swings
// from it; and a bracelet round each front leg above the paw. Each piece rides the bone it hangs from.
export interface Kept {
  readonly parts: (Mesh | Group | InstancedMesh)[];
  readonly geometries: BufferGeometry[];
  readonly materials: Material[];
  readonly swinging: {
    object: Mesh | Group;
    rest: Quaternion;
    amount: number;
  }[];
}

export function addGold(
  bones: Readonly<Record<BoneName, Bone>>,
  goldColour: string,
  gemColour: string,
  holo: HoloUniforms,
  kept: Kept,
): void {
  const { geometries, materials, parts, swinging } = kept;
  const gold = withHolo(
    new MeshStandardMaterial({
      color: new Color(goldColour),
      metalness: 1,
      roughness: 0.28,
    }),
    holo,
  );
  const gem = withHolo(
    new MeshStandardMaterial({
      color: new Color(gemColour),
      emissive: new Color(gemColour),
      emissiveIntensity: 0.25,
      metalness: 0.1,
      roughness: 0.05,
    }),
    holo,
  );
  materials.push(gold, gem);
  // The chain: links round the neck's base, lying over the collar, lowest at the front.
  const link = new TorusGeometry(0.0062, 0.0021, 6, 10);
  geometries.push(link);
  const count = 30;
  const chain = new InstancedMesh(link, gold, count);
  const place = new Matrix4();
  const centre = new Vector3(0, 0.218, 0.102);
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    const at = new Vector3(
      Math.sin(a) * 0.112,
      -0.03 * Math.cos(a),
      Math.cos(a) * 0.1,
    );
    const along = new Vector3(
      Math.cos(a),
      0.03 * Math.sin(a),
      -Math.sin(a),
    ).normalize();
    const q = new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), along);
    q.multiply(
      new Quaternion().setFromAxisAngle(
        new Vector3(1, 0, 0),
        i % 2 === 0 ? 0 : Math.PI / 2,
      ),
    );
    chain.setMatrixAt(i, place.compose(at, q, new Vector3(1, 1, 1)));
  }
  hang(bones.chest, chain, centre);
  parts.push(chain);
  // The medallion: a gold diamond with a gem, hanging from the chain's front.
  const medallion = new Group();
  const frame = new OctahedronGeometry(0.03, 0).scale(0.8, 1.1, 0.35);
  const stone = new OctahedronGeometry(0.018, 0).scale(0.8, 1.1, 0.6);
  geometries.push(frame, stone);
  const rim = new Mesh(frame, gold);
  rim.position.set(0, -0.032, 0);
  const jewel = new Mesh(stone, gem);
  jewel.position.set(0, -0.032, 0.006);
  medallion.add(rim, jewel);
  hang(bones.chest, medallion, new Vector3(0, 0.178, 0.222));
  swinging.push({
    amount: 0.18,
    object: medallion,
    rest: medallion.quaternion.clone(),
  });
  parts.push(medallion);
  // Bracelets round the front legs above the paws.
  const ring = new TorusGeometry(0.03, 0.0045, 6, 18).rotateX(Math.PI / 2);
  geometries.push(ring);
  for (const [side, bone] of [
    [1, bones.frontMiddleL],
    [-1, bones.frontMiddleR],
  ] as const) {
    const bracelet = new Mesh(ring, gold);
    hang(bone, bracelet, new Vector3(side * 0.094, 0.046, 0.074));
    parts.push(bracelet);
  }
}
