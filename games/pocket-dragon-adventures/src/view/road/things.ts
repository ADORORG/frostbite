import {
  BoxGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  type Material,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";

import type { Item } from "../../rules/road.ts";
import {
  armsAt,
  bodyShape,
  eyesAt,
  legsAt,
  pupilsAt,
  yellow,
} from "../fx/banana-shape.ts";
import { rockShape } from "../fx/rocks.ts";
import { groundNoise } from "../lair/build.ts";
import { dressed } from "../treasures/looks.ts";
import { loadLab } from "../world/lab.ts";
import { glass, pad, question, slime, water } from "./lying.ts";

// What the things on the road are made of. Those there are many of are instanced; those with moving parts (a peeler's legs, a snare's jaws)
// or models of their own are a few copies each, set down wherever they are wanted.
export const many = 26;
export interface Copy {
  readonly one: Group;
  // Moves its own parts: how far through its step it is, and how near the kart (0 far, 1 upon it).
  readonly stir?: (time: number, near: number) => void;
}
export interface Things {
  readonly group: Group;
  readonly meshes: Partial<Record<Item, InstancedMesh>>;
  readonly copies: Partial<Record<Item, readonly Copy[]>>;
  readonly stones: readonly { readonly mark: Mesh; readonly one: Mesh }[];
}

const dark = new MeshStandardMaterial({ color: "#3a2a16", roughness: 0.7 });

// A banana on its feet, wide awake.
function peeler(): Copy {
  const one = new Group();
  const all = new Group();
  all.scale.setScalar(2.9);
  one.add(all);
  const body = new Mesh(
    bodyShape(),
    new MeshStandardMaterial({
      emissive: "#3a2800",
      roughness: 0.5,
      vertexColors: true,
    }),
  );
  body.castShadow = true;
  const white = new MeshStandardMaterial({
    color: "#ffffff",
    emissive: "#333333",
  });
  const black = new MeshStandardMaterial({ color: "#141414" });
  all.add(body);
  for (const at of eyesAt) {
    const eye = new Mesh(new SphereGeometry(0.04, 10, 8), white);
    eye.position.copy(at);
    all.add(eye);
  }
  for (const at of pupilsAt) {
    const pupil = new Mesh(new SphereGeometry(0.022, 8, 6), black);
    pupil.position.copy(at);
    all.add(pupil);
  }
  const limb = (
    long: number,
    thick: number,
    at: { x: number; y: number; z: number },
  ): Mesh => {
    const part = new Mesh(
      new CylinderGeometry(thick, thick * 0.85, long, 6).translate(
        0,
        -long / 2,
        0,
      ),
      dark,
    );
    part.position.set(at.x, at.y, at.z);
    all.add(part);
    return part;
  };
  const legs = legsAt.map((at) => limb(0.13, 0.014, at));
  const arms = armsAt.map((at) => limb(0.1, 0.011, at));
  return {
    one,
    stir(time, near) {
      legs.forEach((leg, k) => {
        leg.rotation.x = 0.9 * Math.sin(time * 15 + k * Math.PI);
      });
      // Its arms go up as the kart comes at it.
      arms.forEach((arm, k) => {
        const side = k === 0 ? -1 : 1;
        arm.rotation.z =
          side * (0.5 + 2.2 * near + 0.4 * Math.sin(time * 19 + k));
      });
      all.rotation.z = 0.16 * Math.sin(time * 7.5);
    },
  };
}

// Two half rings of blunt teeth on a hinge, lying open till something comes near.
function snare(): Copy {
  const one = new Group();
  const iron = new MeshStandardMaterial({
    color: "#4a4450",
    metalness: 0.8,
    roughness: 0.4,
  });
  const tooth = new MeshStandardMaterial({
    color: "#ff3aa8",
    emissive: "#ff1a80",
    emissiveIntensity: 0.9,
    roughness: 0.4,
  });
  const jaws = [1, -1].map((side) => {
    const jaw = new Group();
    const rim = new Mesh(new TorusGeometry(0.72, 0.06, 8, 24, Math.PI), iron);
    rim.castShadow = true;
    jaw.add(rim);
    for (let k = 0; k < 7; k += 1) {
      const a = (Math.PI * (k + 0.5)) / 7;
      const cone = new Mesh(
        new ConeGeometry(0.075, 0.24, 8).translate(0, 0.1, 0),
        tooth,
      );
      cone.position.set(0.72 * Math.cos(a), 0.72 * Math.sin(a), 0);
      cone.rotation.x = side * 1.45;
      jaw.add(cone);
    }
    one.add(jaw);
    return { jaw, side };
  });
  const plate = new Mesh(
    new CylinderGeometry(0.26, 0.3, 0.07, 16),
    new MeshStandardMaterial({
      color: "#1a0a14",
      emissive: "#ff2a16",
      emissiveIntensity: 1.6,
    }),
  );
  plate.position.y = 0.05;
  one.add(plate);
  return {
    one,
    stir(time, near) {
      // It gnashes at whatever is coming.
      const gnash = near * (0.5 + 0.5 * Math.sin(time * 26));
      for (const { jaw, side } of jaws)
        jaw.rotation.x = side * (1.46 - 0.9 * gnash);
    },
  };
}

function modelled(name: string, scale: number): Copy {
  const one = new Group();
  one.scale.setScalar(scale);
  void loadLab().then((models) => {
    const model = models.get(name)?.clone(true);
    if (model !== undefined) one.add(model);
  });
  return { one };
}

export function buildThings(): Things {
  const group = new Group();
  const make = (
    shape: ConstructorParameters<typeof InstancedMesh>[0],
    look: Material,
    shadow = false,
  ): InstancedMesh => {
    const mesh = new InstancedMesh(shape, look, many);
    mesh.frustumCulled = false;
    mesh.castShadow = shadow;
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  };
  const lying = (glow: string): Material =>
    dressed(
      new MeshStandardMaterial({
        polygonOffset: true,
        polygonOffsetFactor: -1,
        roughness: 0.2,
      }),
      glow,
      {},
      groundNoise,
    );
  const flat = (radius: number): CircleGeometry =>
    new CircleGeometry(radius, 34).rotateX(-Math.PI / 2);
  const meshes: Partial<Record<Item, InstancedMesh>> = {
    acid: make(flat(1.25), lying(slime)),
    banana: make(
      bodyShape().scale(2.5, 2.5, 2.5),
      new MeshStandardMaterial({
        color: yellow,
        emissive: "#4a3400",
        roughness: 0.5,
      }),
      true,
    ),
    boost: make(new PlaneGeometry(2.2, 3).rotateX(-Math.PI / 2), lying(pad)),
    box: make(
      new BoxGeometry(0.8, 0.8, 0.8),
      dressed(new MeshStandardMaterial({ roughness: 0.35 }), question),
      true,
    ),
    coin: make(
      new CylinderGeometry(0.33, 0.33, 0.07, 28).rotateX(Math.PI / 2),
      new MeshStandardMaterial({
        color: "#ffc940",
        emissive: "#8a5200",
        metalness: 0.9,
        roughness: 0.25,
      }),
      true,
    ),
    ice: make(flat(1.7), lying(glass)),
    puddle: make(flat(1.75), lying(water)),
    rock: make(
      rockShape(0.72, 11, 0.4, 2),
      new MeshStandardMaterial({ color: "#7a4632", roughness: 0.95 }),
      true,
    ),
    shield: make(
      new TorusGeometry(0.42, 0.07, 10, 34),
      new MeshStandardMaterial({
        color: "#0a2a3a",
        emissive: "#3ac8ff",
        emissiveIntensity: 1.8,
      }),
    ),
  };
  const few = (build: () => Copy, count: number): Copy[] =>
    Array.from({ length: count }, () => {
      const copy = build();
      copy.one.visible = false;
      group.add(copy.one);
      return copy;
    });
  const ball = new MeshStandardMaterial({
    color: "#dcecff",
    emissive: "#5a7aa0",
    roughness: 0.15,
  });
  const shade = new MeshStandardMaterial({
    color: new Color("#000000"),
    depthWrite: false,
    opacity: 0.4,
    transparent: true,
  });
  const stones = Array.from({ length: 4 }, () => {
    const one = new Mesh(new SphereGeometry(0.3, 14, 10), ball);
    const mark = new Mesh(flat(0.9), shade);
    group.add(one, mark);
    return { mark, one };
  });
  return {
    copies: {
      diesel: few(() => modelled("Can", 1.7), 4),
      heart: few(() => modelled("GiftHeart", 1.5), 3),
      peeler: few(peeler, 7),
      snare: few(snare, 6),
    },
    group,
    meshes,
    stones,
  };
}
