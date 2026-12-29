import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Uint16BufferAttribute,
} from "three";

import { bytesOf } from "../people/pack.ts";
import packed from "./data/doors.json" with { type: "json" };
import { doorHigh, leaf } from "./gate-size.ts";

// The Fate Gate's ironwork, modelled in Blender and packed as small whole numbers: strap hinges that run out into scrolls and a fleur; a
// plate of lapis and gold under a crown for each great twisted ring; a sun with a block at its heart, split down the middle by the doors;
// a border of knotwork; and over the gate a crown in a branch of laurel. The jewels and the fine lines in it are the gate's own power:
// dark until it is woken, then lit from the foot of the doors up.

interface Packed {
  readonly at: string;
  readonly index: string;
  readonly low: readonly number[];
  readonly span: number;
  readonly to: string;
  readonly tone: string;
}
export type IronName = keyof typeof packed;

const made = new Map<IronName, BufferGeometry>();
export function ironShape(name: IronName): BufferGeometry {
  const known = made.get(name);
  if (known !== undefined) return known;
  const one: Packed = packed[name];
  const shape = new BufferGeometry();
  const at = new Uint16Array(bytesOf(one.at));
  shape.setAttribute(
    "position",
    new Float32BufferAttribute(
      Float32Array.from(
        at,
        (n, i) => (one.low[i % 3] ?? 0) + (n / 65535) * one.span,
      ),
      3,
    ),
  );
  shape.setAttribute(
    "normal",
    new Float32BufferAttribute(
      Float32Array.from(new Int8Array(bytesOf(one.to)), (n) => n / 127),
      3,
    ),
  );
  // Its colour (kept as square roots), and what it is: 0 dull, about a half metal, 1 lit from inside.
  const tone = new Uint8Array(bytesOf(one.tone));
  const colour: number[] = [];
  const what: number[] = [];
  tone.forEach((n, i) => {
    if (i % 4 === 3) what.push(n / 255);
    else colour.push((n / 255) ** 2);
  });
  shape.setAttribute("color", new Float32BufferAttribute(colour, 3));
  shape.setAttribute("what", new Float32BufferAttribute(what, 1));
  shape.setIndex(
    new Uint16BufferAttribute(new Uint16Array(bytesOf(one.index)), 1),
  );
  made.set(name, shape);
  return shape;
}

// How far up the doors the power has risen (metres; under nothing, none), and the time, for all of them.
export interface Power {
  readonly risen: { value: number };
  readonly time: { value: number };
}

export function ironPaint(power: Power): MeshStandardMaterial {
  const paint = new MeshStandardMaterial({
    metalness: 0,
    roughness: 0.5,
    vertexColors: true,
  });
  paint.onBeforeCompile = (shader) => {
    shader.uniforms["risen"] = power.risen;
    shader.uniforms["powerTime"] = power.time;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float what; varying float vWhat; varying vec3 vStands;",
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
         vWhat = what;
         {
           vec4 stands = vec4(transformed, 1.0);
           #ifdef USE_INSTANCING
             stands = instanceMatrix * stands;
           #endif
           vStands = (modelMatrix * stands).xyz;
         }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         varying float vWhat; varying vec3 vStands; uniform float risen; uniform float powerTime;
         float ih(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
         float isn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
           return mix(mix(mix(ih(i), ih(i + vec3(1, 0, 0)), f.x), mix(ih(i + vec3(0, 1, 0)), ih(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(ih(i + vec3(0, 0, 1)), ih(i + vec3(1, 0, 1)), f.x), mix(ih(i + vec3(0, 1, 1)), ih(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `float metal = step(0.3, vWhat) * (1.0 - step(0.8, vWhat));
         float gem = step(0.8, vWhat);
         float worn = isn(vStands * 9.0) * 0.6 + isn(vStands * 31.0) * 0.4;
         diffuseColor.rgb *= 0.78 + 0.44 * worn;
         float roughnessFactor = mix(0.55, mix(0.26, 0.6, worn), metal);
         roughnessFactor = mix(roughnessFactor, 0.12, gem);`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "float metalnessFactor = metal * 0.82;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
         {
           float up = smoothstep(0.0, 2.2, risen - vStands.y);
           float front = up * (1.0 - smoothstep(2.2, 5.0, risen - vStands.y));
           float beat = 0.82 + 0.18 * sin(powerTime * 2.4 - vStands.y * 0.5);
           totalEmissiveRadiance += diffuseColor.rgb * gem * (0.12 + up * 2.6 * beat + front * 4.0);
           // (Gold catches a little of its own light, so it reads as gold in the dark of the cave.)
           totalEmissiveRadiance += diffuseColor.rgb * metal * (0.05 + front * 0.5 + up * 0.06);
         }`,
      );
  };
  paint.customProgramCacheKey = () => "gate-iron";
  return paint;
}

const piece = (
  name: IronName,
  paint: MeshStandardMaterial,
  [x, y, z]: readonly [number, number, number],
  size = 1,
): Mesh => {
  const mesh = new Mesh(ironShape(name), paint);
  mesh.position.set(x, y, z);
  mesh.scale.setScalar(size);
  mesh.receiveShadow = true;
  return mesh;
};

const knots = 1.18;
const face = 0.52;

// Everything on one leaf (its hinge up the origin and the leaf along +x), and its ring, which swings.
export function leafIron(paint: MeshStandardMaterial): {
  readonly group: Group;
  readonly ring: Mesh;
} {
  const group = new Group();
  const ring = piece("ring", paint, [leaf - 1.85, 6.6, face + 1.2]);
  group.add(
    piece("strap", paint, [0.1, 2.5, face + 0.12], 0.86),
    piece("strap", paint, [0.1, 9.9, face + 0.12], 0.66),
    piece("strap", paint, [0.1, 17, face + 0.12], 0.6),
    piece("plate", paint, [leaf - 1.85, 6.4, face + 0.08]),
    piece("seal", paint, [leaf, 14.3, face + 0.12], 1.06),
    ring,
  );
  const across = Math.round(leaf / knots);
  const upward = Math.round((doorHigh - 2) / knots);
  const border = new InstancedMesh(
    ironShape("knot"),
    paint,
    (across + upward) * 2,
  );
  const place = new Object3D();
  let at = 0;
  const put = (x: number, y: number, turn: number, long: number): void => {
    place.position.set(x, y, face);
    place.rotation.z = turn;
    place.scale.set(long, 1, 1);
    place.updateMatrix();
    border.setMatrixAt(at, place.matrix);
    at += 1;
  };
  for (const y of [0.45, doorHigh - 0.75])
    for (let n = 0; n < across; n += 1)
      put((n * leaf) / across, y, 0, leaf / across / knots);
  const tall = doorHigh - 1.95;
  for (const x of [0.4, leaf - 0.42])
    for (let n = 0; n < upward; n += 1)
      put(x, 0.83 + (n * tall) / upward, Math.PI / 2, tall / upward / knots);
  border.receiveShadow = true;
  group.add(border);
  return { group, ring };
}

export const crownIron = (paint: MeshStandardMaterial): Mesh =>
  piece("crown", paint, [0, 0, 0]);
