import {
  BoxGeometry,
  ConeGeometry,
  Euler,
  Group,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  OctahedronGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";

import { createBolts } from "../fx/bolts.ts";
import { createDial } from "../fx/dial.ts";
import { energy, ray, ringOf, together } from "../fx/energy.ts";
import { createMotes } from "../fx/motes.ts";
import { lightCopies, lightMesh, solidLight } from "../fx/solid-light.ts";
import { noise } from "../palette.ts";

// What Kai builds: a tower of light only he could have thought of. A dial of signs opens over his bench, and up out of it a lattice
// twists itself to a waist and out again, a city on every floor of it with its windows lit; two strands wind up through the middle, rung
// by rung, as a thread of life does; small worlds go round it on rings of their own; and at the top, inside three turning hoops, hangs a
// star within a star that throws lightning down to what holds it up. It is built from the foot, a step of his at a time.
export interface Made {
  readonly group: Group;
  // How far it is made (0 to 1), and the time.
  show(made: number, time: number): void;
}

const foot = 0.86;
const crown = 3.02;
const cyan = "#38cfff";
const violet = "#9a6bff";
const gold = "#ffbf4a";

// The lattice's outline: how wide it is at each height (0 at the foot, 1 where the star hangs).
const waist = (t: number): number => 0.5 - 0.3 * Math.sin(Math.PI * t) ** 1.4;
const highAt = (t: number): number => foot + 0.05 + t * 1.72;

// Struts that lean both ways and cross, and a hoop at every floor.
function lattice() {
  const struts = Array.from({ length: 24 }, (_, k) => {
    const turn = k % 2 === 0 ? 1 : -1;
    const start = (Math.floor(k / 2) / 12) * Math.PI * 2;
    return ray(
      Array.from({ length: 25 }, (_unused, at) => {
        const t = at / 24;
        const a = start + turn * t * 2.1;
        return new Vector3(
          Math.cos(a) * waist(t),
          highAt(t),
          Math.sin(a) * waist(t),
        );
      }),
      0.0042,
      4,
    );
  });
  const hoops = Array.from({ length: 9 }, (_, k) => {
    const t = k / 8;
    return ray(
      ringOf(waist(t) + 0.004, highAt(t), 1, 40),
      0.0055,
      4,
      t,
      t + 1e-3,
    );
  });
  return together([...struts, ...hoops]);
}

// Two strands winding round each other up the middle, and the rungs between them.
function strands() {
  const side = (off: number) =>
    Array.from({ length: 70 }, (_, at) => {
      const t = at / 69;
      const a = t * Math.PI * 8 + off;
      return new Vector3(
        Math.cos(a) * 0.075,
        foot + 0.06 + t * 1.86,
        Math.sin(a) * 0.075,
      );
    });
  const one = side(0);
  const two = side(Math.PI);
  const rungs = one.flatMap((from, k) => {
    const to = two[k];
    return k % 2 === 0 && to !== undefined
      ? [ray([from, to], 0.0028, 3, k / 69, k / 69 + 1e-3)]
      : [];
  });
  return together([ray(one, 0.007), ray(two, 0.007), ...rungs]);
}

// A city on every floor, lower where the lattice is narrow.
function city(): Matrix4[] {
  const random = noise(311);
  const places: Matrix4[] = [];
  for (let floor = 0; floor < 8; floor += 1) {
    const t = floor / 8;
    const wide = waist(t + 0.02);
    const count = Math.round(8 + wide * 26);
    for (let k = 0; k < count; k += 1) {
      const a = (k / count) * Math.PI * 2 + random() * 0.3;
      const r = wide * (0.42 + 0.46 * random());
      const tall = 0.05 + random() ** 2 * 0.13;
      const size = 0.018 + random() * 0.026;
      places.push(
        new Matrix4().compose(
          new Vector3(Math.cos(a) * r, highAt(t) + tall / 2, Math.sin(a) * r),
          new Quaternion().setFromEuler(new Euler(0, -a, 0)),
          new Vector3(size, tall, size * (0.7 + random() * 0.6)),
        ),
      );
    }
  }
  return places;
}

export function hologram(): Made {
  const group = new Group();
  const lines = energy({ edge: cyan, far: violet, power: 0.4, pulses: 2 });
  const thread = energy({
    edge: gold,
    far: "#ff6fb0",
    power: 0.6,
    pulses: 5,
    speed: 0.7,
  });
  const frame = new Mesh(lattice(), lines);
  const helix = new Mesh(strands(), thread);
  const skin = solidLight(cyan, violet, 5, 0.5);
  const houses = lightCopies(new BoxGeometry(1, 1, 1), skin, city());
  const beam = solidLight(cyan, cyan, 0, 0.5);
  const cone = lightMesh(
    new ConeGeometry(0.5, 0.34, 40, 1, true)
      .rotateX(Math.PI)
      .translate(0, foot - 0.12, 0),
    beam,
  );
  const dials = [
    { dial: createDial(0.72, 3.7, [cyan, gold]), high: foot, lean: 0 },
    { dial: createDial(0.5, 8.2, [violet, cyan]), high: 1.84, lean: 0.16 },
    { dial: createDial(0.4, 14.9, [gold, violet]), high: 2.66, lean: -0.1 },
  ];
  for (const { dial, high, lean } of dials) {
    dial.mesh.position.y = high;
    dial.mesh.rotation.x += lean;
    group.add(dial.mesh);
  }
  // Small worlds, each on its ring.
  const worlds = [
    { far: 0.62, high: 1.28, lean: 0.35, size: 0.034, speed: 0.9 },
    { far: 0.55, high: 1.72, lean: -0.5, size: 0.026, speed: -1.3 },
    { far: 0.68, high: 2.2, lean: 0.22, size: 0.042, speed: 0.6 },
  ].map((world, k) => {
    const orbit = new Group();
    orbit.position.y = world.high;
    orbit.rotation.set(world.lean, 0, world.lean * 0.6);
    const way = new Mesh(
      ray(ringOf(world.far), 0.0022, 3),
      energy({ edge: violet, far: cyan, power: 0.5, pulses: 1, speed: 0.4 }),
    );
    const ball = lightMesh(
      new SphereGeometry(world.size, 20, 14),
      solidLight(k === 1 ? "#ff6fb0" : gold, cyan),
    );
    const hoop = new Mesh(
      ray(ringOf(world.size * 1.8, 0, 1, 32), 0.0016, 3),
      thread,
    );
    ball.add(hoop);
    hoop.rotation.x = 0.4;
    orbit.add(way, ball);
    group.add(orbit);
    return { ball, orbit, world };
  });
  // The star within a star, and the hoops it hangs in.
  const star = new Group();
  star.position.y = crown;
  const outer = lightMesh(
    new IcosahedronGeometry(0.17, 0),
    solidLight(cyan, violet, 0, 0.6),
  );
  const inner = lightMesh(
    new OctahedronGeometry(0.1, 0).scale(1, 1.5, 1),
    solidLight(gold, "#ffd070", 0, 0.55),
  );
  const heart = lightMesh(
    new SphereGeometry(0.045, 16, 12),
    solidLight("#ffdf9a", gold, 0, 0.6),
  );
  const hoops = [0.24, 0.29, 0.34].map((radius, k) => {
    const hoop = new Mesh(
      together([
        ray(ringOf(radius), 0.0062),
        // Ticks round it, as on an old instrument for finding the stars.
        ...Array.from({ length: 24 }, (_, at) => {
          const a = (at / 24) * Math.PI * 2;
          const way = new Vector3(Math.cos(a), 0, Math.sin(a));
          return ray(
            [
              way.clone().multiplyScalar(radius),
              way
                .clone()
                .multiplyScalar(radius + (at % 6 === 0 ? 0.026 : 0.012)),
            ],
            0.0022,
            3,
            at / 24,
            at / 24 + 1e-3,
          );
        }),
      ]),
      k === 1 ? thread : lines,
    );
    star.add(hoop);
    return hoop;
  });
  star.add(outer, inner, heart);
  const bolts = createBolts(6, { edge: "#7fd8ff", wide: 0.022 });
  const dust = createMotes({
    colours: ["#bff2ff", "#ffd98a", "#d2b0ff"],
    count: 260,
    flow: "rise",
    high: 2.7,
    seed: 77,
    size: 0.036,
    wide: 0.7,
  });
  dust.points.position.y = foot - 0.1;
  group.add(frame, helix, houses, cone, star, bolts.mesh, dust.points);
  const from = new Vector3(0, crown, 0);
  const to = new Vector3();
  return {
    group,
    show(made, time) {
      group.visible = made > 0;
      if (!group.visible) return;
      const built = Math.min(1, made * 1.15);
      lines.uniforms.drawn.value = built;
      thread.uniforms.drawn.value = built;
      skin.uniforms.grown.value = foot + 0.05 + built * 2.1;
      frame.rotation.y = time * 0.12;
      houses.rotation.y = time * 0.12;
      helix.rotation.y = -time * 0.5;
      dials.forEach(({ dial }, k) => {
        const open = Math.max(0, Math.min(1, made * 3 - k * 0.9));
        dial.show(open, 0.6 + 0.15 * Math.sin(time * 1.3 + k));
        dial.mesh.rotation.z = time * (k % 2 === 0 ? 0.1 : -0.16);
      });
      worlds.forEach(({ ball, orbit, world }, k) => {
        orbit.visible = made > 0.35 + k * 0.15;
        const a = time * world.speed + k * 2;
        ball.position.set(Math.cos(a) * world.far, 0, Math.sin(a) * world.far);
      });
      const whole = Math.max(0, Math.min(1, (made - 0.7) / 0.3));
      star.visible = whole > 0;
      star.scale.setScalar(
        Math.max(0.01, whole) * (1 + 0.04 * Math.sin(time * 2)),
      );
      star.position.y = crown + 0.03 * Math.sin(time * 0.9);
      outer.rotation.set(time * 0.31, time * 0.47, 0);
      inner.rotation.y = -time * 0.9;
      hoops.forEach((hoop, k) => {
        hoop.rotation.set(
          time * (0.4 + k * 0.17),
          k * 1.05,
          time * (k % 2 === 0 ? 0.3 : -0.36),
        );
      });
      from.copy(star.position);
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2 + time * 0.12;
        // Three leap from the star to the lattice, and three run round its foot.
        if (k % 2 === 0)
          to.set(Math.cos(a) * waist(1), highAt(1), Math.sin(a) * waist(1));
        else to.set(Math.cos(a) * 0.62, foot + 0.02, Math.sin(a) * 0.62);
        const start =
          k % 2 === 0
            ? from
            : new Vector3(
                Math.cos(a + 1.2) * 0.3,
                highAt(0.14),
                Math.sin(a + 1.2) * 0.3,
              );
        const often = Math.max(0, Math.sin(time * 1.9 + k * 2.4));
        bolts.set(
          k,
          start,
          to,
          (k % 2 === 0 ? whole : Math.min(1, made * 2)) * often ** 2,
        );
      }
      dust.show(Math.min(1, made * 1.3));
    },
  };
}
