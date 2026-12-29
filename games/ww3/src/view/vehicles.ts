import {
  AdditiveBlending,
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  TorusGeometry,
} from "three";

import { clay, glow, metal } from "./clay.ts";

// The rides the Legends and the top of the card arrive in: a gold-trimmed jet, a chrome rocket on a column of flame, and a flying
// saucer with a tractor beam. Each is a little clay toy, big enough to carry one wrestler.

export type Ride = "jet" | "rocket" | "ufo";

function jet(): Group {
  const group = new Group();
  const hull = new Mesh(
    new CylinderGeometry(0.45, 0.6, 4.2, 14),
    metal("#c8ccd4"),
  );
  hull.rotation.x = Math.PI / 2;
  group.add(hull);
  const nose = new Mesh(new ConeGeometry(0.45, 1.2, 14), metal("#f2c74a"));
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 2.7;
  group.add(nose);
  const wings = new Mesh(new BoxGeometry(5.2, 0.12, 1.3), clay("#3a1f5a"));
  wings.position.z = -0.2;
  group.add(wings);
  const tail = new Mesh(new BoxGeometry(0.12, 1.2, 0.9), clay("#3a1f5a"));
  tail.position.set(0, 0.6, -1.8);
  group.add(tail);
  const canopy = new Mesh(
    new SphereGeometry(0.36, 12, 8),
    glow("#7ff0e0", 0.8),
  );
  canopy.scale.z = 1.8;
  canopy.position.set(0, 0.36, 1.2);
  group.add(canopy);
  return group;
}

function rocket(): Group {
  const group = new Group();
  const body = new Mesh(
    new CylinderGeometry(0.55, 0.55, 3.4, 16),
    metal("#e6e8ee"),
  );
  body.position.y = 2.2;
  group.add(body);
  const nose = new Mesh(new ConeGeometry(0.55, 1.4, 16), clay("#e0464a"));
  nose.position.y = 4.6;
  group.add(nose);
  for (let fin = 0; fin < 3; fin += 1) {
    const plate = new Mesh(new BoxGeometry(0.08, 1, 0.8), clay("#e0464a"));
    plate.position.set(
      Math.sin((fin * Math.PI * 2) / 3) * 0.6,
      0.9,
      Math.cos((fin * Math.PI * 2) / 3) * 0.6,
    );
    plate.rotation.y = (fin * Math.PI * 2) / 3;
    group.add(plate);
  }
  const window = new Mesh(
    new TorusGeometry(0.2, 0.05, 8, 16),
    metal("#f2c74a"),
  );
  window.position.set(0, 3, 0.55);
  group.add(window);
  return group;
}

function saucer(): Group {
  const group = new Group();
  const disc = new Mesh(new SphereGeometry(1.8, 24, 10), metal("#b8c0cc"));
  disc.scale.y = 0.22;
  group.add(disc);
  const dome = new Mesh(
    new SphereGeometry(0.8, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    glow("#7fffd0", 0.9),
  );
  dome.position.y = 0.2;
  group.add(dome);
  for (let light = 0; light < 8; light += 1) {
    const bulb = new Mesh(
      new SphereGeometry(0.09, 8, 6),
      glow(light % 2 === 0 ? "#ff7ab0" : "#f2c74a", 3),
    );
    bulb.position.set(
      Math.sin((light * Math.PI) / 4) * 1.65,
      -0.05,
      Math.cos((light * Math.PI) / 4) * 1.65,
    );
    group.add(bulb);
  }
  return group;
}

// A beam of light (the saucer's tractor beam, the rocket's flame), pointing down from the ride.
export function beamOf(colour: string, radius: number, length: number): Mesh {
  const cone = new Mesh(
    new ConeGeometry(radius, length, 20, 1, true),
    new MeshBasicMaterial({
      blending: AdditiveBlending,
      color: colour,
      depthWrite: false,
      opacity: 0.35,
      side: DoubleSide,
      transparent: true,
    }),
  );
  cone.position.y = -length / 2;
  return cone;
}

export function rideModel(ride: Ride): Group {
  if (ride === "jet") return jet();
  if (ride === "rocket") {
    const made = rocket();
    const flame = beamOf("#ffb040", 0.5, 2.4);
    flame.rotation.x = Math.PI;
    flame.position.y = -0.2;
    made.add(flame);
    return made;
  }
  const made = saucer();
  made.add(beamOf("#9fffe0", 1.2, 6));
  return made;
}
