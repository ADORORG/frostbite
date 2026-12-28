import {
  CapsuleGeometry,
  Group,
  Mesh,
  SphereGeometry,
  TorusGeometry,
  type Object3D,
} from "three";

import { plaza, railAt } from "../../world/town-map.ts";
import { glow, metal, ownClay } from "../clay.ts";

// The traffic round the hometown, as in Degen Dungeon, every vehicle rounded and floating: hover cars in the sky lane over the hover
// road, a hover bike weaving faster, a hover bus, the sky tram on its glowing rail above the shops, delivery drones carrying parcels,
// and a blimp drifting round high over everything. All of it goes round and round the ring; none of it touches the street below.

export interface Traffic {
  readonly group: Group;
  update(time: number): void;
}

interface Mover {
  readonly body: Object3D;
  // Metres from the centre, metres up, radians a second (negative goes the other way), and where round it starts.
  readonly radius: number;
  readonly height: number;
  readonly speed: number;
  readonly start: number;
  readonly bob: number;
}

function hoverCar(colour: string, long: number): Group {
  const made = new Group();
  const body = new Mesh(
    new CapsuleGeometry(0.5, long, 6, 16),
    ownClay(colour, { prints: 0.03 }),
  );
  body.rotation.z = Math.PI / 2;
  const canopy = new Mesh(
    new SphereGeometry(0.45, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    glow("#9fdcff", 0.8),
  );
  canopy.position.set(-0.1, 0.3, 0);
  canopy.scale.set(1.5, 1, 1);
  const under = new Mesh(
    new TorusGeometry(0.5, 0.06, 6, 24),
    glow("#ff7ab0", 2.4),
  );
  under.rotation.x = Math.PI / 2;
  under.position.y = -0.45;
  made.add(body, canopy, under);
  return made;
}

function bike(): Group {
  const made = new Group();
  const body = new Mesh(
    new CapsuleGeometry(0.22, 1.2, 4, 12),
    ownClay("#39c46a", { prints: 0.03 }),
  );
  body.rotation.z = Math.PI / 2;
  const rider = new Mesh(
    new CapsuleGeometry(0.2, 0.5, 4, 10),
    ownClay("#2a2a3a", { prints: 0.03 }),
  );
  rider.position.set(-0.1, 0.45, 0);
  const helmet = new Mesh(
    new SphereGeometry(0.17, 12, 10),
    glow("#f2c74a", 0.8),
  );
  helmet.position.set(0.05, 0.85, 0);
  made.add(body, rider, helmet);
  return made;
}

function drone(): Group {
  const made = new Group();
  const core = new Mesh(new SphereGeometry(0.3, 14, 10), metal("#c8ccd4"));
  const parcel = new Mesh(
    new CapsuleGeometry(0.18, 0.2, 4, 8),
    ownClay("#c9a46a", { prints: 0.1 }),
  );
  parcel.position.y = -0.45;
  made.add(core, parcel);
  for (let arm = 0; arm < 4; arm += 1) {
    const rotor = new Mesh(
      new TorusGeometry(0.2, 0.03, 4, 16),
      glow("#7ff0e0", 1.8),
    );
    rotor.rotation.x = Math.PI / 2;
    rotor.position.set(
      Math.cos((arm * Math.PI) / 2) * 0.45,
      0.1,
      Math.sin((arm * Math.PI) / 2) * 0.45,
    );
    made.add(rotor);
  }
  return made;
}

function blimp(): Group {
  const made = new Group();
  const hull = new Mesh(
    new CapsuleGeometry(2.4, 7, 8, 24),
    ownClay("#efe3c8", { prints: 0.04 }),
  );
  hull.rotation.z = Math.PI / 2;
  const band = new Mesh(
    new TorusGeometry(2.45, 0.2, 8, 32),
    glow("#ff7ab0", 1.6),
  );
  band.rotation.y = Math.PI / 2;
  const cabin = new Mesh(
    new CapsuleGeometry(0.6, 1.4, 4, 12),
    glow("#f2c74a", 0.6),
  );
  cabin.rotation.z = Math.PI / 2;
  cabin.position.y = -2.6;
  made.add(hull, band, cabin);
  return made;
}

function tram(): Group {
  const made = new Group();
  for (let car = 0; car < 3; car += 1) {
    const carriage = new Mesh(
      new CapsuleGeometry(0.8, 3, 6, 16),
      ownClay(car === 0 ? "#f2c74a" : "#efe3c8", { prints: 0.03 }),
    );
    carriage.rotation.z = Math.PI / 2;
    carriage.position.x = -car * 4.8;
    const windows = new Mesh(
      new CapsuleGeometry(0.82, 2.4, 4, 16),
      glow("#9fdcff", 0.5),
    );
    windows.rotation.z = Math.PI / 2;
    windows.scale.set(1, 0.4, 1);
    windows.position.set(-car * 4.8, 0.25, 0);
    made.add(carriage, windows);
  }
  return made;
}

export function createTraffic(): Traffic {
  const group = new Group();
  const movers: Mover[] = [
    ...["#e0464a", "#3fb4e8", "#f2c74a", "#ff7ab0", "#7a5af5"].map(
      (colour, at) => ({
        bob: 0.15,
        body: hoverCar(colour, 1.4 + (at % 2) * 0.5),
        height: 3.4 + (at % 2) * 0.8,
        radius: plaza.ring - 1.5 + (at % 3) * 1.4,
        speed: (at % 2 === 0 ? 1 : -1) * (0.22 + at * 0.03),
        start: at * 1.3,
      }),
    ),
    {
      bob: 0.2,
      body: bike(),
      height: 3.0,
      radius: plaza.ring,
      speed: 0.42,
      start: 2,
    },
    {
      bob: 0.1,
      body: hoverCar("#2fd3c7", 4),
      height: 4.6,
      radius: plaza.ring + 1,
      speed: -0.12,
      start: 4,
    },
    {
      bob: 0.02,
      body: tram(),
      height: 10.2,
      radius: railAt,
      speed: 0.09,
      start: 0,
    },
    {
      bob: 0.4,
      body: drone(),
      height: 8,
      radius: 14,
      speed: 0.3,
      start: 1,
    },
    {
      bob: 0.4,
      body: drone(),
      height: 9.5,
      radius: 32,
      speed: -0.26,
      start: 3.5,
    },
    {
      bob: 0.8,
      body: blimp(),
      height: 42,
      radius: 70,
      speed: 0.04,
      start: 0.5,
    },
  ];
  for (const mover of movers) group.add(mover.body);
  // The sky tram's rail: a glowing ring on the street's posts.
  const rail = new Mesh(
    new TorusGeometry(railAt, 0.12, 6, 120),
    glow("#7ff0e0", 1.4),
  );
  rail.rotation.x = Math.PI / 2;
  rail.position.y = 9.3;
  group.add(rail);
  return {
    group,
    update(time) {
      for (const mover of movers) {
        const angle = mover.start + time * mover.speed;
        mover.body.position.set(
          Math.cos(angle) * mover.radius,
          mover.height + Math.sin(time * 1.7 + mover.start) * mover.bob,
          Math.sin(angle) * mover.radius,
        );
        // Facing along the way it is going round.
        mover.body.rotation.y =
          -angle + (mover.speed > 0 ? -Math.PI / 2 : Math.PI / 2);
      }
    },
  };
}
