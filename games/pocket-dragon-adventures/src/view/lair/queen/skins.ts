import {
  type Material,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type WebGLProgramParametersWithUniforms as Shader,
} from "three";

import { treasureClock } from "../../treasures/looks.ts";
import type { QueenModel } from "./load.ts";

// What Defu is made of. Her skin is deep and warm: light goes a little way into it and comes out redder, it shines softly where it turns
// away, and its shadows are brown and never grey. Her gown is satin, its sheen sliding over the folds. `fury` reddens the light on her.
export interface Skins {
  readonly fury: { value: number };
  of(name: string): Material | null;
}

const noises = `
float hash_(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float soft_(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash_(i), hash_(i + vec3(1, 0, 0)), f.x), mix(hash_(i + vec3(0, 1, 0)), hash_(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash_(i + vec3(0, 0, 1)), hash_(i + vec3(1, 0, 1)), f.x), mix(hash_(i + vec3(0, 1, 1)), hash_(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

// Adds to a material: `early` once its colour is known, `late` once its normal is.
function shaded<M extends MeshStandardMaterial>(
  material: M,
  key: string,
  early: string,
  late: string,
  uniforms: Shader["uniforms"],
): M {
  material.customProgramCacheKey = () => `queen ${key}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { treasureTime: treasureClock });
    // Where a place is on her at rest, so what is drawn on her goes with her.
    shader.vertexShader = `varying vec3 vRest;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n  vRest = position * 2.9755e-5 + vec3(-0.62, -0.02, -0.62);",
    );
    shader.fragmentShader =
      `varying vec3 vRest;\nuniform float treasureTime;\nuniform float fury;\n${noises}\n${shader.fragmentShader}`
        .replace("#include <color_fragment>", early)
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>\n${late}`,
        );
  };
  return material;
}

// The colours kept at her corners are not colours: red is how open to the air a place is, green the inside of her mouth, blue behind her eyes.
const flesh = `
  float open_ = clamp(vColor.r, 0.0, 1.0);
  diffuseColor.rgb *= pow(max(vec3(open_), 0.0), vec3(0.75, 1.15, 1.3));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.008, 0.010), vColor.g);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.006, 0.006), vColor.b);`;
const under = (relief: number): string => `
  {
    float lean_ = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
    // Light that has been under her skin.
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.42, 0.26) * (0.075 + 0.34 * pow(max(lean_, 0.0), 2.4)) * vColor.r;
    totalEmissiveRadiance += vec3(0.42, 0.03, 0.015) * fury * pow(max(lean_, 0.0), 3.0) * 0.5 * ${relief.toFixed(1)};
  }`;

const satin = `
  {
    float lean_ = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
    float weave_ = soft_(vRest * vec3(900.0, 240.0, 900.0)) * 0.5 + soft_(vRest * 60.0) * 0.5;
    diffuseColor.rgb *= 0.86 + 0.28 * weave_;
    totalEmissiveRadiance += diffuseColor.rgb * (0.06 + 0.5 * pow(abs(lean_), 2.0)) + vec3(0.22, 0.8, 0.8) * pow(max(lean_, 0.0), 4.5) * 0.16;
    totalEmissiveRadiance += vec3(0.5, 0.03, 0.04) * fury * pow(max(lean_, 0.0), 3.0) * 0.25;
  }`;

export function createSkins(model: QueenModel): Skins {
  const fury = { value: 0 };
  const shared = { fury };
  const skin = shaded(
    new MeshPhysicalMaterial({
      bumpMap: model.look,
      bumpScale: 0.6,
      map: model.head,
      roughness: 1,
      roughnessMap: model.look,
      sheen: 0.35,
      sheenColor: "#a0553a",
      sheenRoughness: 0.45,
      specularIntensity: 0.8,
      vertexColors: true,
    }),
    "skin",
    flesh,
    under(1),
    shared,
  );
  const body = shaded(
    new MeshPhysicalMaterial({
      map: model.body,
      roughness: 0.47,
      sheen: 0.35,
      sheenColor: "#a0553a",
      sheenRoughness: 0.45,
      specularIntensity: 0.8,
      vertexColors: true,
    }),
    "body",
    flesh,
    under(1),
    shared,
  );
  // The picture of her head is kept squeezed, to run past its own edge at the back.
  if (model.head !== null) model.head.repeat.set(1.5, 1.5);
  if (model.look !== null) model.look.repeat.set(1.5, 1.5);
  const cloth = shaded(
    new MeshPhysicalMaterial({
      color: "#0a6a76",
      roughness: 0.6,
      sheen: 1,
      sheenColor: "#2fb9bd",
      sheenRoughness: 0.35,
      side: 2,
    }),
    "cloth",
    "#include <color_fragment>",
    satin,
    shared,
  );
  const gold = new MeshStandardMaterial({
    color: "#e8ae48",
    emissive: "#4a2a06",
    envMapIntensity: 5,
    metalness: 1,
    roughness: 0.2,
  });
  const nail = new MeshPhysicalMaterial({
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    color: "#8a0d22",
    roughness: 0.25,
    side: 2,
  });
  const lash = new MeshStandardMaterial({
    color: "#070304",
    roughness: 0.7,
    side: 2,
  });
  const teeth = new MeshPhysicalMaterial({
    clearcoat: 0.8,
    color: "#e9dfd0",
    roughness: 0.3,
  });
  const tongue = new MeshPhysicalMaterial({
    clearcoat: 0.6,
    color: "#7a2a2c",
    roughness: 0.45,
  });
  const byName: Readonly<Record<string, Material>> = {
    DF_Body: body,
    DF_Cloth: cloth,
    DF_Gold: gold,
    DF_Lash: lash,
    DF_Nail: nail,
    DF_Skin: skin,
    DF_Teeth: teeth,
    DF_Tongue: tongue,
  };
  return { fury, of: (name) => byName[name] ?? null };
}
