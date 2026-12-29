import {
  BoxGeometry,
  BufferGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  Matrix4,
  type Object3D,
  Points,
  Quaternion,
  Vector3,
} from "three";

import type { Character } from "../body/character.ts";
import { smooth } from "../body/profile.ts";
import { createMotes } from "../fx/motes.ts";
import { lightCopies, lightMesh, solidLight } from "../fx/solid-light.ts";
import { noise } from "../palette.ts";
import { groundAt } from "../world/ground.ts";
import { hologram } from "../world/hologram.ts";
import { cityAt, thrownAt } from "./hologram.ts";

// What opens over the meadow out of Kai's hands: his tower, as tall as the trees, a city of lit blocks round its foot, and a whale of light
// that swims round it, every beat of its tail going all the way along it.
const long = 7.5;
// How large the tower is between his hands.
const small = 0.105;
const [along, round] = [44, 20];
// How thick it is, from its nose to where its tail begins.
const girth = (s: number): number =>
  1.02 *
    Math.sin(Math.PI * Math.min(1, s * 0.94 + 0.05) ** 0.62) ** 0.72 *
    (1 - s * 0.35) +
  0.07;

interface Leaf {
  readonly at: (u: number, v: number) => readonly [number, number, number];
  readonly from: number;
}
// The flukes, the two long fins and the small one on its back, each a leaf spread out from a place along the body.
const leaves: readonly Leaf[] = [
  {
    at: (u, v) => [
      u * 1.5,
      0.02,
      0.1 + v * (0.75 - Math.abs(u) * 0.2) + Math.abs(u) * 0.62,
    ],
    from: 1,
  },
  ...[1, -1].map((side): Leaf => ({
    at: (u, v) => {
      const out = (u + 1) / 2;
      return [
        side * (0.7 + out * 2.0),
        -0.35 - out * 0.75,
        v * 0.62 * (1 - out * 0.7) + out * 0.8,
      ];
    },
    from: 0.27,
  })),
  {
    at: (u, v) => {
      const up = (u + 1) / 2;
      return [0, 0.72 + up * 0.36, v * 0.55 * (1 - up) + up * 0.4];
    },
    from: 0.63,
  },
];
const [across, deep] = [10, 5];

function swimmer(): {
  readonly shape: BufferGeometry;
  swim(time: number): void;
} {
  const shape = new BufferGeometry();
  const uv: number[] = [];
  const index: number[] = [];
  const grid = (rows: number, columns: number, first: number): void => {
    for (let i = 0; i < rows; i += 1)
      for (let k = 0; k < columns; k += 1) {
        const a = first + i * (columns + 1) + k;
        index.push(a, a + 1, a + columns + 1);
        index.push(a + 1, a + columns + 2, a + columns + 1);
      }
  };
  for (let i = 0; i <= along; i += 1)
    for (let k = 0; k <= round; k += 1) uv.push(k / round, i / along);
  grid(along, round, 0);
  for (let leaf = 0; leaf < leaves.length; leaf += 1) {
    const first = uv.length / 2;
    for (let i = 0; i <= across; i += 1)
      for (let k = 0; k <= deep; k += 1) uv.push(i / across, k / deep);
    grid(across, deep, first);
  }
  const at = new Float32BufferAttribute(
    new Float32Array((uv.length / 2) * 3),
    3,
  );
  shape.setAttribute("position", at);
  shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  // How far up a place along it is carried by the beat of its tail.
  const beat = (s: number, time: number): number =>
    Math.sin(s * 3.6 - time * 1.7) * (0.06 + 0.75 * s * s);
  return {
    shape,
    swim(time) {
      let n = 0;
      for (let i = 0; i <= along; i += 1) {
        const s = i / along;
        const wide = girth(s);
        const lift = beat(s, time);
        for (let k = 0; k <= round; k += 1) {
          const a = (k / round) * Math.PI * 2;
          const y = Math.cos(a) * wide * 0.86;
          at.setXYZ(
            n,
            Math.sin(a) * wide * (1 - s * 0.25),
            lift + (y < 0 ? y * 0.9 : y),
            s * long,
          );
          n += 1;
        }
      }
      for (const { at: leaf, from } of leaves) {
        const flap = from < 0.5 ? Math.sin(time * 0.9) * 0.22 : 0;
        for (let i = 0; i <= across; i += 1)
          for (let k = 0; k <= deep; k += 1) {
            const [x, y, z] = leaf((i / across) * 2 - 1, k / deep);
            const s = Math.min(1.1, from + z / long);
            at.setXYZ(
              n,
              x,
              y + beat(s, time) + Math.abs(x) * flap,
              from * long + z,
            );
            n += 1;
          }
      }
      at.needsUpdate = true;
      shape.computeVertexNormals();
    },
  };
}

