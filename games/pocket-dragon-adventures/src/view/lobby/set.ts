import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

import type { Burnt } from "../opening/burnt.ts";
import { buildPortal, type Portal } from "../opening/portal.ts";
import { hedgeFragment, portalVertex } from "../opening/portal-shader.ts";
import { seeded } from "../seeded.ts";
import { buildSky } from "../opening/sky.ts";
import { noise, smooth } from "../paint.ts";

// The carousel's set: a round dais of scorched stone in a dark glade, a burning portal standing in its middle, and a low hedge of flames
// round its edge beyond the dragons; standing stones about it with fires at their feet, and burnt trees beyond, all of the opening's own
// wood, rock and earth (`burnt.ts`). The ring the dragons sit on is `ringRadius` from the portal.
export interface LobbySet {
  readonly group: Group;
  readonly portal: Portal;
  readonly portalAt: Vector3;
  // Where flames stand (their feet, in the set's own frame) and how big each is.
  readonly flames: readonly { readonly at: Vector3; readonly size: number }[];
  readonly burn: (t: number) => void;
  readonly dispose: () => void;
}

export const ringRadius = 3;
export const daisRadius = ringRadius + 0.95;
const hedgeTall = 0.5;
const stoneCount = 9;
const treeCount = 12;
// Stones and trees stand all round but for the front, where the camera is.
const clearing = 0.85;
const round = (i: number, count: number): number =>
  clearing + ((i + 0.5) / count) * (Math.PI - clearing) * 2;

// A piece coloured and warmed for the burnt materials: `heat` is how brightly the cracks at a place smoulder.
function scorch(
  shape: PlaneGeometry | CylinderGeometry,
  heat: (x: number, z: number) => number,
): typeof shape {
  const at = shape.getAttribute("position");
  const uv = shape.getAttribute("uv");
  const colours = new Float32Array(at.count * 4);
  for (let i = 0; i < at.count; i += 1) {
    const x = at.getX(i);
    const z = at.getZ(i);
    uv.setXY(i, (x + at.getY(i)) / 2.4, z / 2.4);
    const tone = 0.7 + 0.5 * noise(x * 0.9 + 30, z * 0.9 + 30, 4);
    colours.set([tone, tone, tone, heat(x, z)], i * 4);
  }
  shape.setAttribute("color", new Float32BufferAttribute(colours, 4));
  return shape;
}

export function buildLobbySet(burnt: Burnt): LobbySet {
  const group = new Group();
  const random = seeded(9);
  const flames: { at: Vector3; size: number }[] = [];
  const place = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const at = new Vector3();
  const size = new Vector3();
  const stones = new InstancedMesh(
    burnt.piece("BoulderB"),
    burnt.rock,
    stoneCount,
  );
  for (let i = 0; i < stoneCount; i += 1) {
    const a = round(i, stoneCount);
    const r = ringRadius + 3 + random() * 0.9;
    const tall = 1.5 + random() * 1.5;
    at.set(Math.sin(a) * r, tall * 0.42, Math.cos(a) * r);
    turn.setFromAxisAngle(up, a + (random() - 0.5) * 0.7);
    size.set(0.75 + random() * 0.4, tall, 0.55);
    stones.setMatrixAt(i, place.compose(at, turn, size));
    // A fire at the foot of each, on the side toward the ring.
    for (let k = 0; k < 2; k += 1)
      flames.push({
        at: new Vector3(
          Math.sin(a + (k - 0.5) * 0.12) * (r - 0.5),
          0,
          Math.cos(a + (k - 0.5) * 0.12) * (r - 0.5),
        ),
        size: 0.45 + random() * 0.35,
      });
  }
  const trees = new InstancedMesh(burnt.piece("Grown"), burnt.bark, treeCount);
  for (let i = 0; i < treeCount; i += 1) {
    const a = round(i, treeCount) + (random() - 0.5) * 0.2;
    const r = ringRadius + 5 + random() * 3;
    const tall = 0.8 + random() * 0.4;
    at.set(Math.sin(a) * r, -0.05, Math.cos(a) * r);
    turn.setFromAxisAngle(up, random() * 6);
    trees.setMatrixAt(
      i,
      place.compose(at, turn, size.set(tall * 1.1, tall, tall * 1.1)),
    );
    burnt.flames.forEach((flame, k) => {
      if ((k + i) % 6 !== 0) return;
      flames.push({
        at: flame.at.clone().applyMatrix4(place),
        size: flame.size * 1.3,
      });
    });
  }
  // The hedge of flames round the dais's edge: one band of living fire, there and back round it.
  const time = { value: 0 };
  const hedge = new Mesh(
    new CylinderGeometry(
      daisRadius - 0.06,
      daisRadius - 0.06,
      hedgeTall,
      96,
      1,
      true,
    ).translate(0, 0.1 + hedgeTall / 2, 0),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: hedgeFragment,
      side: DoubleSide,
      transparent: true,
      uniforms: { span: { value: Math.PI * 2 * daisRadius }, time },
      vertexShader: portalVertex,
    }),
  );
  const sky = buildSky(0.3);
  group.add(hedge, sky.mesh);
  const parts = [
    new Mesh(
      scorch(
        new PlaneGeometry(40, 40, 30, 30).rotateX(-Math.PI / 2),
        (x, z) => 0.5 * noise(x * 0.5 + 40, z * 0.5 + 40, 6),
      ),
      burnt.earth,
    ),
    new Mesh(
      scorch(
        new CylinderGeometry(
          daisRadius,
          daisRadius + 0.14,
          0.12,
          72,
          1,
        ).translate(0, 0.06, 0),
        // Hottest at the rim and in the middle, under the portal; cool where the dragons sit.
        (x, z) => 0.18 + 0.8 * smooth(3.4, 3.95, Math.hypot(x, z)),
      ),
      burnt.earth,
    ),
    stones,
    trees,
  ];
  for (const part of parts) {
    part.receiveShadow = true;
    part.frustumCulled = false;
    group.add(part);
  }
  const portalAt = new Vector3(0, 1.36, 0);
  const portal = buildPortal(group, portalAt, burnt.rock, 0, 1.15);
  return {
    // Moves the hedge and the sky on to `t` seconds.
    burn: (t) => {
      time.value = t;
      sky.time.value = t;
    },
    dispose: () => {
      // The burnt pieces and their materials are the opening's kit, shared; what was made here is let go.
      group.traverse((part) => {
        if (part instanceof InstancedMesh) part.dispose();
        else if (part instanceof Mesh) part.geometry.dispose();
      });
    },
    flames,
    group,
    portal,
    portalAt,
  };
}
