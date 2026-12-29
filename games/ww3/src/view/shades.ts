import {
  type BufferGeometry,
  Bone,
  Color,
  DoubleSide,
  FrontSide,
  type Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Skeleton,
  SkinnedMesh,
} from "three";

import { packed } from "./real/athlete.ts";
import { scrap } from "./real/fitting.ts";

// The shadow each kind of thing throws has a shader of its own, and the first of a kind to throw one would stop the picture while the browser
// makes it. So here is one of each kind (still, in numbers, in numbers and colours, on bones, on bones with a face that works; solid, and seen from both sides), kept
// out of sight in `room` and made to throw its shadow once, one at a time, while places are made ready (`warm.ts`).
export function hangShades(room: Group): readonly Mesh[] {
  const bone = new Bone();
  room.add(bone);
  const skeleton = new Skeleton([bone]);
  const plain = scrap(0);
  const working = scrap(packed.looks.length);
  const kinds = [FrontSide, DoubleSide].flatMap((side): Mesh[] => {
    const stuff = new MeshBasicMaterial({ side });
    const boned = (shape: BufferGeometry): SkinnedMesh => {
      const mesh = new SkinnedMesh(shape, stuff);
      mesh.bind(skeleton);
      return mesh;
    };
    const coloured = new InstancedMesh(plain, stuff, 1);
    coloured.setColorAt(0, new Color("#ffffff"));
    return [
      new Mesh(plain, stuff),
      new InstancedMesh(plain, stuff, 1),
      coloured,
      boned(plain),
      boned(working),
    ];
  });
  for (const kind of kinds) kind.castShadow = true;
  room.add(...kinds);
  return kinds;
}
