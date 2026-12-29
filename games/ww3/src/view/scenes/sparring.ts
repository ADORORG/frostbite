import {
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  SphereGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import {
  aroundCourt,
  court,
  frontAngle,
  frontOf,
} from "../../world/town-map.ts";
import { deck, gap, walkWidth, walkways } from "../arena/layout.ts";
import { createRings } from "../arena/rings.ts";
import { clay, glow, metal } from "../clay.ts";

// The Sparring Grounds out in the Parkland, behind its gate: three practice rings laid out exactly as the arena's three (so a spar can
// be wrestled right here, the town moved under the match), raised on their decks over a lawn, joined by wooden walkways, with
// floodlights on poles and benches for whoever stops to watch.

// The middle of the grounds' triangle of rings, in the town.
export function sparringAt(): readonly [number, number] {
  const at = frontOf("park", 1);
  return aroundCourt(3, frontAngle(at), court.face + 9);
}

export function createSparring(): Group {
  const group = new Group();
  const [x, z] = sparringAt();
  group.position.set(x, deck, z);
  const lawn = new Mesh(
    new CircleGeometry(10, 40),
    clay("#3f7a3a", { prints: 0.12 }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -deck + 0.03;
  lawn.receiveShadow = true;
  group.add(lawn, createRings());
  for (const { mx, mz, ux, uz } of walkways) {
    const boards = new Mesh(
      new RoundedBoxGeometry(walkWidth, 0.14, gap - 5.4, 2, 0.05),
      clay("#8a6a4a", { prints: 0.12 }),
    );
    boards.position.set(mx, -0.07, mz);
    boards.rotation.y = Math.atan2(ux, uz);
    boards.receiveShadow = true;
    group.add(boards);
    for (const side of [-1, 1]) {
      const leg = new Mesh(
        new CylinderGeometry(0.08, 0.08, deck, 8),
        metal("#5a5f6a"),
      );
      leg.position.set(mx + uz * side * 0.7, -deck / 2, mz - ux * side * 0.7);
      group.add(leg);
    }
  }
  for (let pole = 0; pole < 3; pole += 1) {
    const turn = (pole / 3) * Math.PI * 2 + Math.PI / 3;
    const px = Math.cos(turn) * 8.6;
    const pz = Math.sin(turn) * 8.6;
    const mast = new Mesh(
      new CylinderGeometry(0.1, 0.14, 7, 8),
      metal("#3a3f4a"),
    );
    mast.position.set(px, 3.5 - deck, pz);
    const lamp = new Mesh(
      new SphereGeometry(0.45, 14, 10),
      glow("#fff2d0", 2.6),
    );
    lamp.position.set(px, 7 - deck, pz);
    const bench = new Mesh(
      new RoundedBoxGeometry(2, 0.3, 0.5, 2, 0.12),
      clay("#6a4a30", { prints: 0.1 }),
    );
    bench.position.set(px * 0.82, 0.45 - deck, pz * 0.82);
    bench.rotation.y = -turn + Math.PI / 2;
    group.add(mast, lamp, bench);
  }
  return group;
}
