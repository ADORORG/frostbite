import {
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { seeded } from "../opening/set.ts";
import { buildPortal, type Portal } from "../opening/portal.ts";

// The carousel's set: a round dais of old stone in a dark glade, a portal standing in its middle, a ring of light round its edge where the
// dragons sit, and standing stones beyond with runes glowing in them. The ring the dragons sit on is `ringRadius` from the portal.
export interface LobbySet {
  readonly group: Group;
  readonly portal: Portal;
  readonly portalAt: Vector3;
  // Where the runes glow (for motes and lamps), in the set's own frame.
  readonly runes: readonly Vector3[];
  readonly glow: MeshStandardMaterial;
  readonly dispose: () => void;
}

export const ringRadius = 3;

export function buildLobbySet(): LobbySet {
  const group = new Group();
  const random = seeded(9);
  const stones: BufferGeometry[] = [];
  const marks: BufferGeometry[] = [];
  const runes: Vector3[] = [];
  for (let i = 0; i < 11; i += 1) {
    const a = (i / 11) * Math.PI * 2 + 0.15;
    const r = ringRadius + 3.2 + random() * 0.8;
    const tall = 1.4 + random() * 1.2;
    const at = new Vector3(Math.sin(a) * r, 0, Math.cos(a) * r);
    stones.push(
      new BoxGeometry(0.55, tall, 0.32)
        .translate(0, tall / 2, 0)
        .rotateY(a + (random() - 0.5) * 0.3)
        .translate(at.x, 0, at.z),
    );
    const rune = at
      .clone()
      .setY(tall * 0.62)
      .multiplyScalar(1);
    rune.x -= Math.sin(a) * 0.17;
    rune.z -= Math.cos(a) * 0.17;
    marks.push(
      new BoxGeometry(0.16, 0.24, 0.02)
        .rotateY(a)
        .translate(rune.x, rune.y, rune.z),
    );
    runes.push(rune);
  }
  const rock = new MeshStandardMaterial({ color: "#2a2b2f", roughness: 0.92 });
  const moss = new MeshStandardMaterial({ color: "#121c1a", roughness: 1 });
  const glow = new MeshStandardMaterial({
    color: "#0d2a30",
    emissive: new Color("#58eaff"),
    emissiveIntensity: 1.6,
    roughness: 0.4,
  });
  const parts = [
    new Mesh(new CircleGeometry(30, 48).rotateX(-Math.PI / 2), moss),
    new Mesh(
      new CylinderGeometry(
        ringRadius + 0.9,
        ringRadius + 1.05,
        0.12,
        64,
      ).translate(0, 0.06, 0),
      rock,
    ),
    new Mesh(mergeGeometries(stones), rock),
    new Mesh(mergeGeometries(marks), glow),
    new Mesh(
      new TorusGeometry(ringRadius + 0.75, 0.025, 6, 96)
        .rotateX(Math.PI / 2)
        .translate(0, 0.13, 0),
      glow,
    ),
    new Mesh(
      new TorusGeometry(1.05, 0.02, 6, 64)
        .rotateX(Math.PI / 2)
        .translate(0, 0.13, 0),
      glow,
    ),
  ];
  for (const part of parts) {
    part.receiveShadow = true;
    group.add(part);
  }
  const portalAt = new Vector3(0, 1.3, 0);
  const portal = buildPortal(group, portalAt, 0, 1.15);
  return {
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
    glow,
    group,
    portal,
    portalAt,
    runes,
  };
}
