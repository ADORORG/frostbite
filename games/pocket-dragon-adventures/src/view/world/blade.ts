import {
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
} from "three";

import { faced } from "./faced.ts";
import { type Kit, solid } from "./kit.ts";
import { surfacing } from "./stone.ts";

export const armLength = 3.25;

// A blade: a crescent of old steel on an iron rod, ground to an edge along its curve, pitted and nicked, with a boss where it is bolted.
export function blade(kit: Kit): Group {
  const swing = new Group();
  const rod = new CylinderGeometry(0.035, 0.035, armLength - 0.35, 8).translate(
    0,
    -(armLength - 0.35) / 2,
    0,
  );
  const rings = [0.5, 1.3, 2.1].map((down) =>
    new CylinderGeometry(0.055, 0.055, 0.07, 10).translate(0, -down, 0),
  );
  const boss = new SphereGeometry(0.12, 12, 8)
    .scale(0.7, 1, 1)
    .translate(0, -armLength + 0.28, 0);
  swing.add(solid([rod, ...rings, boss], kit.iron));
  const outline = new Shape();
  const wide = 0.64;
  outline.moveTo(-wide, 0.1);
  for (let k = 1; k <= 30; k += 1) {
    const a = Math.PI + (k / 30) * Math.PI;
    // A nick here and there in its edge.
    const nick = k % 7 === 3 || k === 19 ? 0.965 : 1;
    outline.lineTo(Math.cos(a) * wide * nick, Math.sin(a) * wide * nick);
  }
  outline.lineTo(wide, 0.1);
  outline.quadraticCurveTo(0.3, -0.12, 0.12, -0.04);
  outline.lineTo(0.09, 0.2);
  outline.lineTo(-0.09, 0.2);
  outline.lineTo(-0.12, -0.04);
  outline.quadraticCurveTo(-0.3, -0.12, -wide, 0.1);
  const edge = new ExtrudeGeometry(outline, {
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.06,
    bevelThickness: 0.013,
    depth: 0.004,
  })
    .translate(0, -armLength + 0.15, -0.002)
    .rotateY(Math.PI / 2);
  // The Depths keep their reflections low, so polished metal would show black: this is worn grey steel.
  const steel = new MeshStandardMaterial({
    color: "#b4bcc2",
    metalness: 0.5,
    normalMap: surfacing("rock").normalMap,
    roughness: 0.34,
  });
  steel.normalScale.setScalar(0.14);
  swing.add(solid([faced(edge)], steel));
  return swing;
}
