import { MeshStandardMaterial } from "three";

import { dressed } from "../treasures/looks.ts";
import { groundNoise } from "./build.ts";

// Old brass: tarnished brown in patches, green where the damp has got at it, and rubbed bright again here and there.
export const brass = dressed(
  new MeshStandardMaterial({
    color: "#c98c34",
    envMapIntensity: 1.6,
    metalness: 0.95,
    roughness: 0.3,
  }),
  `
{
  float patch_ = wave_(vOwn.xz * 2.3 + vOwn.y * 1.9) * 0.6 + wave_(vOwn.xy * 7.0 + vOwn.z * 5.0) * 0.4;
  float fine_ = wave_(vOwn.xy * 31.0 + vOwn.z * 23.0);
  float dull = smoothstep(0.42, 0.66, patch_ + 0.18 * (fine_ - 0.5));
  float green_ = smoothstep(0.66, 0.78, patch_ + 0.2 * (fine_ - 0.5));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.085, 0.030), dull * 0.85);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.22, 0.17), green_ * 0.8);
  metalnessFactor = mix(0.95, 0.35, max(green_, dull * 0.5));
  roughnessFactor = clamp(0.24 + 0.34 * dull + 0.3 * green_ + 0.12 * (fine_ - 0.5), 0.05, 1.0);
}`,
  {},
  groundNoise,
);
