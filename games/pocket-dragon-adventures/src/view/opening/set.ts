import {
  AdditiveBlending,
  type BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { portalFragment, portalVertex } from "./portal-shader.ts";

// The opening's set: a forest at night going up in flames, a path of scorched earth running through it, and at its end a portal of
// swirling light. Trunks and bare branches are charred black, embers glowing in them; where they burn (their tops, their branches' tips,
// their feet) is given as points for the flames (drawn as glows each frame), and a wall of fire sweeps along the path behind the dragon. Everything is built from a seeded
// count, so the forest is the same every time.
export interface OpeningSet {
  readonly group: Group;
  // Where flames stand on the trees (in the set's own frame), and how big each is.
  readonly flames: readonly { readonly at: Vector3; readonly size: number }[];
  readonly portal: Vector3;
  readonly portalTime: { value: number };
  readonly portalFlare: { value: number };
  readonly crowns: MeshStandardMaterial;
  readonly dispose: () => void;
}

// A small seeded random number source, so the forest grows the same way every time.
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The path runs along z, from the far end of the forest (negative) to the portal.
export const portalZ = 8;
const alongZ = new Vector3(0, 0, 1);
const upward = new Vector3(0, 1, 0);

export function buildOpeningSet(): OpeningSet {
  const group = new Group();
  const random = seeded(31);
  const trunks: BufferGeometry[] = [];
  const rocks: BufferGeometry[] = [];
  const flames: { at: Vector3; size: number }[] = [];
  for (let i = 0; i < 34; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    // Thirty trees along the path, and four close about the portal.
    const near = i >= 30;
    const x =
      side * (near ? 2.2 + (i % 4 >= 2 ? 1.3 : 0) : 2.3 + random() * 6.5);
    const z = near
      ? portalZ - 1.6 + (i % 4 >= 2 ? 2.4 : 0)
      : -24 + (i / 30) * 31 + random() * 1.4;
    const height = 3 + random() * 2.6;
    const lean = (random() - 0.5) * 0.25;
    trunks.push(
      new CylinderGeometry(0.1 + random() * 0.08, 0.26, height, 7)
        .translate(0, height / 2, 0)
        .rotateZ(lean)
        .translate(x, 0, z),
    );
    // Bare branches, burning at their tips; the trunk burning at its top.
    for (let b = 0; b < 3; b += 1) {
      const up = height * (0.45 + b * 0.16);
      const tilt = 0.9 + random() * 0.5;
      const turn = random() * Math.PI * 2;
      const from = new Vector3(x - Math.sin(lean) * up, up, z);
      trunks.push(
        new CylinderGeometry(0.03, 0.07, 1.3, 5)
          .translate(0, 0.65, 0)
          .rotateZ(tilt)
          .rotateY(turn)
          .translate(from.x, from.y, from.z),
      );
      const tip = new Vector3(0, 1.2, 0)
        .applyAxisAngle(alongZ, tilt)
        .applyAxisAngle(upward, turn)
        .add(from);
      flames.push({ at: tip, size: 0.55 + random() * 0.4 });
    }
    flames.push({
      at: new Vector3(x - Math.sin(lean) * height, height * 0.97, z),
      size: 1 + random() * 0.5,
    });
    for (const up of [0.35, 0.7])
      flames.push({
        at: new Vector3(x - Math.sin(lean) * height * up, height * up, z),
        size: 0.7 + random() * 0.4,
      });
    flames.push({ at: new Vector3(x, 0.25, z), size: 0.7 + random() * 0.5 });
    if (i % 3 === 0)
      rocks.push(
        new DodecahedronGeometry(0.25 + random() * 0.35, 0)
          .scale(1.3, 0.7, 1)
          .translate(side * (1.4 + random() * 1.2), 0.12, z + 1),
      );
  }
  const charred = new MeshStandardMaterial({
    color: "#17100d",
    emissive: new Color("#ff3a0a"),
    emissiveIntensity: 0.06,
    roughness: 0.92,
  });
  const stone = new MeshStandardMaterial({ color: "#221c18", roughness: 0.95 });
  const earth = new MeshStandardMaterial({ color: "#1b120d", roughness: 1 });
  const parts = [
    new Mesh(mergeGeometries(trunks), charred),
    new Mesh(mergeGeometries(rocks), stone),
    new Mesh(new PlaneGeometry(60, 90).rotateX(-Math.PI / 2), earth),
  ];
  for (const part of parts) {
    part.receiveShadow = true;
    group.add(part);
  }
  // The portal: a disc of swirling light in a ring, standing across the path.
  const portalTime = { value: 0 };
  const portalFlare = { value: 0 };
  const portal = new Vector3(0, 1.35, portalZ);
  const disc = new Mesh(
    new CircleGeometry(1.45, 72),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: portalFragment,
      side: DoubleSide,
      transparent: true,
      uniforms: { flare: portalFlare, time: portalTime },
      vertexShader: portalVertex,
    }),
  );
  disc.position.copy(portal);
  disc.rotation.y = Math.PI;
  const ring = new Mesh(
    new TorusGeometry(1.5, 0.07, 10, 72),
    new MeshStandardMaterial({
      color: "#0d2a30",
      emissive: new Color("#58eaff"),
      emissiveIntensity: 2.6,
      roughness: 0.3,
    }),
  );
  ring.position.copy(portal);
  group.add(disc, ring);
  return {
    crowns: charred,
    dispose: () => {
      group.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        part.geometry.dispose();
        const materials = Array.isArray(part.material)
          ? part.material
          : [part.material];
        for (const material of materials) material.dispose();
      });
    },
    flames,
    group,
    portal,
    portalFlare,
    portalTime,
  };
}
