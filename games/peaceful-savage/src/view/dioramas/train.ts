import {
  AdditiveBlending,
  ConeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  type Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";

import { noise } from "../palette.ts";
import {
  ball,
  block,
  circle,
  cog,
  drum,
  enamel,
  lit,
  metal,
  put,
  wooden,
} from "./kit.ts";

// A steam engine and its carriages, running round the disc on a track of its own.
export const track = 0.86;

export function rails(): Group {
  const group = new Group();
  const steel = metal("#b9b4c4", 0.3);
  for (const radius of [track - 0.036, track + 0.036])
    group.add(
      put(
        new TorusGeometry(radius, 0.0055, 6, 120).rotateX(Math.PI / 2),
        steel,
        [0, 0.02, 0],
      ),
    );
  const sleepers = new InstancedMesh(
    block([0.11, 0.012, 0.024], wooden()).geometry,
    wooden("#c9a890"),
    64,
  );
  const matrix = new Matrix4();
  for (let k = 0; k < 64; k += 1) {
    const round = (k / 64) * Math.PI * 2;
    const at = circle(track, round, 0.008);
    sleepers.setMatrixAt(
      k,
      matrix.makeRotationY(round + Math.PI / 2).setPosition(at),
    );
    matrix.makeRotationY(round - Math.PI / 2).setPosition(at);
    sleepers.setMatrixAt(k, matrix);
  }
  group.add(sleepers);
  return group;
}

export interface Train {
  readonly group: Group;
  // Where its cup of oil is, for the camera.
  readonly cup: Vector3;
  // `round` is how far round it has run (radians), `steam` how hard it works (0 to 1).
  update(round: number, steam: number, time: number): void;
}

export function engine(colour: string, carriages: number): Train {
  const group = new Group();
  const brass = metal();
  const iron = metal("#33303e", 0.42);
  const paint = enamel(colour);
  const body = new Group();
  const boiler = drum(0.052, 0.21, paint, [0, 0.11, 0.03]);
  boiler.rotation.x = Math.PI / 2;
  body.add(
    boiler,
    block([0.1, 0.018, 0.34], iron, [0, 0.05, -0.02]),
    block([0.118, 0.125, 0.09], paint, [0, 0.13, -0.125]),
    block([0.135, 0.012, 0.115], iron, [0, 0.198, -0.125]),
    drum(0.017, 0.07, iron, [0, 0.19, 0.105]),
    put(
      new ConeGeometry(0.031, 0.034, 20, 1, true).rotateX(Math.PI),
      iron,
      [0, 0.233, 0.105],
    ),
    ball(0.024, brass, [0, 0.163, 0.02]),
    ball(0.019, lit("#ffe6a0", 2.4), [0, 0.12, 0.143]),
  );
  for (const z of [-0.05, 0.02, 0.09]) {
    const band = put(new TorusGeometry(0.0535, 0.0035, 8, 40), brass, [
      0,
      0.11,
      z,
    ]);
    body.add(band);
  }
  const cup = drum(0.011, 0.022, brass, [0.03, 0.172, 0.062]);
  const glass = ball(0.0125, lit("#ffb52e", 1.4), [0.03, 0.193, 0.062]);
  body.add(cup, glass);
  const wheels: Mesh[] = [];
  const rods: Mesh[] = [];
  for (const side of [-1, 1]) {
    for (const z of [-0.115, -0.03, 0.055]) {
      const wheel = cog(0.041, 26, 0.012, z === -0.03 ? brass : iron);
      wheel.rotation.order = "YXZ";
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(side * 0.058, 0.044, z);
      wheels.push(wheel);
      body.add(wheel);
    }
    const rod = block([0.006, 0.01, 0.185], brass, [
      side * 0.069,
      0.044,
      -0.03,
    ]);
    rods.push(rod);
    body.add(rod);
  }
  group.add(body);
  const cars = Array.from({ length: carriages }, (_, k) => {
    const car = new Group();
    car.add(
      block([0.11, 0.085, 0.19], k === 0 ? iron : wooden(), [0, 0.105, 0]),
      block(
        [0.124, 0.01, 0.205],
        k === 0 ? wooden("#40302c") : paint,
        [0, 0.153, 0],
      ),
    );
    if (k > 0)
      for (const z of [-0.055, 0, 0.055])
        car.add(block([0.113, 0.03, 0.03], lit("#ffd98a", 1.5), [0, 0.115, z]));
    for (const side of [-1, 1])
      for (const z of [-0.06, 0.06]) {
        const wheel = cog(0.026, 18, 0.01, iron);
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(side * 0.056, 0.031, z);
        car.add(wheel);
      }
    group.add(car);
    return car;
  });
  // Its breath: puffs that swell and drift back.
  const puffs = 60;
  const smoke = new InstancedMesh(
    new SphereGeometry(1, 12, 8),
    new MeshBasicMaterial({
      blending: AdditiveBlending,
      color: "#4a4560",
      depthWrite: false,
      opacity: 0.16,
      transparent: true,
    }),
    puffs,
  );
  smoke.frustumCulled = false;
  group.add(smoke);
  const random = noise(311);
  const own = Array.from({ length: puffs }, () => random());
  const matrix = new Matrix4();
  const place = new Vector3();
  const spot = new Vector3();
  const stand = (one: Group, round: number): void => {
    one.position.copy(circle(track, round, 0.02));
    one.rotation.y = round + Math.PI / 2;
  };
  return {
    cup: spot,
    group,
    update(round, steam, time) {
      stand(body, round);
      cars.forEach((car, k) => stand(car, round - 0.36 - k * 0.26));
      const rolled = (round * track) / 0.041;
      wheels.forEach((wheel) => {
        wheel.rotation.z = -rolled;
      });
      rods.forEach((rod, k) => {
        rod.position.y = 0.044 + Math.sin(-rolled + k * 1.57) * 0.022;
        rod.position.z = -0.03 + Math.cos(-rolled + k * 1.57) * 0.022;
      });
      own.forEach((mine, k) => {
        const life = (time * 0.55 + mine + k / puffs) % 1;
        const from = round - life * 0.42 * steam + 0.12;
        place.copy(circle(track, from, 0.27 + life * 0.24));
        const size = (0.014 + life * 0.062) * steam * (1 - life * 0.65);
        matrix.makeScale(size, size, size).setPosition(place);
        smoke.setMatrixAt(k, matrix);
      });
      smoke.instanceMatrix.needsUpdate = true;
      body.updateMatrix();
      spot.set(0.03, 0.18, 0.062).applyMatrix4(body.matrix);
    },
  };
}
