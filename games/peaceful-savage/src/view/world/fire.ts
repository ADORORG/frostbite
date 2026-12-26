import {
  AdditiveBlending,
  type BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  type Vector3,
} from "three";

import { things } from "../../rules/things.ts";
import type { Air } from "../fx/air.ts";
import { createFlame, type Flame } from "../fx/flame.ts";
import { noise, painted, softGlow, type Tone } from "../palette.ts";
import { groundAt } from "./ground.ts";
import { coloured, shapesOf } from "./modelled.ts";
import { metres } from "./rooms.ts";

// The two fire bowls at the foot of the porch steps, beaten bronze on turned stone (modelled in Blender, `art/things/living.py`). Cold until a
// hand lights them: then the fire catches with a rush of sparks, and burns on, tongues of flame over glowing stones, embers going up,
// and its light moving on the ground all round.
export interface Fires {
  readonly group: Group;
  // Which burn (as `bowls` lists them), and where the camera is. Answers whether one has just caught.
  update(
    burning: readonly boolean[],
    eye: Vector3 | null,
    time: number,
    dt: number,
    air: Air,
  ): boolean;
}

export const bowls = things
  .map((thing, index) => ({ index, thing }))
  .filter(({ thing }) => thing.id.startsWith("fire"));

interface Bowl {
  readonly at: readonly [number, number, number];
  readonly coals: MeshStandardMaterial;
  readonly flames: readonly Flame[];
  lit: number;
  on: boolean;
  readonly pool: Mesh<PlaneGeometry, MeshBasicMaterial>;
  surge: number;
}

const tongues = [
  [0, 0, 0.98, 0.78],
  [-0.15, 0.06, 0.62, 0.46],
  [0.16, -0.05, 0.7, 0.44],
  [0.02, 0.17, 0.5, 0.5],
] as const;

// The bowl in a few faces, for a picture drawn in software.
const plainBowl = (): ReadonlyMap<string, BufferGeometry> =>
  new Map([
    [
      "bronze",
      coloured(
        new CylinderGeometry(0.46, 0.2, 0.66, 10, 1),
        "#b87a45",
      ).translate(0, 0.33, 0),
    ],
    [
      "ember",
      coloured(new CircleGeometry(0.4, 10), "#5b4036")
        .rotateX(-Math.PI / 2)
        .translate(0, 0.67, 0),
    ],
  ]);

// `fine` is whether they are drawn as they were modelled.
export function buildFires(tone: Tone, lights: boolean, fine = true): Fires {
  const shapes = fine ? shapesOf("firebowl") : plainBowl();
  const group = new Group();
  group.name = "fires";
  const stuffs = {
    brass: painted(tone, {
      color: "#ffffff",
      stuff: "brass",
      vertexColors: true,
    }),
    bronze: painted(tone, {
      color: "#ffffff",
      stuff: "bronze",
      vertexColors: true,
    }),
    char: painted(tone, { color: "#ffffff", clear: 0, vertexColors: true }),
    stone: painted(tone, {
      color: "#ffffff",
      stuff: "stone",
      vertexColors: true,
    }),
  };
  const places = bowls.map(({ thing }): [number, number, number] => {
    const [x, z] = [metres(thing.x), metres(thing.z)];
    return [x, groundAt(x, z) - 0.02, z];
  });
  for (const [name, material] of Object.entries(stuffs)) {
    const shape = shapes.get(name);
    if (shape === undefined) continue;
    const both = new InstancedMesh(shape, material, places.length);
    places.forEach(([x, y, z], k) => {
      both.setMatrixAt(k, new Matrix4().makeTranslation(x, y, z));
    });
    both.castShadow = name !== "brass";
    both.receiveShadow = true;
    group.add(both);
  }
  const made = places.map((at, k): Bowl => {
    const coals = new MeshStandardMaterial({
      emissive: "#ff5a1c",
      emissiveIntensity: 0,
      roughness: 1,
      vertexColors: true,
    });
    const bed = new Mesh(shapes.get("ember"), coals);
    bed.position.set(...at);
    const pool = new Mesh(
      new PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({
        blending: AdditiveBlending,
        color: "#ff8a35",
        depthWrite: false,
        map: softGlow(),
        opacity: 0,
        transparent: true,
      }),
    );
    pool.position.set(at[0], at[1] + 0.09, at[2]);
    const flames = tongues.map(([x, z, high, wide], n) => {
      const flame = createFlame(high, wide, n + k * 5 + 1);
      flame.mesh.position.set(at[0] + x, at[1] + 0.5, at[2] + z);
      group.add(flame.mesh);
      return flame;
    });
    group.add(bed, pool);
    return { at, coals, flames, lit: 0, on: false, pool, surge: 0 };
  });
  const light = lights ? new PointLight("#ff9440", 0, 11, 1.6) : null;
  if (light !== null) group.add(light);
  const random = noise(77);
  let started = false;
  return {
    group,
    update(burning, eye, time, dt, air) {
      let caught = false;
      let nearest: Bowl | null = null;
      let far = Number.POSITIVE_INFINITY;
      made.forEach((bowl, k) => {
        const on = burning[k] === true;
        const [x, y, z] = bowl.at;
        if (on && !bowl.on && started) {
          caught = true;
          bowl.surge = 1;
          air.puff("spark", [x, y + 0.7, z], [0, 2.6, 0], {
            count: 34,
            spread: 1.3,
          });
          air.puff("ember", [x, y + 0.8, z], [0, 1.4, 0], {
            count: 22,
            spread: 0.7,
          });
        }
        bowl.on = on;
        bowl.lit += ((on ? 1 : 0) - bowl.lit) * (1 - Math.exp(-3.2 * dt));
        bowl.surge *= Math.exp(-1.7 * dt);
        const flicker =
          0.88 +
          0.12 * Math.sin(time * 11 + k * 2) * Math.sin(time * 7.3 + 1 + k);
        const strong = bowl.lit * (0.94 + 0.08 * flicker);
        for (const flame of bowl.flames)
          flame.update(eye, strong * (1 + bowl.surge * 0.35));
        bowl.coals.emissiveIntensity = 0.03 + 1.2 * bowl.lit * flicker;
        bowl.pool.visible = bowl.lit > 0.02;
        bowl.pool.material.opacity =
          (0.3 + bowl.surge * 0.4) * bowl.lit * flicker;
        if (bowl.lit > 0.3 && random() < dt * 9)
          air.puff("ember", [x, y + 0.85, z], [0, 0.8, 0], { spread: 0.32 });
        const away = eye === null ? k : Math.hypot(eye.x - x, eye.z - z);
        if (bowl.lit > 0.05 && away < far) {
          far = away;
          nearest = bowl;
        }
      });
      started = true;
      if (light !== null) {
        const by: Bowl | null = nearest;
        light.intensity = 0;
        if (by !== null) shineFrom(light, by, time);
      }
      return caught;
    },
  };
}

function shineFrom(light: PointLight, bowl: Bowl, time: number): void {
  const [x, y, z] = bowl.at;
  light.position.set(x, y + 1.15, z);
  light.intensity =
    (9 + 12 * bowl.surge) *
    bowl.lit *
    (0.88 + 0.12 * Math.sin(time * 11) * Math.sin(time * 7.3 + 1));
}
