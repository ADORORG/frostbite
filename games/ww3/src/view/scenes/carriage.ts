import {
  BoxGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { rideDistance } from "../../world/metro.ts";
import { clay, glow, metal } from "../clay.ts";

// Inside the metro's carriage, for a ride between stops: a floor and a curved ceiling with a strip of light, long seats down both sides
// under the windows, grab poles down the middle, the doors at each end, and through the windows the tunnel's lights streaking past,
// slow as the train pulls away, a blur between, and slowing again into the next stop. The carriage runs along x; the player stands in
// its middle.

export const carriageLength = 14;
const half = 1.6;
const lights = 40;
const spacing = 3.5;

export function createCarriage(): {
  readonly group: Group;
  update(ride: number, time: number): void;
} {
  const group = new Group();
  const floor = new Mesh(
    new PlaneGeometry(carriageLength, half * 2),
    clay("#4a5060", { prints: 0.06 }),
  );
  floor.rotation.x = -Math.PI / 2;
  const roof = new Mesh(
    new PlaneGeometry(carriageLength, half * 2),
    clay("#d8dce4"),
  );
  roof.rotation.x = Math.PI / 2;
  roof.position.y = 2.5;
  const strip = new Mesh(
    new CapsuleGeometry(0.12, carriageLength - 1, 2, 8),
    glow("#fff4d8", 2),
  );
  strip.rotation.z = Math.PI / 2;
  strip.position.y = 2.44;
  group.add(floor, roof, strip);
  for (const side of [-1, 1]) {
    // Wall below the windows and above them, the glass between, and a long seat.
    const low = new Mesh(
      new PlaneGeometry(carriageLength, 0.9),
      clay("#c8ccd4"),
    );
    low.position.set(0, 0.45, side * half);
    low.rotation.y = side > 0 ? Math.PI : 0;
    const high = new Mesh(
      new PlaneGeometry(carriageLength, 0.5),
      clay("#c8ccd4"),
    );
    high.position.set(0, 2.25, side * half);
    high.rotation.y = low.rotation.y;
    const glass = new Mesh(
      new PlaneGeometry(carriageLength, 1.1),
      new MeshBasicMaterial({
        color: "#0a1428",
        depthWrite: false,
        opacity: 0.45,
        transparent: true,
      }),
    );
    glass.position.set(0, 1.45, side * half);
    glass.rotation.y = low.rotation.y;
    const seat = new Mesh(
      new RoundedBoxGeometry(carriageLength - 2, 0.25, 0.55, 2, 0.08),
      clay("#3fb4e8"),
    );
    seat.position.set(0, 0.5, side * (half - 0.35));
    group.add(low, high, glass, seat);
  }
  for (const end of [-1, 1]) {
    const door = new Mesh(
      new BoxGeometry(0.1, 2.5, half * 2),
      metal("#9aa0aa"),
    );
    door.position.set((end * carriageLength) / 2, 1.25, 0);
    group.add(door);
  }
  for (const x of [-4.5, -1.5, 1.5, 4.5]) {
    const pole = new Mesh(
      new CylinderGeometry(0.035, 0.035, 2.5, 8),
      metal("#e8eaee"),
    );
    pole.position.set(x, 1.25, 0);
    group.add(pole);
  }
  // The tunnel's lights, outside both sides of the train, moving past as it goes.
  const passing = new InstancedMesh(
    new CapsuleGeometry(0.06, 0.6, 2, 6),
    glow("#ffd27a", 2.4),
    lights,
  );
  group.add(passing);
  const place = new Object3D();
  return {
    group,
    update(ride, time) {
      const gone = rideDistance(ride);
      const speed = Math.abs(Math.sin(Math.PI * ride));
      for (let at = 0; at < lights; at += 1) {
        const side = at % 2 === 0 ? -1 : 1;
        const along =
          ((((at >> 1) * spacing - gone) % ((lights * spacing) / 2)) +
            (lights * spacing) / 2) %
          ((lights * spacing) / 2);
        place.position.set(
          along - (lights * spacing) / 4,
          1.5,
          side * (half + 1.2),
        );
        place.rotation.set(0, 0, Math.PI / 2);
        // Streaked out the faster the train goes.
        place.scale.set(1, 1 + speed * 5, 1);
        place.updateMatrix();
        passing.setMatrixAt(at, place.matrix);
      }
      passing.instanceMatrix.needsUpdate = true;
      // The carriage sways a little on the rails.
      group.rotation.x = Math.sin(time * 3.1) * 0.006 * speed;
    },
  };
}
