import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from "three";

import { faced } from "./faced.ts";
import { type Kit, solid } from "./kit.ts";
import { surfacing } from "./stone.ts";

// The old incubator the eggs are hatched in: a metal drum banded and riveted, red below, dented and scuffed, on three stout feet, with a
// glass dome, coils warming under its grate, a tube of green light with a black pipe, a little screen, its knobs and a dial.
const scuffed = (colour: string, metal: number, rough: number) => {
  const made = new MeshStandardMaterial({
    color: colour,
    metalness: metal,
    normalMap: surfacing("rock").normalMap,
    roughness: rough,
    roughnessMap: surfacing("floor").roughnessMap,
  });
  made.normalScale.setScalar(0.22);
  return made;
};

export function incubatorDrum(kit: Kit): {
  readonly group: Group;
  readonly dome: Mesh;
} {
  const group = new Group();
  const metal = scuffed("#a4a9ab", 0.45, 0.5);
  const red = scuffed("#b8342c", 0.25, 0.55);
  const brass = scuffed("#d9a84a", 0.55, 0.4);
  const around = (count: number, radius: number, y: number, size: number) =>
    Array.from({ length: count }, (_, k) => {
      const a = (k / count) * Math.PI * 2;
      return new SphereGeometry(size, 6, 5).translate(
        Math.cos(a) * radius,
        y,
        Math.sin(a) * radius,
      );
    });
  const drum = (
    top: number,
    bottom: number,
    high: number,
    y: number,
  ): BufferGeometry =>
    faced(new CylinderGeometry(top, bottom, high, 40).translate(0, y, 0), 1.6);
  group.add(
    solid(
      [
        drum(0.62, 0.65, 0.4, 0.56),
        drum(0.72, 0.7, 0.05, 0.815),
        drum(0.69, 0.66, 0.05, 0.765),
        // The upright seams its plates are joined by.
        ...[0, 1, 2, 3, 4, 5].map((k) =>
          new BoxGeometry(0.03, 0.38, 0.02)
            .translate(0, 0.56, 0.645)
            .rotateY((k / 6) * Math.PI * 2 + 0.5),
        ),
      ],
      metal,
    ),
    solid(
      [
        drum(0.66, 0.68, 0.27, 0.2),
        ...[0, 1, 2].map((k) =>
          new CylinderGeometry(0.09, 0.13, 0.12, 10)
            .translate(0.56, 0.05, 0)
            .rotateY((k / 3) * Math.PI * 2 + 0.3),
        ),
      ],
      red,
    ),
    solid(
      [
        new TorusGeometry(0.672, 0.018, 6, 48)
          .rotateX(Math.PI / 2)
          .translate(0, 0.345, 0),
        new TorusGeometry(0.69, 0.016, 6, 48)
          .rotateX(Math.PI / 2)
          .translate(0, 0.08, 0),
        new TorusGeometry(0.6, 0.02, 6, 48)
          .rotateX(Math.PI / 2)
          .translate(0, 0.86, 0),
        ...around(22, 0.655, 0.4, 0.013),
        ...around(22, 0.632, 0.72, 0.013),
        // The dial beside the screen.
        new CylinderGeometry(0.075, 0.075, 0.03, 20)
          .rotateX(Math.PI / 2)
          .translate(-0.18, 0.6, 0.62),
      ],
      brass,
    ),
  );
  const coils = new Mesh(
    new TorusGeometry(0.22, 0.02, 6, 32).rotateX(Math.PI / 2),
    new MeshStandardMaterial({
      color: "#2a0d06",
      emissive: "#ff5a1c",
      emissiveIntensity: 1.6,
    }),
  );
  coils.position.y = 0.862;
  const outer = coils.clone();
  outer.scale.set(1.5, 1, 1.5);
  group.add(coils, outer);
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
