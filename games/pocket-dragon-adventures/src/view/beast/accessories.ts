import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  type Material,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";

import { type HoloUniforms, withHolo } from "./holo.ts";
import type { Face, Hat, Neck } from "./wardrobe.ts";

// The pieces an outfit puts on a dragon that are not cut from its skin: hats (a crown, a straw hat, a cowboy hat, a nightcap, an
// astronaut's helmet, a banana's stem), things for its face (glasses, a gas mask) and things for its neck (a tie, Pinky's bow, a
// kerchief). Each is a small group built round its own origin, with where it goes on the dragon at rest (model metres) and the bone it
// rides: the head for hats and faces, the chest for neckwear.
export interface Piece {
  readonly object: Group;
  readonly at: Vector3;
  readonly bone: "head" | "chest";
  // Whether it hangs loose and swings.
  readonly swings: boolean;
}

export interface Made {
  readonly geometries: BufferGeometry[];
  readonly materials: Material[];
}

export function makePiece(
  kind: Hat | Face | Neck,
  holo: HoloUniforms,
  made: Made,
): Piece {
  const paint = (
    colour: string,
    roughness = 0.85,
    metalness = 0,
    more: Partial<{ opacity: number; emissive: string }> = {},
  ): MeshStandardMaterial => {
    const material = withHolo(
      new MeshStandardMaterial({
        color: new Color(colour),
        metalness,
        roughness,
        side: DoubleSide,
        ...(more.opacity === undefined
          ? {}
          : { depthWrite: false, opacity: more.opacity, transparent: true }),
        ...(more.emissive === undefined
          ? {}
          : { emissive: new Color(more.emissive), emissiveIntensity: 0.6 }),
      }),
      holo,
    );
    made.materials.push(material);
    return material;
  };
  const group = new Group();
  const add = (
    geometry: BufferGeometry,
    material: Material,
    x = 0,
    y = 0,
    z = 0,
  ): Mesh => {
    made.geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const piece = (
    at: Vector3,
    bone: "head" | "chest",
    swings = false,
  ): Piece => ({
    at,
    bone,
    object: group,
    swings,
  });
  switch (kind) {
    case "crown": {
      const gold = paint("#f6cf5a", 0.3, 1);
      add(new CylinderGeometry(0.07, 0.075, 0.035, 20, 1, true), gold);
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2;
        add(
          new ConeGeometry(0.014, 0.04, 6),
          gold,
          Math.sin(a) * 0.07,
          0.035,
          Math.cos(a) * 0.07,
        );
        add(
          new SphereGeometry(0.008, 8, 6),
          paint(k % 2 === 0 ? "#ff3a6a" : "#3ad0ff", 0.2),
          Math.sin(a) * 0.074,
          0.002,
          Math.cos(a) * 0.074,
        );
      }
      return piece(new Vector3(0, 0.43, 0.13), "head");
    }
    case "straw": {
      const straw = paint("#d8c07a", 0.95);
      add(new CylinderGeometry(0.17, 0.17, 0.006, 28), straw);
      add(
        new CylinderGeometry(0.075, 0.085, 0.075, 20).translate(0, 0.04, 0),
        straw,
      );
      add(
        new CylinderGeometry(0.087, 0.087, 0.014, 20).translate(0, 0.012, 0),
        paint("#a8321e"),
      );
      return piece(new Vector3(0, 0.43, 0.12), "head");
    }
    case "cowboy": {
      const leather = paint("#6a4326", 0.9);
      const brim = add(new TorusGeometry(0.13, 0.04, 6, 28), leather);
      brim.scale.set(1, 1, 0.2);
      brim.rotation.x = Math.PI / 2;
      add(new CylinderGeometry(0.135, 0.135, 0.005, 28), leather);
      add(
        new CylinderGeometry(0.07, 0.08, 0.085, 18).translate(0, 0.045, 0),
        leather,
      );
      add(
        new CylinderGeometry(0.081, 0.081, 0.012, 18).translate(0, 0.012, 0),
        paint("#2a1a10"),
      );
      return piece(new Vector3(0, 0.43, 0.12), "head");
    }
    case "nightcap": {
      const cap = new Group();
      cap.rotation.z = -0.9;
      const cloth = paint("#a8c8f0", 0.95);
      const cone = new Mesh(
        new ConeGeometry(0.075, 0.24, 18, 1, true).translate(0, 0.12, 0),
        cloth,
      );
      const ball = new Mesh(
        new SphereGeometry(0.025, 10, 8).translate(0, 0.24, 0),
        paint("#f4f8ff"),
      );
      made.geometries.push(cone.geometry, ball.geometry);
      cap.add(cone, ball);
      group.add(cap);
      add(
        new TorusGeometry(0.073, 0.014, 6, 22).rotateX(Math.PI / 2),
        paint("#f4f8ff"),
      );
      return piece(new Vector3(0, 0.42, 0.12), "head", true);
    }
    case "helmet": {
      add(
        new SphereGeometry(0.2, 28, 18),
        paint("#cfe8ff", 0.05, 0.1, { opacity: 0.22 }),
      );
      add(
        new TorusGeometry(0.15, 0.022, 8, 30)
          .rotateX(Math.PI / 2)
          .translate(0, -0.13, -0.02),
        paint("#c8ccd2", 0.4, 0.6),
      );
      return piece(new Vector3(0, 0.33, 0.15), "head");
    }
    case "stem": {
      add(
        new CylinderGeometry(0.012, 0.02, 0.07, 8).rotateZ(0.4),
        paint("#5a3a1a"),
      );
      return piece(new Vector3(0, 0.5, 0.1), "head");
    }
    case "glasses": {
      const frame = paint("#3a2414", 0.5);
      const lens = paint("#bfe8ff", 0.05, 0, { opacity: 0.25 });
      for (const side of [-1, 1]) {
        add(new TorusGeometry(0.04, 0.006, 8, 24), frame, side * 0.066, 0, 0);
        add(
          new CylinderGeometry(0.038, 0.038, 0.002, 20).rotateX(Math.PI / 2),
          lens,
          side * 0.066,
          0,
          0,
        );
        add(
          new BoxGeometry(0.004, 0.006, 0.12).translate(0, 0, -0.06),
          frame,
          side * 0.105,
          0.01,
          -0.01,
        );
      }
      add(new BoxGeometry(0.04, 0.006, 0.006), frame, 0, 0.012, 0);
      return piece(new Vector3(0, 0.305, 0.262), "head");
    }
    case "gasmask": {
      const rubber = paint("#24241f", 0.9);
      const muzzle = add(new SphereGeometry(0.075, 18, 12), rubber);
      muzzle.scale.set(1.15, 0.85, 0.9);
      for (const side of [-1, 1]) {
        const can = add(
          new CylinderGeometry(0.03, 0.03, 0.05, 14),
          paint("#5a5a48", 0.6, 0.4),
          side * 0.075,
          -0.03,
          0.03,
        );
        can.rotation.set(0.6, 0, side * 0.9);
        add(
          new TorusGeometry(0.042, 0.008, 6, 18),
          rubber,
          side * 0.066,
          0.06,
          -0.02,
        );
        add(
          new CylinderGeometry(0.036, 0.036, 0.003, 18).rotateX(Math.PI / 2),
          paint("#a8ff9a", 0.1, 0, { emissive: "#3a8a30", opacity: 0.5 }),
          side * 0.066,
          0.06,
          -0.018,
        );
      }
      return piece(new Vector3(0, 0.245, 0.27), "head");
    }
    case "tie": {
      add(new BoxGeometry(0.03, 0.02, 0.008), paint("#a8121c", 0.6), 0, 0, 0);
      add(
        new ConeGeometry(0.028, 0.12, 4)
          .rotateY(Math.PI / 4)
          .rotateX(Math.PI)
          .translate(0, -0.07, 0)
          .scale(1, 1, 0.25),
        paint("#c0182a", 0.6),
      );
      return piece(new Vector3(0, 0.205, 0.225), "chest", true);
    }
    case "bow": {
      const pink = paint("#ff6fae", 0.55);
      for (const side of [-1, 1]) {
        const lobe = add(
          new ConeGeometry(0.035, 0.06, 4).rotateZ((side * Math.PI) / 2),
          pink,
          side * 0.032,
          0,
          0,
        );
        lobe.scale.set(1, 1, 0.45);
      }
      add(new SphereGeometry(0.014, 10, 8), paint("#ff3d8e", 0.5));
      return piece(new Vector3(0, 0.2, 0.24), "chest");
    }
    case "kerchief": {
      add(
        new TorusGeometry(0.1, 0.012, 6, 24).rotateX(Math.PI / 2 - 0.5),
        paint("#b8241c", 0.9),
      );
      add(
        new ConeGeometry(0.05, 0.07, 3)
          .rotateX(Math.PI)
          .translate(0, -0.03, 0.09)
          .scale(1, 1, 0.3),
        paint("#b8241c", 0.9),
      );
      return piece(new Vector3(0, 0.215, 0.12), "chest", true);
    }
  }
}