// The blocks round the tower's foot.
function blocks(): Matrix4[] {
  const random = noise(8_803);
  return Array.from({ length: 120 }, () => {
    const angle = random() * Math.PI * 2;
    const far = 2.6 + random() ** 0.8 * 7.4;
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far * 0.62];
    const tall = (0.7 + random() ** 2 * 3.4) * (1.15 - far / 14);
    return new Matrix4().compose(
      new Vector3(x, groundAt(cityAt.x + x, cityAt.z + z) + tall / 2, z),
      new Quaternion().setFromEuler(new Euler(0, random() * 3, 0)),
      new Vector3(0.45 + random() * 0.6, tall, 0.45 + random() * 0.6),
    );
  });
}

export function createWhale(): {
  readonly group: Group;
  update(since: number | null, time: number, kai: Character): void;
} {
  const group = new Group();
  const tower = hologram();
  // Its dust does not shrink with it, so there is none while it is small enough to hold.
  const specks: Object3D[] = [];
  tower.group.traverse((one) => {
    if (one instanceof Points) specks.push(one);
  });
  const streets = solidLight("#38cfff", "#9a6bff", 9, 0.15);
  const city = lightCopies(new BoxGeometry(1, 1, 1), streets, blocks());
  city.position.set(cityAt.x, 0, cityAt.z);
  const { shape, swim } = swimmer();
  const whale = new Group();
  const skin = solidLight("#6fe0ff", "#b48aff", 0, 0.95);
  const wake = createMotes({
    colours: ["#8ff0ff", "#c9b0ff", "#fff3cf"],
    count: 160,
    flow: "orbit",
    high: 0,
    seed: 90,
    size: 0.12,
    wide: 2.1,
  });
  wake.points.position.z = long * 0.5;
  whale.add(lightMesh(shape, skin), wake.points);
  group.add(tower.group, city, whale);
  const held = new Vector3();
  const there = new Vector3();
  return {
    group,
    update(since, time, kai) {
      group.visible = since !== null;
      if (since === null) return;
      // Between his hands; then thrown, a low arc over the meadow; and up.
      held
        .copy(kai.hand("L"))
        .lerp(kai.hand("R"), 0.5)
        .add(there.set(0, -0.06, -0.04));
      const flown = smooth(thrownAt, thrownAt + 1.1, since);
      const opened = smooth(thrownAt + 0.95, thrownAt + 3.6, since);
      const size = small + 3.6 * opened;
      there.set(cityAt.x, groundAt(cityAt.x, cityAt.z), cityAt.z);
      tower.group.scale.setScalar(size);
      tower.group.position
        .copy(held)
        .setY(held.y - 0.86 * small)
        .lerp(there.setY(there.y - 0.7 * size), flown);
      tower.group.position.y += Math.sin(Math.PI * flown) * 1.6;
      tower.show(1, time);
      if (opened < 0.35) for (const one of specks) one.visible = false;
      streets.uniforms.grown.value = -1 + 6.5 * smooth(3.2, 6, since);
      city.visible = since > 3.1;
      // Out from behind the tower, round it and over the family.
      whale.visible = since > 3.9;
      if (!whale.visible) return;
      const way = -2.2 + (since - 3.9) * 0.36;
      const at = (a: number): Vector3 =>
        new Vector3(
          cityAt.x + Math.sin(a) * 6.8,
          6.3 + Math.sin(a * 1.3) * 0.8,
          cityAt.z + 1 + Math.cos(a) * 5.6,
        );
      whale.position.copy(at(way));
      whale.lookAt(at(way - 0.3));
      whale.scale.setScalar(smooth(3.9, 5, since) * 1.05);
      swim(time * 1.3);
      wake.show(smooth(4.2, 5.4, since));
      skin.uniforms.grown.value = 99;
    },
  };
}
