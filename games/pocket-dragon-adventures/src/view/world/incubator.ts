import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from "three";

import { type Kit, solid } from "./kit.ts";

// The savanna's own things: the flat-topped trees, and the old incubator the eggs are hatched in (a metal drum, red below, with a glass
// dome, a tube of green light with a black pipe, a little screen and its knobs).
export function tree(kit: Kit, leaves: MeshStandardMaterial): Group {
  const group = new Group();
  group.add(
    solid(
      [
        new CylinderGeometry(0.16, 0.32, 4.2, 8).translate(0, 2.1, 0),
        new CylinderGeometry(0.08, 0.14, 2, 6)
          .rotateZ(0.7)
          .translate(0.7, 3.6, 0),
      ],
      kit.wood,
    ),
  );
  const canopy = [0, 1, 2, 3, 4].map((i) =>
    new SphereGeometry(1.6, 10, 6)
      .scale(1.5, 0.34, 1.2)
      .translate(
        Math.cos(i * 1.3) * 1.4,
        4.4 + (i % 2) * 0.3,
        Math.sin(i * 1.3) * 1.1,
      ),
  );
  group.add(solid(canopy, leaves));
  return group;
}

export function incubatorDrum(kit: Kit): {
  readonly group: Group;
  readonly dome: Mesh;
} {
  const group = new Group();
  const metal = new MeshStandardMaterial({
    color: "#8b9094",
    metalness: 0.6,
    roughness: 0.55,
  });
  const red = new MeshStandardMaterial({
    color: "#b5302a",
    metalness: 0.3,
    roughness: 0.6,
  });
  group.add(
    solid(
      [
        new CylinderGeometry(0.62, 0.66, 0.42, 28).translate(0, 0.55, 0),
        new CylinderGeometry(0.7, 0.7, 0.08, 28).translate(0, 0.8, 0),
      ],
      metal,
    ),
  );
  group.add(
    solid(
      [new CylinderGeometry(0.66, 0.68, 0.34, 28).translate(0, 0.17, 0)],
      red,
    ),
  );
  const grate = solid(
    [
      new TorusGeometry(0.42, 0.03, 6, 28)
        .rotateX(Math.PI / 2)
        .translate(0, 0.85, 0),
      new CylinderGeometry(0.4, 0.4, 0.03, 28).translate(0, 0.84, 0),
    ],
    kit.iron,
  );
  group.add(grate);
  const screen = new Mesh(
    new BoxGeometry(0.34, 0.14, 0.04),
    new MeshStandardMaterial({
      color: "#101615",
      emissive: "#3cff7a",
      emissiveIntensity: 0.35,
    }),
  );
  screen.position.set(0.1, 0.55, 0.63);
  group.add(screen);
  const knobs = [0, 1, 2].map((i) =>
    new SphereGeometry(0.035, 8, 6).translate(-0.18 + i * 0.07, 0.45, 0.65),
  );
  group.add(
    solid(
      knobs,
      new MeshStandardMaterial({
        color: "#d8c24a",
        metalness: 0.4,
        roughness: 0.4,
      }),
      false,
    ),
  );
  const tube = new Mesh(
    new CylinderGeometry(0.07, 0.07, 0.6, 12),
    new MeshStandardMaterial({
      color: "#46ff6e",
      emissive: "#2cff5a",
      emissiveIntensity: 1.2,
      opacity: 0.85,
      roughness: 0.1,
      transparent: true,
    }),
  );
  tube.position.set(-0.78, 0.7, 0.1);
  const pipe = solid(
    [
      new CylinderGeometry(0.06, 0.06, 0.35, 10).translate(-0.78, 1.15, 0.1),
      new TorusGeometry(0.12, 0.06, 8, 12, Math.PI / 2)
        .rotateY(Math.PI / 2)
        .translate(-0.78, 1.3, -0.02),
    ],
    new MeshStandardMaterial({ color: "#151515", roughness: 0.5 }),
  );
  group.add(tube, pipe);
  const dome = new Mesh(
    new SphereGeometry(0.58, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(
      1,
      1.25,
      1,
    ),
    new MeshStandardMaterial({
      color: "#d8f0ff",
      metalness: 0.1,
      opacity: 0.22,
      roughness: 0.05,
      transparent: true,
    }),
  );
  dome.position.y = 0.86;
  group.add(dome);
  return { dome, group };
}
