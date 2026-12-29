import {
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  TorusGeometry,
} from "three";

import { clay, glow, metal } from "../clay.ts";

// The penthouse on top of the plaza's spire: a round glass room with a warm band of light, its roof a deck behind a glass railing (where
// private matches are fought, a purple circle marking the floor), and up the spire's south face a glass elevator, a lit cab riding two
// rails from the plaza to the penthouse floor.

// Heights in the spire: the cab's floor at the bottom and top of its run, and the roof deck's surface.
export const liftBottom = 0.5;
export const liftTop = 22;
export const roofTop = 25.3;
// Where the elevator runs: its cab's middle, on the plaza (the door is `liftDoor` in `street.ts`).
export const liftZ = 4.6;

export interface Penthouse {
  readonly group: Group;
  // The cab, `rise` of the way up (0 at the plaza, 1 at the penthouse).
  lift(rise: number): void;
  update(time: number): void;
}

const glass = (opacity: number): MeshBasicMaterial =>
  new MeshBasicMaterial({
    color: "#bfe8ff",
    depthWrite: false,
    opacity,
    side: DoubleSide,
    transparent: true,
  });

export function createPenthouse(): Penthouse {
  const group = new Group();
  const floor = new Mesh(
    new CylinderGeometry(3.9, 3.9, 0.3, 48),
    clay("#2a2440", { prints: 0.06 }),
  );
  floor.position.y = liftTop - 0.15;
  const walls = new Mesh(
    new CylinderGeometry(3.7, 3.7, 3, 48, 1, true),
    glass(0.22),
  );
  walls.position.y = liftTop + 1.5;
  const band = new Mesh(
    new TorusGeometry(3.65, 0.06, 8, 64),
    glow("#ffd27a", 2),
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = liftTop + 2.85;
  const deck = new Mesh(
    new CylinderGeometry(4.4, 4.2, 0.35, 48),
    clay("#3a3450", { prints: 0.08 }),
  );
  deck.position.y = roofTop - 0.175;
  deck.receiveShadow = true;
  const circle = new Mesh(new CircleGeometry(3, 48), clay("#5a3a9a"));
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = roofTop + 0.01;
  circle.receiveShadow = true;
  const railing = new Mesh(
    new CylinderGeometry(4.15, 4.15, 1, 48, 1, true),
    glass(0.3),
  );
  railing.position.y = roofTop + 0.5;
  const rail = new Mesh(new TorusGeometry(4.15, 0.05, 8, 64), metal("#e8eaee"));
  rail.rotation.x = Math.PI / 2;
  rail.position.y = roofTop + 1;
  const edge = new Mesh(
    new TorusGeometry(4.35, 0.05, 6, 64),
    glow("#7ff0e0", 2.2),
  );
  edge.rotation.x = Math.PI / 2;
  edge.position.y = roofTop - 0.1;
  group.add(floor, walls, band, deck, circle, railing, rail, edge);
  // The elevator: two rails up the spire's face and a glass cab with a lit roof.
  for (const side of [-1, 1]) {
    const runner = new Mesh(
      new BoxGeometry(0.12, liftTop + 2.6, 0.12),
      metal("#9aa0aa"),
    );
    runner.position.set(side * 0.85, (liftTop + 2.6) / 2, liftZ - 0.6);
    group.add(runner);
  }
  const cab = new Group();
  const box = new Mesh(new BoxGeometry(1.5, 2.5, 1.5), glass(0.25));
  box.position.y = 1.25;
  const base = new Mesh(new BoxGeometry(1.6, 0.12, 1.6), metal("#5a5f6a"));
  const top = new Mesh(new BoxGeometry(1.6, 0.12, 1.6), glow("#ffe8b0", 1.4));
  top.position.y = 2.5;
  cab.add(box, base, top);
  cab.position.set(0, liftBottom, liftZ);
  group.add(cab);
  return {
    group,
    lift(rise) {
      const at = Math.max(0, Math.min(1, rise));
      cab.position.y = liftBottom + (liftTop - liftBottom) * at;
    },
    update(time) {
      band.rotation.z = time * 0.2;
      edge.scale.setScalar(1 + Math.sin(time * 2) * 0.01);
    },
  };
}
