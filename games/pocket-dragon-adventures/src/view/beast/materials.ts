import {
  Color,
  DoubleSide,
  type Material,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type WebGLProgramParametersWithUniforms,
} from "three";

import { addHolo, type HoloUniforms } from "./holo.ts";
import { addCloth, addFur, type Coat, tigerCoat } from "./skins.ts";

// The dragon's materials, one for each of the model's meshes (named in Blender: Fur, Shirt, Bandana, Horn, Nose, Eyes, Liner, Mouth,
// Gold, Wing, Dark). Fur and cloth are painted in their shaders (skins.ts); the eyes are painted from where each point lies on the
// eyeball, so the iris stays round and crisp and turns with the eye; the mouth's parts (its dark inside, the tongue, two little fangs)
// are told apart by where they sit. Every one of them can be drawn as the beam-in's hologram.
export type MeshName =
  | "Bandana"
  | "Dark"
  | "Eyes"
  | "Fur"
  | "Gold"
  | "Horn"
  | "Liner"
  | "Mouth"
  | "Nose"
  | "Shirt"
  | "Wing";

// Where each eye sits on the grown dragon, and how far it turns out from straight ahead.
export const eyeCentre = { x: 0.075, y: 0.533, z: 0.38 } as const;
const eyeYaw = 0.12;

const eyeShader = (shader: WebGLProgramParametersWithUniforms): void => {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvRest = position;",
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
    .replace(
      "vec4 diffuseColor = vec4( diffuse, opacity );",
      `float eyeSide = vRest.x > 0.0 ? 1.0 : -1.0;
vec3 eyeAt = normalize(vRest - vec3(eyeSide * ${String(eyeCentre.x)}, ${String(eyeCentre.y)}, ${String(eyeCentre.z)}));
vec3 eyeAhead = vec3(eyeSide * ${String(Math.sin(eyeYaw).toFixed(5))}, 0.0, ${String(Math.cos(eyeYaw).toFixed(5))});
float eyeC = dot(eyeAt, eyeAhead);
vec3 eyeAcross = normalize(eyeAt - eyeAhead * eyeC);
float eyeTurn = atan(eyeAcross.y, eyeAcross.x * eyeSide);
vec3 eyeColour = vec3(0.62, 0.58, 0.5);
eyeColour = mix(eyeColour, vec3(0.05, 0.035, 0.01), smoothstep(0.36, 0.42, eyeC));
eyeColour = mix(eyeColour, vec3(0.45, 0.33, 0.02), smoothstep(0.42, 0.5, eyeC));
eyeColour = mix(eyeColour, vec3(0.86, 0.68, 0.09), smoothstep(0.5, 0.84, eyeC));
eyeColour *= 0.86 + 0.14 * sin(eyeTurn * 46.0 + eyeC * 30.0) * step(0.42, eyeC);
eyeColour = mix(eyeColour, vec3(0.62, 0.42, 0.03), smoothstep(0.91, 0.935, eyeC));
eyeColour = mix(eyeColour, vec3(0.004), smoothstep(0.935, 0.945, eyeC));
vec4 diffuseColor = vec4(eyeColour, opacity);`,
    );
};

const mouthShader = (shader: WebGLProgramParametersWithUniforms): void => {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvRest = position;",
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
    .replace(
      "vec4 diffuseColor = vec4( diffuse, opacity );",
      `vec3 mouthT = (vRest - vec3(0.0, 0.424, 0.36)) / vec3(0.05, 0.016, 0.066);
float mouthFang = step(0.4, vRest.z) * step(0.018, abs(vRest.x)) * step(abs(vRest.x), 0.045);
vec3 mouthColour = mix(vec3(0.05, 0.006, 0.008), vec3(0.62, 0.14, 0.17), step(dot(mouthT, mouthT), 1.3));
vec4 diffuseColor = vec4(mix(mouthColour, vec3(0.88, 0.85, 0.78), mouthFang), opacity);`,
    );
};

type Change = (shader: WebGLProgramParametersWithUniforms) => void;

// Gives a material its own shader changes and the hologram, built once for each program.
function shaded<M extends Material>(
  material: M,
  holo: HoloUniforms,
  key: string,
  change?: Change,
): M {
  material.onBeforeCompile = (shader) => {
    change?.(shader);
    addHolo(shader, holo);
  };
  material.customProgramCacheKey = () => `beast-${key}`;
  return material;
}

export type BeastMaterials = Readonly<Record<MeshName, Material>> & {
  readonly dispose: () => void;
};

export function createMaterials(
  holo: HoloUniforms,
  detail: number,
  coat: Coat = tigerCoat,
): BeastMaterials {
  const bump = detail > 0 ? 0.0011 : 0;
  const set = {
    Bandana: shaded(
      new MeshPhysicalMaterial({
        roughness: 0.92,
        sheen: 0.6,
        sheenColor: new Color("#fff1dc"),
        sheenRoughness: 0.7,
        vertexColors: true,
      }),
      holo,
      `cloth-${String(bump)}`,
      (shader) => addCloth(shader, bump * 0.35),
    ),
    Dark: shaded(
      new MeshStandardMaterial({ color: "#3a3230", roughness: 0.45 }),
      holo,
      "dark",
    ),
    Eyes: shaded(
      new MeshPhysicalMaterial({
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        roughness: 0.12,
      }),
      holo,
      "eyes",
      eyeShader,
    ),
    Fur: shaded(
      new MeshPhysicalMaterial({
        roughness: 0.76,
        sheen: 1,
        sheenColor: new Color("#ffc58a"),
        sheenRoughness: 0.5,
        specularIntensity: 0.45,
      }),
      holo,
      `fur-${String(bump)}`,
      (shader) => addFur(shader, coat, bump),
    ),
    Gold: shaded(
      new MeshPhysicalMaterial({
        color: "#f2bb45",
        envMapIntensity: 1.5,
        metalness: 1,
        roughness: 0.24,
      }),
      holo,
      "gold",
    ),
    Horn: shaded(
      new MeshPhysicalMaterial({
        clearcoat: 0.3,
        clearcoatRoughness: 0.4,
        color: "#e8913a",
        roughness: 0.46,
        sheen: 0.4,
        sheenColor: new Color("#ffd2a0"),
      }),
      holo,
      "horn",
    ),
    Liner: shaded(
      new MeshStandardMaterial({ color: "#120c0a", roughness: 0.5 }),
      holo,
      "liner",
    ),
    Mouth: shaded(
      new MeshStandardMaterial({ roughness: 0.55 }),
      holo,
      "mouth",
      mouthShader,
    ),
    Nose: shaded(
      new MeshPhysicalMaterial({
        clearcoat: 0.8,
        clearcoatRoughness: 0.25,
        color: "#eb9a3a",
        roughness: 0.3,
      }),
      holo,
      "nose",
    ),
    Shirt: shaded(
      new MeshPhysicalMaterial({
        roughness: 0.9,
        sheen: 0.7,
        sheenColor: new Color("#fff3e0"),
        sheenRoughness: 0.7,
        vertexColors: true,
      }),
      holo,
      `cloth-${String(bump)}`,
      (shader) => addCloth(shader, bump * 0.35),
    ),
    Wing: shaded(
      new MeshPhysicalMaterial({
        color: "#d08345",
        roughness: 0.6,
        sheen: 0.5,
        sheenColor: new Color("#ffb070"),
        side: DoubleSide,
      }),
      holo,
      "wing",
    ),
  };
  return {
    ...set,
    dispose: () => Object.values(set).forEach((material) => material.dispose()),
  };
}
