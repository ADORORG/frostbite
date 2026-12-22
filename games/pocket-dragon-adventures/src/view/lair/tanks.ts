import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";

import { shafts } from "../../rules/places.ts";
import { tanks } from "../../rules/scenery.ts";
import type { Lamp } from "../lights.ts";
import { dressed } from "../treasures/looks.ts";
import { machineLook, machineShape } from "../world/works.ts";
import { type Arc, arcs, sparking } from "./arcs.ts";
import { metres } from "./build.ts";
import { brass } from "./rocket-paint.ts";

// The engine floor's machinery: fuel tanks standing round the walls with their sight glasses alight, a coil on the head of each that throws
// sparks to its neighbour and across to the rocket, and from every tank a fat ribbed hose, sagging over the floor and in over the edge of the
// blast pit, with static crawling along it.
export interface Yard {
  readonly group: Group;
  // Adds the light the sparks throw.
  update(time: number, lamps: Lamp[]): void;
}

const up = new Vector3(0, 1, 0);
const top = 5.2;

// Many of one machine, once it is read.
export function rowOf(
  name: "clamp" | "coil" | "gantry" | "tank",
  places: readonly Matrix4[],
): InstancedMesh {
  const all = new InstancedMesh(
    new BufferGeometry(),
    machineLook(name),
    places.length,
  );
  places.forEach((place, k) => {
    all.setMatrixAt(k, place);
  });
  all.castShadow = true;
  all.receiveShadow = true;
  all.frustumCulled = false;
  void machineShape(name).then((shape) => {
    if (shape !== null) all.geometry = shape;
  });
  return all;
}

export function buildTanks(): Yard {
  const group = new Group();
  group.name = "tanks";
  const middle = metres(shafts[0]?.z ?? 0);
  const places = tanks.map(
    (tank) => new Vector3(metres(tank.x), 0, metres(tank.z) - middle),
  );
  const one = new Vector3(1, 1, 1);
  const small = new Vector3(0.72, 0.72, 0.72);
  const facing = (place: Vector3): Quaternion =>
    new Quaternion().setFromAxisAngle(up, Math.atan2(-place.x, -place.z));
  group.add(
    rowOf(
      "tank",
      places.map((place) => new Matrix4().compose(place, facing(place), one)),
    ),
    rowOf(
      "coil",
      places.map((place) =>
        new Matrix4().compose(place.clone().setY(top), facing(place), small),
      ),
    ),
  );
  const rubber = dressed(
    new MeshStandardMaterial({ color: "#1b1820", roughness: 0.62 }),
    `
  float ring_ = 0.5 + 0.5 * sin(vUv.x * 620.0);
  diffuseColor.rgb *= 0.35 + 0.85 * ring_;
  roughnessFactor = 0.42 + 0.4 * (1.0 - ring_);`,
  );
  rubber.defines = { ...rubber.defines, USE_UV: "" };
  const sparks: Arc[] = [];
  const heads = places.map((place) => place.clone().setY(top + 1.5));
  heads.forEach((head, k) => {
    // To the next one along its wall, and across to the rocket's side.
    const next = heads[k + 1];
    if (next !== undefined && Math.sign(next.x) === Math.sign(head.x))
      sparks.push(
        { from: head, often: 0.34, to: next, wild: 0.62 },
        { from: next, often: 0.2, to: head, wild: 0.8 },
      );
    const side = Math.atan2(head.z, head.x);
    sparks.push({
      from: head,
      often: 0.16,
      to: new Vector3(Math.cos(side) * 2.6, 6.4, Math.sin(side) * 2.6),
      wild: 1.1,
    });
  });
  places.forEach(({ x, z }, k) => {
    const side = Math.sign(x);
    const angle = Math.atan2(z, x);
    const hose = new CatmullRomCurve3([
      new Vector3(x - side * 1.5, 0.35, z + 0.5),
      new Vector3(x - side * 2.8, 0.18, z + 0.4),
      new Vector3(x * 0.55, 0.17, z * 0.75 + 0.5 * Math.sin(k * 2.3)),
      new Vector3(Math.cos(angle) * 4.3, 0.22, Math.sin(angle) * 4.3),
      new Vector3(Math.cos(angle) * 3.2, 0.75, Math.sin(angle) * 3.2),
      new Vector3(Math.cos(angle) * 1.9, 2.9, Math.sin(angle) * 1.9),
    ]);
    const tube = new Mesh(new TubeGeometry(hose, 70, 0.16, 10), rubber);
    tube.castShadow = true;
    tube.receiveShadow = true;
    group.add(tube);
    for (let j = 1; j < 6; j += 1) {
      const clip = new Mesh(new TorusGeometry(0.18, 0.04, 7, 18), brass);
      const t = j / 6;
      clip.position.copy(hose.getPointAt(t));
      clip.lookAt(clip.position.clone().add(hose.getTangentAt(t)));
      group.add(clip);
    }
    // Static, running along it from clip to clip.
    for (let j = 0; j < 7; j += 1)
      sparks.push({
        from: hose.getPointAt(j / 7).add(new Vector3(0, 0.17, 0)),
        often: 0.13,
        to: hose.getPointAt((j + 1) / 7).add(new Vector3(0, 0.17, 0)),
        wild: 0.16,
      });
  });
  group.add(arcs(sparks));
  const flash = [-1, 1].map((side) => ({
    at: new Vector3(side * 11.5, 5.6, middle),
    colour: new Color("#8fbcff"),
    flicker: 0,
    power: 0,
    reach: 15,
  }));
  return {
    group,
    update(time, lamps) {
      flash.forEach((lamp, k) => {
        lamp.power = 34 * sparking(time, k + 1, 0.3);
        if (lamp.power > 0) lamps.push(lamp);
      });
    },
  };
}
