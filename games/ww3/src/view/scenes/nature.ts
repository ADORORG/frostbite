import {
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";

import {
  court,
  courts,
  frontAngle,
  fronts,
  frontSpan,
} from "../../world/town-map.ts";
import { clay, glow, ownClay } from "../clay.ts";
import { pick } from "../../world/pick.ts";

// Hodl Park in its court: a lawn behind the door, a pond and benches, a hedge either side, flower beds along its
// edge, and at its gate (the door) the ring of standing stones round a mat, lit by two lanterns, where the player meditates.
export function createPark(at: number): Group {
  const park = new Group();
  const where = pick(courts, pick(fronts, at).court);
  park.position.set(where.x, 0, where.z);
  const angle = frontAngle(at);
  const span = frontSpan * 1.6;
  const spot = (radius: number, turn = 0): readonly [number, number] => [
    Math.cos(angle + turn) * radius,
    Math.sin(angle + turn) * radius,
  ];
  const lawn = new Mesh(
    new RingGeometry(
      court.face - 1.6,
      court.face + 9,
      24,
      1,
      -(angle + span / 2),
      span,
    ),
    clay("#2f5a30", { prints: 0.12 }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = 0.05;
  lawn.receiveShadow = true;
  park.add(lawn);
  // A hedge along the park's far side (the near side is open to the avenue).
  for (const side of [-1]) {
    const [hx, hz] = spot(court.face + 3, (side * span) / 2);
    const hedge = new Mesh(
      new CapsuleGeometry(0.45, 7, 6, 12),
      ownClay("#2a5a2a", { prints: 0.15 }),
    );
    hedge.rotation.x = Math.PI / 2;
    hedge.position.set(hx, 0.45, hz);
    hedge.rotation.z = -(angle + (side * span) / 2);
    park.add(hedge);
  }
  const [sx, sz] = spot(court.door);
  const stones = new Mesh(
    new TorusGeometry(1.1, 0.05, 6, 40),
    glow("#7ff0e0", 1.2),
  );
  stones.rotation.x = -Math.PI / 2;
  stones.position.set(sx, 0.17, sz);
  park.add(stones);
  for (let stone = 0; stone < 7; stone += 1) {
    const turn = (stone / 7) * Math.PI * 2;
    const rock = new Mesh(
      new CapsuleGeometry(0.14, 0.3 + (stone % 3) * 0.15, 4, 8),
      clay("#8a8478", { prints: 0.2 }),
    );
    rock.position.set(
      sx + Math.cos(turn) * 1.35,
      0.35,
      sz + Math.sin(turn) * 1.35,
    );
    park.add(rock);
  }
  const mat = new Mesh(
    new CylinderGeometry(0.55, 0.55, 0.04, 20),
    ownClay("#7a4a8a", { prints: 0.05 }),
  );
  mat.position.set(sx, 0.16, sz);
  park.add(mat);
  const [px, pz] = spot(court.face + 4, span / 5);
  const pond = new Mesh(
    new CylinderGeometry(1.8, 1.8, 0.05, 28),
    glow("#2a6a9a", 0.5),
  );
  pond.position.set(px, 0.07, pz);
  park.add(pond);
  for (const turn of [-span / 4, span / 3]) {
    const [bx, bz] = spot(court.face + 1.5, turn);
    const bench = new Mesh(
      new CapsuleGeometry(0.2, 1.3, 4, 10),
      clay("#6a4a30", { prints: 0.1 }),
    );
    bench.rotation.z = Math.PI / 2;
    bench.rotation.y = -(angle + turn);
    bench.position.set(bx, 0.45, bz);
    park.add(bench);
  }
  for (let bed = 0; bed < 12; bed += 1) {
    const [fx, fz] = spot(
      court.face - 1.2,
      -span / 2 + 0.06 + (bed / 11) * (span - 0.12),
    );
    const flower = new Mesh(
      new SphereGeometry(0.13, 8, 6),
      glow(pick(["#ff7ab0", "#f2c74a", "#c9b6ff", "#ff9a3a"], bed % 4), 0.6),
    );
    flower.position.set(fx, 0.25, fz);
    park.add(flower);
  }
  for (const side of [-1, 1]) {
    const [lx, lz] = spot(court.door + 0.6, side * 0.16);
    const pole = new Mesh(
      new CylinderGeometry(0.05, 0.05, 1.8, 6),
      clay("#3a3440", { prints: 0.05 }),
    );
    pole.position.set(lx, 0.9, lz);
    const lantern = new Mesh(
      new SphereGeometry(0.16, 10, 8),
      glow("#ffd27a", 2.2),
    );
    lantern.position.set(lx, 1.85, lz);
    park.add(pole, lantern);
  }
  return park;
}
