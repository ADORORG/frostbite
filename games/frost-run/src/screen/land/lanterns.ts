import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  PointLight,
  type Scene,
} from "three";

import type { ItemKind } from "../../rules/types.ts";
import { settle } from "../move/springs.ts";
import {
  createMatter,
  crystalShape,
  eggShape,
  keyShape,
} from "../things/shapes.ts";
import { splitShape } from "./shapes.ts";

// Three great lanterns stand on the ice to the north, one for each kind of treasure. Each fills with light as its kind is gathered, and when
// the last of them is taken it throws a beam into the sky: so how the round stands can be read off the place itself.
export const kinds: readonly ItemKind[] = ["crystal", "egg", "key"];
export const kindLight: Readonly<Record<ItemKind, string>> = {
  crystal: "#12d98c",
  egg: "#a86bff",
  key: "#2f9dff",
};

interface Lantern {
  readonly root: Group;
  readonly sign: Mesh;
  readonly heart: MeshStandardMaterial;
  readonly beam: Mesh<CylinderGeometry, MeshBasicMaterial>;
  light: number;
  lit: number;
  flare: number;
}

// Light standing on something: bright at its foot, gone at its top, and soft at its sides.
export const beamCode = (material: MeshBasicMaterial): void => {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec2 vAlong; varying float vFace;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvAlong = uv; vFace = abs(normalize(normalMatrix * normal).z);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec2 vAlong; varying float vFace;",
      )
      .replace(
        "#include <map_fragment>",
        "diffuseColor.a *= pow(max(0.0, 1.0 - vAlong.y), 1.6) * smoothstep(0.0, 0.05, vAlong.y) * vFace * vFace;",
      );
  };
};

export class Lanterns {
  readonly group = new Group();
  private readonly each: readonly Lantern[];
  private readonly lamp = new PointLight("#9fe8ff", 0, 16, 1.4);
  private time = 0;

  constructor(scene: Scene) {
    const shapes = [
      crystalShape(),
      eggShape().translate(0, -0.3, 0),
      keyShape(),
    ];
    const block = splitShape(21, 2, 15);
    const ice = createMatter({ colour: "#8fd2f5", glow: 0.12, rough: 0.2 });
    this.each = kinds.map((kind, k) => {
      const root = new Group();
      const foot = new Mesh(block, ice);
      foot.scale.set(0.62, 0.95, 0.62);
      foot.position.y = 0.55;
      foot.rotation.y = k * 1.9;
      foot.castShadow = true;
      const heart = createMatter({
        colour: kindLight[kind],
        edge: "#ffffff",
        glow: 0.45,
      });
      const sign = new Mesh(shapes[k], heart);
      sign.scale.setScalar(1.7);
      sign.position.y = 2.15;
      const glow = new MeshBasicMaterial({
        blending: AdditiveBlending,
        color: kindLight[kind],
        depthWrite: false,
        fog: false,
        opacity: 0,
        side: DoubleSide,
        transparent: true,
      });
      beamCode(glow);
      const beam = new Mesh(
        new CylinderGeometry(0.9, 0.24, 30, 20, 1, true).translate(0, 15, 0),
        glow,
      );
      beam.position.y = 2;
      root.add(foot, sign, beam);
      root.position.set((k - 1) * 2.5, 0, k === 1 ? -0.7 : 0);
      this.group.add(root);
      return { beam, flare: 0, heart, light: 0, lit: 0, root, sign };
    });
    this.lamp.position.set(0, 3, 1.5);
    this.group.add(this.lamp);
    scene.add(this.group);
  }

  stand(x: number, z: number): void {
    this.group.position.set(x, 0, z);
    for (const each of this.each) each.light = each.lit = each.flare = 0;
  }

  // Where one stands, for a look or a flight of light to go to.
  height = 2.4;
  at(kind: number): readonly [x: number, z: number] {
    const { x = 0, z = 0 } = this.each[kind]?.root.position ?? {};
    return [this.group.position.x + x, this.group.position.z + z];
  }

  // `shares`: how much of each kind has been gathered, 0 to 1.
  update(dt: number, shares: readonly number[]): void {
    this.time += dt;
    let all = 0;
    this.each.forEach((lantern, k) => {
      const share = shares[k] ?? 0;
      if (share > lantern.lit + 0.001) lantern.flare = 1;
      lantern.lit = share;
      lantern.light += (share - lantern.light) * settle(3, dt);
      lantern.flare *= Math.exp(-2.6 * dt);
      all += lantern.light;
      const full = share >= 1 ? 1 : 0;
      const beam = lantern.beam.material;
      beam.opacity += (full * 0.3 - beam.opacity) * settle(2.4, dt);
      lantern.beam.visible = beam.opacity > 0.01;
      lantern.beam.rotation.y = this.time * 0.3;
      const swell = 1 + lantern.flare * 0.35;
      lantern.sign.scale.setScalar(1.7 * swell);
      lantern.sign.position.y = 2.15 + Math.sin(this.time * 1.4 + k) * 0.07;
      lantern.sign.rotation.y = this.time * (0.4 + lantern.light) + k;
      const { heart } = lantern;
      heart.emissive.set(kindLight[kinds[k] ?? "crystal"]);
      heart.emissiveIntensity = lantern.light * 0.25 + lantern.flare * 0.8;
    });
    this.lamp.intensity = all * 6;
  }
}
