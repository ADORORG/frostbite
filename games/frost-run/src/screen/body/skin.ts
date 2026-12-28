import { Color, MeshStandardMaterial, SphereGeometry, Vector2 } from "three";

import type { EyeSpec } from "./shape.ts";
import { shaderTime } from "../shaders.ts";

// What the sculpted creatures are made of. The paint is on the shape; the light on it is worked out here: a soft edge of sky all round (so a
// hero stands out from the snow), its own glow, and what is special to each: a ram of light has lines running through it and changes colour
// at the edges, and a spirit is a little see-through and breathes. `flash` whitens all of it for a moment, when it is hit or grows.
export interface SkinLook {
  readonly edge: string;
  readonly fuzz: number;
  readonly holo?: number;
  readonly spirit?: number;
  readonly rough?: number;
}

export interface Skin {
  readonly material: MeshStandardMaterial;
  readonly flash: { value: number };
}

export function createSkin(look: SkinLook, skinned = true): Skin {
  const flash = { value: 0 };
  const material = new MeshStandardMaterial({
    metalness: 0,
    roughness: look.rough ?? 0.72,
    vertexColors: true,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uEdge: { value: new Color(look.edge) },
      uFlash: flash,
      uTime: shaderTime,
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float glow;\nvarying float vGlow;\nvarying float vHigh;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvGlow = glow;\nvHigh = position.y;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vGlow;\nvarying float vHigh;\nuniform vec3 uEdge;\nuniform float uTime;\nuniform float uFlash;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float turnedAway = clamp(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
        float edge = turnedAway * turnedAway * turnedAway;
        totalEmissiveRadiance += uEdge * edge * ${(0.55 + look.fuzz * 0.6).toFixed(2)};
        totalEmissiveRadiance += diffuseColor.rgb * turnedAway * ${(look.fuzz * 0.5).toFixed(2)};
        totalEmissiveRadiance += diffuseColor.rgb * vGlow * (0.75 + 0.2 * sin(uTime * 3.0));
        ${
          look.holo === undefined
            ? ""
            : `float line = 0.5 + 0.5 * sin(vHigh * 90.0 - uTime * 6.0);
        vec3 hue = 0.5 + 0.5 * cos(uTime * 0.9 + vHigh * 5.0 + vec3(0.0, 2.1, 4.2));
        totalEmissiveRadiance += diffuseColor.rgb * (0.30 + 0.45 * line) * ${look.holo.toFixed(2)} + hue * edge * 1.1;`
        }
        ${
          look.spirit === undefined
            ? ""
            : `totalEmissiveRadiance += diffuseColor.rgb * (0.22 + 0.10 * sin(uTime * 1.9 + vHigh * 4.0)) * ${look.spirit.toFixed(2)};`
        }
        totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(1.6), uFlash);`,
      );
  };
  const kind = `skin-${JSON.stringify(look)}-${String(skinned)}`;
  material.customProgramCacheKey = () => kind;
  return { flash, material };
}

// An eye: a shallow ball on the face, on which the pupil, its ring, two lights and the lid are drawn, so it can look about and blink.
export interface Eyes {
  readonly material: MeshStandardMaterial;
  // Where it looks, from -1 to 1 each way.
  readonly look: Vector2;
  // How far shut, 0 to 1; and how glad (the lower lid comes up in a curve).
  readonly shut: { value: number };
  readonly glad: { value: number };
}

export const eyeShape = new SphereGeometry(1, 20, 14);

export function createEyes(spec: EyeSpec, lid: string): Eyes {
  const look = new Vector2();
  const shut = { value: 0 };
  const glad = { value: 0 };
  const material = new MeshStandardMaterial({ metalness: 0, roughness: 0.25 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uDark: { value: new Color(spec.dark) },
      uGlad: glad,
      uLid: { value: new Color(lid) },
      uLook: { value: look },
      uShut: shut,
      uWhite: { value: new Color(spec.white) },
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAt;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvAt = position;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vAt;
        uniform vec3 uDark; uniform vec3 uWhite; uniform vec3 uLid; uniform vec2 uLook;
        uniform float uShut; uniform float uGlad;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 p = vAt.xy;
        vec2 q = p - uLook * 0.26;
        float r = length(q);
        vec3 inside = mix(uWhite, uDark, smoothstep(0.66, 0.60, r));
        float light = smoothstep(0.24, 0.18, length(p - vec2(0.24, 0.34))) + 0.75 * smoothstep(0.13, 0.08, length(p - vec2(-0.26, -0.30)));
        inside = mix(inside, vec3(1.0), clamp(light, 0.0, 1.0));
        float upper = 1.05 - 2.1 * uShut + 0.12 * p.x * p.x;
        float lower = -1.05 + uGlad * (0.95 - 0.55 * p.x * p.x);
        float lidded = max(smoothstep(upper - 0.05, upper + 0.05, p.y), 1.0 - smoothstep(lower - 0.05, lower + 0.05, p.y));
        diffuseColor.rgb = mix(inside, uLid, lidded);
        float wet = light * (1.0 - lidded);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (0.35 + wet);",
      );
  };
  material.customProgramCacheKey = () => "eye";
  return { glad, look, material, shut };
}
