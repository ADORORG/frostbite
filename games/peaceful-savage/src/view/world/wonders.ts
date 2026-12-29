import {
  Color,
  Group,
  Matrix4,
  Mesh,
  type Object3D,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";

import { createDial } from "../fx/dial.ts";
import { energy, ray, ringOf, together } from "../fx/energy.ts";
import { createMotes } from "../fx/motes.ts";
import { lightMesh, solidLight } from "../fx/solid-light.ts";
import { glowing, painted } from "../palette.ts";
import type { Rooms } from "./rooms.ts";
import { ball, turned } from "./shapes.ts";
import { stood } from "./stood.ts";

// A marvel for a room, as a house full of makers would have: over the children's floor, worlds on arms of brass going round a sun, each in
// its own time; over the big bed, a spiral of glass drops with starlight running down it; and on Daddy's desk, an old instrument for
// finding where you are, its rings turning by themselves. They hang, or stand on what is there already, so nobody can walk into them.
export interface Wonders {
  readonly group: Group;
  update(time: number): void;
}

const worlds = [
  { colour: "#c98a5a", far: 0.3, size: 0.032, speed: 1.1 },
  { colour: "#e8c07a", far: 0.44, size: 0.05, speed: 0.75 },
  { colour: "#3f8fd0", far: 0.6, moon: true, size: 0.054, speed: 0.55 },
  { colour: "#c4502f", far: 0.76, size: 0.04, speed: 0.42 },
  { colour: "#d9a878", far: 1.0, size: 0.105, speed: 0.26 },
  { colour: "#e0cf9a", far: 1.26, ring: true, size: 0.085, speed: 0.18 },
] as const;

function orrery(rooms: Rooms): { group: Group; turn(time: number): void } {
  const group = new Group();
  const tone = rooms.tones.kids;
  const brass = painted(tone, { color: "#d29a45", stuff: "brass" });
  const sun = lightMesh(
    new SphereGeometry(0.11, 28, 20),
    solidLight("#ffb52e", "#ff7a3d"),
  );
  const core = ball(glowing("#ffc04a", 1.6), 0.085, [0, 0, 0]);
  core.castShadow = false;
  group.add(
    core,
    sun,
    turned(
      brass,
      [
        [0, 0.12],
        [0.05, 0.12],
        [0.03, 0.15],
        [0.012, 0.18],
        [0.012, 1.02],
        [0.09, 1.05],
        [0.1, 1.07],
        [0, 1.07],
      ],
      [0, 0, 0],
    ),
  );
  const arms = worlds.map((world, k) => {
    const arm = new Group();
    const high = 0.16 + k * 0.022;
    arm.add(
      new Mesh(
        ray(
          [
            new Vector3(0.012, high, 0),
            new Vector3(world.far * 0.86, high, 0),
            new Vector3(world.far * 0.97, high - 0.03, 0),
            new Vector3(world.far, world.size, 0),
          ],
          0.0045,
          7,
        ),
        brass,
      ),
    );
    const planet = ball(
      painted(tone, {
        clear: 0.6,
        color: world.colour,
        emissive: world.colour,
        emissiveIntensity: 0.18,
        stuff: "stone",
      }),
      world.size,
      [world.far, 0, 0],
    );
    arm.add(planet);
    if ("ring" in world)
      planet.add(
        new Mesh(
          together(
            [1.45, 1.62, 1.8].map((r) => ray(ringOf(world.size * r), 0.004, 5)),
          ).rotateX(0.35),
          brass,
        ),
      );
    if ("moon" in world)
      planet.add(
        ball(glowing("#e8ecff", 0.5), 0.013, [world.size * 1.9, 0.01, 0]),
      );
    // Its way, a thread of light.
    const way = new Mesh(
      ray(ringOf(world.far, 0, 1, 72), 0.0016, 3),
      energy({ edge: "#8d6bff", far: "#38cfff", power: 0.45, pulses: 1 }),
    );
    group.add(arm, way);
    return { arm, planet, speed: world.speed };
  });
  return {
    group,
    turn(time) {
      sun.rotation.y = time * 0.2;
      arms.forEach(({ arm, planet, speed }, k) => {
        arm.rotation.y = time * speed * 0.4 + k * 1.7;
        planet.rotation.y = time * 0.8;
      });
    },
  };
}

function drops(): { group: Group; turn(time: number): void } {
  const group = new Group();
  const glass = glowing("#d9c2ff", 0.24);
  glass.roughness = 0.05;
  glass.metalness = 0.1;
  const count = 130;
  const places = Array.from({ length: count }, (_, k) => {
    const t = k / (count - 1);
    const a = t * Math.PI * 9;
    const r = 0.72 * (1 - t * 0.72);
    return new Vector3(Math.cos(a) * r, -t * 0.86, Math.sin(a) * r);
  });
  const hung: Object3D = stood(
    new SphereGeometry(1, 12, 9),
    glass,
    places.map((at, k) =>
      new Matrix4().compose(
        at,
        new Quaternion(),
        new Vector3(0.0125, 0.021 + 0.007 * (k % 3), 0.0125),
      ),
    ),
  );
  const wire = energy({
    edge: "#c98bff",
    far: "#ffd98a",
    power: 0.7,
    pulses: 7,
    speed: 0.45,
  });
  const line = new Mesh(ray(places, 0.0028, 4), wire);
  const dust = createMotes({
    colours: ["#e6d2ff", "#ffe2a8"],
    count: 70,
    flow: "rise",
    high: 1,
    seed: 337,
    size: 0.03,
    wide: 0.7,
  });
  dust.points.position.y = -1;
  dust.show(1);
  const plate = createDial(0.9, 52.6, ["#c98bff", "#ffbf4a"]);
  plate.mesh.position.y = 0.04;
  plate.show(1, 0.5);
  const cap = ball(glowing(new Color("#ffd98a"), 1.2), 0.03, [0, -0.93, 0]);
  group.add(hung, line, dust.points, plate.mesh, cap);
  return {
    group,
    turn(time) {
      group.rotation.y = time * 0.07;
      plate.mesh.rotation.z = -time * 0.12;
    },
  };
}

function finder(rooms: Rooms): { group: Group; turn(time: number): void } {
  const group = new Group();
  const brass = painted(rooms.tones.office, {
    color: "#d9a042",
    stuff: "brass",
  });
  group.add(
    turned(
      brass,
      [
        [0, 0],
        [0.085, 0],
        [0.09, 0.008],
        [0.07, 0.02],
        [0.02, 0.035],
        [0.012, 0.075],
        [0.022, 0.09],
        [0, 0.092],
      ],
      [0, 0, 0],
    ),
  );
  const middle = new Group();
  middle.position.y = 0.245;
  const rings = [0.15, 0.137, 0.124, 0.111].map((radius, k) => {
    const ring = new Mesh(
      together([
        ray(ringOf(radius), 0.0038, 8),
        ...Array.from({ length: 24 }, (_, at) => {
          const a = (at / 24) * Math.PI * 2;
          const way = new Vector3(Math.cos(a), 0, Math.sin(a));
          return ray(
            [
              way
                .clone()
                .multiplyScalar(radius - (at % 6 === 0 ? 0.011 : 0.006)),
              way.clone().multiplyScalar(radius),
            ],
            0.0013,
            4,
          );
        }),
      ]),
      brass,
    );
    ring.castShadow = true;
    ring.rotation.set(k === 0 ? Math.PI / 2 : k * 0.8, 0, k * 0.55);
    middle.add(ring);
    return ring;
  });
  const heart = lightMesh(
    new SphereGeometry(0.036, 20, 14),
    solidLight("#38cfff", "#9a6bff"),
  );
  middle.add(heart, ball(glowing("#7fe0ff", 0.9), 0.022, [0, 0, 0]));
  group.add(middle);
  return {
    group,
    turn(time) {
      rings.forEach((ring, k) => {
        if (k > 0)
          ring.rotation.set(
            k * 0.8 + time * 0.16 * k,
            time * 0.1,
            k * 0.55 - time * 0.12,
          );
      });
      heart.rotation.y = time * 0.5;
    },
  };
}

export function buildWonders(rooms: Rooms): Wonders {
  const group = new Group();
  const all = [
    { at: new Vector3(-7.1, 2.42, 11.6), made: orrery(rooms) },
    { at: new Vector3(9.8, 3.1, 11.6), made: drops() },
    { at: new Vector3(9.35, 0.815, 2.75), made: finder(rooms) },
  ];
  for (const { at, made } of all) {
    made.group.position.copy(at);
    group.add(made.group);
  }
  return {
    group,
    update(time) {
      for (const { made } of all) made.turn(time);
    },
  };
}
