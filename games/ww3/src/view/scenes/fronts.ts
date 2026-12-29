import {
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  type Object3D,
} from "three";

import { court, courts, frontAngle, fronts } from "../../world/town-map.ts";
import { clay, glow, metal } from "../clay.ts";
import { pick } from "../../world/pick.ts";
import type { Tape } from "../vhs.ts";
import { archShape, faceIn } from "./architecture.ts";

// What stands before the town's fronts besides their buildings (`shops.ts`): the Tape Rental's wall of nine TVs all playing TAPE-369; the Genesis Shuttle on its launch pad; and the arches over the trail and the stairs down to the metro.

// A group at a court's middle, for parts placed round it by angle and radius, each turned to face the middle.
export function courtGroup(at: number): {
  group: Group;
  place(part: Object3D, angle: number, radius: number, y: number): void;
} {
  const group = new Group();
  const where = pick(courts, at);
  group.position.set(where.x, 0, where.z);
  return {
    group,
    place(part, angle, radius, y) {
      part.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      faceIn(part, angle);
      group.add(part);
    },
  };
}

// The Tape Rental's window: a wall of nine TVs beside its door.
export function tapeWall(at: number, tapes: readonly Tape[]): Group {
  const { group, place } = courtGroup(pick(fronts, at).court);
  const angle = frontAngle(at);
  for (let row = 0; row < 3; row += 1)
    for (let col = 0; col < 3; col += 1) {
      const turn = angle - 0.17 + (col - 1) * 0.06;
      const set = new Mesh(new SphereGeometry(0.42, 12, 8), metal("#18181c"));
      set.scale.set(1, 0.8, 0.4);
      place(set, turn, court.face + 0.05, 0.85 + row * 0.75);
      place(
        new Mesh(
          new PlaneGeometry(0.6, 0.47),
          new MeshBasicMaterial({
            color: "#ffffff",
            fog: false,
            map: tapes[(row + col) % tapes.length]?.texture ?? null,
          }),
        ),
        turn,
        court.face - 0.14,
        0.85 + row * 0.75,
      );
    }
  return group;
}

// The Genesis Shuttle on its pad: a glowing ring on the ground, a gantry, and the rocket, with a ramp up to its hatch.
export function shuttlePad(at: number): {
  group: Group;
  update(time: number): void;
} {
  const front = pick(fronts, at);
  const { group, place } = courtGroup(front.court);
  const angle = frontAngle(at);
  const spot = new Group();
  const pad = new Mesh(new CylinderGeometry(4, 4.4, 0.3, 40), metal("#3a3f4a"));
  pad.position.y = 0.15;
  const halo = new Mesh(
    new TorusGeometry(4.2, 0.08, 6, 48),
    glow("#7ff0e0", 1.6),
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.32;
  const body = new Mesh(
    new CapsuleGeometry(1.2, 6, 8, 20),
    clay("#e8e4f0", { prints: 0.05 }),
  );
  body.position.y = 4.6;
  const nose = new Mesh(new ConeGeometry(1.2, 2.4, 20), glow("#ff7ab0", 0.6));
  nose.position.y = 9.4;
  spot.add(pad, halo, body, nose);
  for (let fin = 0; fin < 3; fin += 1) {
    const turn = (fin / 3) * Math.PI * 2;
    const wing = new Mesh(
      new CapsuleGeometry(0.18, 1.6, 4, 8),
      glow("#ff7ab0", 0.5),
    );
    wing.position.set(Math.cos(turn) * 1.3, 1.6, Math.sin(turn) * 1.3);
    wing.rotation.z = Math.cos(turn) * 0.4;
    wing.rotation.x = -Math.sin(turn) * 0.4;
    spot.add(wing);
  }
  const gantry = new Mesh(
    new CylinderGeometry(0.25, 0.25, 11, 8),
    metal("#5a5f6a"),
  );
  gantry.position.set(-3.2, 5.5, -1);
  const ramp = new Mesh(archShape(1.4, 2.2), glow("#7ff0e0", 1.2));
  ramp.position.set(0, 1.2, 1.25);
  spot.add(gantry, ramp);
  place(spot, angle, court.face + 1.5, 0);
  return {
    group,
    update(time) {
      halo.scale.setScalar(1 + Math.sin(time * 2) * 0.03);
    },
  };
}

// The trailhead up the WAGMI mountain and the stairs down to the Underground: an arch of light between two stone pillars (the stairs
// with the dark of the way down and its steps glowing).
export function gateFront(at: number, colour: string, down: boolean): Group {
  const { group, place } = courtGroup(pick(fronts, at).court);
  const angle = frontAngle(at);
  place(
    new Mesh(archShape(3.2, 4.2), glow(colour, 1.6)),
    angle,
    court.face - 0.4,
    0,
  );
  for (const side of [-1, 1]) {
    const pillar = new Mesh(
      new CapsuleGeometry(0.5, 4, 6, 12),
      clay("#6a6058", { prints: 0.2 }),
    );
    place(pillar, angle + side * 0.15, court.face - 0.4, 2.4);
  }
  if (down)
    for (let step = 0; step < 5; step += 1) {
      const edge = new Mesh(
        new PlaneGeometry(2.6, 0.08),
        glow(colour, 1.2 - step * 0.2),
      );
      // Flat on the ground first, then turned to face the court.
      edge.rotation.order = "YXZ";
      edge.rotation.x = -Math.PI / 2;
      place(edge, angle, court.face - 1.2 + step * 0.5, 0.04);
    }
  return group;
}
