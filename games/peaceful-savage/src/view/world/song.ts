import { CatmullRomCurve3, Group, Mesh, SphereGeometry, Vector3 } from "three";

import { createDial } from "../fx/dial.ts";
import { energy, ray, ringOf, together } from "../fx/energy.ts";
import { createMotes } from "../fx/motes.ts";
import { solidLight, lightMesh } from "../fx/solid-light.ts";
import { glowing } from "../palette.ts";
import type { Made } from "./hologram.ts";

// Mama's song: the five lines of the music come loose from any page and wind up round where she sang, notes of gold riding them, two and
// two joined by a beam; a clef opens at the foot, and with every bar a ring of sound goes out over the floor.
const turns = 2.2;
const wayAt = (t: number, line: number): Vector3 => {
  const a = t * Math.PI * 2 * turns;
  const r = 0.55 + 0.3 * t + 0.05 * Math.sin(a * 1.5);
  return new Vector3(
    Math.cos(a) * r,
    0.75 + t * 1.75 + line * 0.055 + 0.05 * Math.sin(a * 2),
    Math.sin(a) * r,
  );
};

// The treble clef, as a pen writes it.
const clef = (): Vector3[] =>
  new CatmullRomCurve3(
    (
      [
        [0.02, -0.02],
        [-0.05, 0.03],
        [0, 0.09],
        [0.08, 0.05],
        [0.08, -0.05],
        [0, -0.11],
        [-0.11, -0.06],
        [-0.12, 0.05],
        [-0.02, 0.18],
        [0.07, 0.3],
        [0.05, 0.42],
        [-0.01, 0.42],
        [-0.03, 0.28],
        [0.02, 0.02],
        [0.06, -0.2],
        [0.02, -0.29],
        [-0.06, -0.26],
      ] as const
    ).map(([x, y]) => new Vector3(x, y, 0)),
  ).getPoints(90);

const notes = 11;

export function song(): Made {
  const group = new Group();
  const gold = energy({
    edge: "#ffb63d",
    far: "#ff6fb8",
    power: 0.7,
    pulses: 6,
    speed: 0.8,
  });
  const staff = new Mesh(
    together(
      [-2, -1, 0, 1, 2].map((line) =>
        ray(
          Array.from({ length: 150 }, (_, k) => wayAt(k / 149, line)),
          0.0032,
          4,
        ),
      ),
    ),
    gold,
  );
  staff.frustumCulled = false;
  const sign = energy({
    edge: "#ffcf5a",
    far: "#8fe8ff",
    power: 0.7,
    pulses: 2,
  });
  const written = new Mesh(ray(clef(), 0.011, 6), sign);
  written.position.set(-0.62, 0.86, 0.1);
  written.scale.setScalar(1.15);
  const metal = glowing("#ffc64d", 1.5);
  metal.metalness = 0.9;
  metal.roughness = 0.2;
  const head = new SphereGeometry(0.046, 18, 12)
    .scale(1.3, 0.92, 0.7)
    .rotateZ(0.4);
  const bubble = solidLight("#ffd98a", "#ff8fc8");
  const played = Array.from({ length: notes }, (_, k) => {
    const note = new Group();
    const pair = k % 3 === 0;
    for (const x of pair ? [0, 0.17] : [0]) {
      const ball = new Mesh(head, metal);
      ball.position.x = x;
      const stem = new Mesh(
        ray(
          [new Vector3(x + 0.055, 0.02, 0), new Vector3(x + 0.055, 0.26, 0)],
          0.0055,
          6,
        ),
        metal,
      );
      note.add(ball, stem);
    }
    // Two are joined by a beam; one alone flies a flag.
    note.add(
      new Mesh(
        ray(
          pair
            ? [new Vector3(0.05, 0.255, 0), new Vector3(0.232, 0.275, 0)]
            : new CatmullRomCurve3([
                new Vector3(0.055, 0.26, 0),
                new Vector3(0.1, 0.2, 0.01),
                new Vector3(0.125, 0.14, 0),
                new Vector3(0.1, 0.08, 0),
              ]).getPoints(12),
          pair ? 0.014 : 0.008,
          6,
        ),
        metal,
      ),
      lightMesh(
        new SphereGeometry(0.2, 22, 16).translate(pair ? 0.13 : 0.05, 0.12, 0),
        bubble,
      ),
    );
    group.add(note);
    return note;
  });
  const floor = createDial(0.95, 21.3, ["#ffb84a", "#ff7fc0"]);
  floor.mesh.position.y = 0.03;
  const sound = Array.from({ length: 3 }, () => {
    const light = energy({ edge: "#ffcf6a", far: "#ff86c4", power: 0.8 });
    const hoop = new Mesh(ray(ringOf(1), 0.006, 4), light);
    hoop.frustumCulled = false;
    group.add(hoop);
    return { hoop, light };
  });
  const dust = createMotes({
    colours: ["#ffd98a", "#ffb0d8", "#fff3cf"],
    count: 180,
    flow: "rise",
    high: 2.2,
    seed: 59,
    size: 0.04,
    wide: 0.85,
  });
  dust.points.position.y = 0.3;
  group.add(staff, written, floor.mesh, dust.points);
  return {
    group,
    show(made, time) {
      group.visible = made > 0;
      if (!group.visible) return;
      gold.uniforms.drawn.value = Math.min(1, made * 1.1);
      sign.uniforms.drawn.value = Math.min(1, made * 3);
      written.rotation.y = Math.sin(time * 0.7) * 0.5;
      staff.rotation.y = -time * 0.1;
      played.forEach((note, k) => {
        const t = (time * 0.045 + k / notes) % 1;
        note.visible = t < made;
        const at = wayAt(t, (k % 5) - 2).applyAxisAngle(
          new Vector3(0, 1, 0),
          -time * 0.1,
        );
        note.position.copy(at);
        note.position.y += 0.03 * Math.sin(time * 3 + k);
        note.rotation.set(
          0,
          Math.atan2(at.x, at.z),
          0.14 * Math.sin(time * 2.2 + k * 1.3),
        );
        note.scale.setScalar(Math.min(1, t * 9) * Math.min(1, (1 - t) * 9));
      });
      floor.show(made * 2, 0.6);
      floor.mesh.rotation.z = time * 0.08;
      sound.forEach(({ hoop, light }, k) => {
        const t = (time * 0.3 + k / 3) % 1;
        hoop.position.y = 0.05 + t * 0.12;
        hoop.scale.set(0.3 + t * 1.9, 1, 0.3 + t * 1.9);
        light.uniforms.strength.value = (1 - t) ** 1.6 * Math.min(1, made);
      });
      dust.show(made);
    },
  };
}
