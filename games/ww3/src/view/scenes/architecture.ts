import {
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  TorusGeometry,
  type Material,
} from "three";

import { lettering, paintedTexture } from "../canvas.ts";
import { glow } from "../clay.ts";
import { createPenthouse } from "./penthouse.ts";

// Pieces of the town's building shared by its fronts: arches, curved walls, neon signs, and what turns round the tower on the plaza. A part
// placed at an angle round a court turns to look in at its middle.

// Turns an object placed at (cos a, sin a) on the ring to face the centre.
export function faceIn(part: { rotation: { y: number } }, angle: number): void {
  part.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));
}

// An arched opening: a rectangle with a half-circle on top, `width` wide and `height` tall to the top of the arch.
export function archShape(width: number, height: number): ShapeGeometry {
  const half = width / 2;
  const shape = new Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(-half, height - half);
  shape.absarc(0, height - half, half, Math.PI, 0, true);
  shape.lineTo(half, 0);
  shape.lineTo(-half, 0);
  return new ShapeGeometry(shape, 16);
}

// A neon sign facing in, with its lettering painted once.
export function neonSign(text: string, colour: string, width: number): Mesh {
  const texture = paintedTexture(320, 64, (ink, w, h) => {
    ink.fillStyle = "#0b0716";
    ink.fillRect(0, 0, w, h);
    lettering(
      ink,
      text,
      w / 2,
      h / 2,
      text.length > 12 ? 24 : 30,
      colour,
      "Impact, sans-serif",
    );
  });
  return new Mesh(
    new PlaneGeometry(width, 0.65),
    new MeshBasicMaterial({ color: "#ffffff", fog: false, map: texture }),
  );
}

// A front's curved wall round the ring from `angle - span / 2` to `angle + span / 2`, at `radius`, `height` tall, with a rounded lip
// along its top.
export function curvedWall(
  angle: number,
  span: number,
  radius: number,
  height: number,
  paint: Material,
): Group {
  const made = new Group();
  // Three's cylinders go round from +z; the ring's angles from +x.
  const start = Math.PI / 2 - (angle + span / 2);
  const wall = new Mesh(
    new CylinderGeometry(radius, radius, height, 20, 1, true, start, span),
    paint,
  );
  wall.position.y = height / 2;
  wall.material.side = DoubleSide;
  wall.castShadow = true;
  wall.receiveShadow = true;
  const lip = new Mesh(
    new TorusGeometry(radius - 0.1, 0.32, 8, 28, span),
    paint,
  );
  lip.rotation.x = -Math.PI / 2;
  lip.rotation.z = -(angle + span / 2);
  lip.position.y = height;
  made.add(wall, lip);
  return made;
}

// What goes round the tower on the plaza (its walls are drawn with the shops': `shops.ts`): rings of light rising and falling, a crown that
// turns, the show's name going round it, the penthouse on top and the glass elevator up its face.
export function createSpire(): {
  readonly group: Group;
  lift(rise: number): void;
  update(time: number): void;
} {
  const group = new Group();
  // On top, the penthouse and its roof deck; up the south face, its glass elevator (`penthouse.ts`).
  const penthouse = createPenthouse();
  group.add(penthouse.group);
  const rings: Mesh[] = [];
  for (let at = 0; at < 6; at += 1) {
    const lit = new Mesh(
      new TorusGeometry(3.5, 0.06, 8, 64),
      glow(at % 2 === 0 ? "#7ff0e0" : "#ff7ab0", 2),
    );
    lit.position.y = 5.4 + at * 2.9;
    lit.rotation.x = Math.PI / 2;
    group.add(lit);
    rings.push(lit);
  }
  const crown = new Mesh(
    new TorusGeometry(1.4, 0.25, 10, 40),
    glow("#f2c74a", 3),
  );
  crown.position.y = 23.5;
  group.add(crown);
  const name = paintedTexture(512, 128, (ink, w, h) => {
    ink.fillStyle = "#1a0a2a";
    ink.fillRect(0, 0, w, h);
    lettering(ink, "WW3 · GENESIS MANIA", w / 2, h / 2, 54, "#f2c74a");
  });
  const banner = new Mesh(
    new CylinderGeometry(3.62, 3.62, 1.3, 48, 1, true),
    new MeshBasicMaterial({
      color: "#ffffff",
      fog: false,
      map: name,
      side: DoubleSide,
    }),
  );
  banner.position.y = 10.5;
  group.add(banner);
  return {
    group,
    lift: penthouse.lift,
    update(time) {
      penthouse.update(time);
      rings.forEach((lit, at) => {
        lit.rotation.z = time * (0.3 + at * 0.1) * (at % 2 === 0 ? 1 : -1);
        lit.position.y = 5.4 + at * 2.9 + Math.sin(time * 0.8 + at) * 0.25;
      });
      crown.rotation.x = Math.PI / 2 + Math.sin(time * 0.6) * 0.3;
      crown.rotation.z = time * 0.7;
      banner.rotation.y = time * 0.15;
    },
  };
}
