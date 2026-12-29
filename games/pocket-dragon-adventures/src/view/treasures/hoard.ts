import {
  DataTexture,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";

import { bakedLook } from "../world/baked.ts";
import baked from "../world/data/hoard.json" with { type: "json" };
import { readModels } from "./load.ts";

// The oldest of the treasure, modelled in Blender: the $DUN itself, struck by hand with a dragon's head on one side and an egg in flames on
// the other, worn bright where fingers have rubbed it and dark in its hollows; and the chest it was kept in, warped planks strapped with
// rusting iron, on four clawed feet, with a dragon's face for a lock. The coins in it lie where they fell when they were poured in.
export interface Hoard {
  readonly coin: Mesh;
  readonly chest: () => Group;
}

// How rough and how much of metal a coin is all over (its picture carries the wear).
function flat(rough: number, metal: number): DataTexture {
  const one = new DataTexture(
    new Uint8Array([0, rough * 255, metal * 255, 255]),
  );
  one.needsUpdate = true;
  return one;
}

const meshIn = (model: Group | undefined): Mesh => {
  const [mesh] = model?.children ?? [];
  if (!(mesh instanceof Mesh)) throw new Error("the hoard has lost a shape");
  return mesh;
};

let loading: Promise<Hoard> | null = null;
export function loadHoard(): Promise<Hoard> {
  loading ??= Promise.all(
    [baked.chest.model, baked.coin.model, baked.mound].map((glb) =>
      readModels(glb, () => null),
    ),
  ).then(([chests, coins, mounds]) => {
    const gold = bakedLook(baked.coin, {
      envMapIntensity: 2.2,
      metalness: 1,
      metalnessMap: flat(0.36, 0.92),
      roughness: 1,
      roughnessMap: flat(0.36, 0.92),
    });
    const coin = new Mesh(meshIn(coins?.get("Coin")).geometry, gold);
    const box = new Mesh(
      meshIn(chests?.get("Chest")).geometry,
      bakedLook(baked.chest, { envMapIntensity: 1.6 }),
    );
    const mound = new Mesh(
      meshIn(mounds?.get("Mound")).geometry,
      new MeshStandardMaterial({
        color: "#6a430f",
        metalness: 0.7,
        roughness: 0.7,
      }),
    );
    const count = baked.heap.length / 7;
    const poured = new InstancedMesh(coin.geometry, gold, count);
    const matrix = new Matrix4();
    for (let k = 0; k < count; k += 1) {
      const [x = 0, y = 0, z = 0, a = 0, b = 0, c = 0, d = 1] =
        baked.heap.slice(k * 7, k * 7 + 7);
      poured.setMatrixAt(
        k,
        matrix.compose(
          new Vector3(x, y, z),
          new Quaternion(a, b, c, d),
          new Vector3(1, 1, 1),
        ),
      );
    }
    return {
      chest: () => {
        const chest = new Group();
        for (const part of [box, mound, poured]) {
          const one = part.clone();
          one.castShadow = true;
          one.receiveShadow = true;
          chest.add(one);
        }
        return chest;
      },
      coin,
    };
  });
  return loading;
}
