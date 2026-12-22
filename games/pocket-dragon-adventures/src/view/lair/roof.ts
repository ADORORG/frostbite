import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
} from "three";

import { dressed } from "../treasures/looks.ts";
import { groundNoise } from "./build.ts";

// The roof of the Lair: ten curved leaves that meet over the nose of the rocket, each hinged at the wall; as the launch comes near they lift
// and fold back, like a flower opening, and there is the sky.
export interface Roof {
  readonly group: Group;
  open(share: number): void;
}

const leaves = 10;
const rise = 6.2;

export function buildRoof(wide: number): Roof {
  const group = new Group();
  const [along, across] = [18, 8];
  const at: number[] = [];
  const colour: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= along; i += 1) {
    const u = i / along;
    const r = wide * Math.cos((u * Math.PI) / 2);
    const y = rise * Math.sin((u * Math.PI) / 2);
    for (let j = 0; j <= across; j += 1) {
      const v = j / across - 0.5;
      const a = v * ((Math.PI * 2) / leaves) * 1.004;
      at.push(r * Math.cos(a) - wide, y, r * Math.sin(a));
      colour.push(u, v + 0.5, 0);
      if (i === along || j === across) continue;
      const n = i * (across + 1) + j;
      index.push(
        n,
        n + 1,
        n + across + 1,
        n + 1,
        n + across + 2,
        n + across + 1,
      );
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("color", new Float32BufferAttribute(colour, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  const plate = dressed(
    new MeshStandardMaterial({
      metalness: 0.55,
      roughness: 0.36,
      side: DoubleSide,
      vertexColors: true,
    }),
    `
{
  float u = vColor.r; float v = abs(vColor.g - 0.5) * 2.0;
  float wide_ = cos(u * 1.5708);
  float edge = (1.0 - v) * wide_ * 5.4;
  float line = 1.0 - smoothstep(0.03, 0.07, abs(edge - 0.22));
  float rib = 1.0 - smoothstep(0.0, 0.05, abs(fract(u * 6.0) - 0.5) - 0.44);
  float spine = 1.0 - smoothstep(0.05, 0.09, v * wide_ * 5.4);
  diffuseColor.rgb = mix(vec3(0.045, 0.040, 0.085), vec3(0.12, 0.10, 0.20), wave_(vec2(u * 24.0, vColor.g * 9.0))) * (0.6 + 0.4 * rib);
  totalEmissiveRadiance += vec3(1.0, 0.16, 0.62) * line * (0.9 + 0.3 * sin(treasureTime * 2.4 - u * 9.0)) + vec3(0.10, 0.88, 0.84) * spine * step(0.5, fract(u * 9.0 - treasureTime * 0.5)) * 0.8;
}`,
    {},
    groundNoise,
  );
  const hinges = Array.from({ length: leaves }, (_, k) => {
    const turn = new Group();
    turn.rotation.y = (k / leaves) * Math.PI * 2;
    const hinge = new Group();
    hinge.position.x = wide;
    const leaf = new Mesh(shape, plate);
    leaf.castShadow = true;
    hinge.add(leaf);
    turn.add(hinge);
    group.add(turn);
    return hinge;
  });
  return {
    group,
    open(share) {
      hinges.forEach((hinge, k) => {
        // One after another, a little.
        const own = Math.max(0, Math.min(1, share * 1.35 - 0.035 * k));
        hinge.rotation.z = -2.05 * own * own * (3 - 2 * own);
      });
    },
  };
}
