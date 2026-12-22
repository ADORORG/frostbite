import { MeshStandardMaterial } from "three";

import { dressed } from "../treasures/looks.ts";
import { groundNoise } from "./build.ts";

// The rocket's paint: plates with seams and rivets, weathered and streaked, burnt black toward the engine; a harlequin's diamonds for its
// tank, a barber's stripes for its nose, and brass.
const plating = (paint: string): string => `
{
  float y = vOwn.y;
  float a = atan(vOwn.z, vOwn.x);
  float r = length(vOwn.xz);
  float around_ = a * 2.55;
  // Plates, their seams and the rivets along them.
  vec2 cell = vec2(around_ / 1.335, y / 1.15);
  cell.x += 0.5 * mod(floor(cell.y), 2.0);
  vec2 f = fract(cell);
  float seam = 1.0 - smoothstep(0.0, 0.018, min(min(f.x, 1.0 - f.x) * 1.335, min(f.y, 1.0 - f.y) * 1.15));
  vec2 stud = vec2(fract(f.x * 9.0) - 0.5, (min(f.y, 1.0 - f.y) - 0.07) * 14.0);
  float rivet = 1.0 - smoothstep(0.16, 0.26, length(stud));
  float grime = wave_(vec2(a * 3.0, y * 0.55)) * 0.6 + wave_(vec2(a * 14.0, y * 2.2)) * 0.4;
  float drip = smoothstep(0.52, 0.9, wave_(vec2(a * 22.0, y * 0.35 + 3.0))) * smoothstep(0.25, 0.0, f.y);
  vec3 coat;
  ${paint}
  float worn = smoothstep(0.66, 0.82, wave_(vec2(a * 9.0, y * 3.1)) * 0.7 + wave_(vec2(a * 31.0, y * 11.0)) * 0.3);
  coat = mix(coat, vec3(0.42, 0.40, 0.42), worn * 0.7);
  coat *= (0.72 + 0.42 * grime) * (1.0 - 0.7 * seam) * (1.0 - 0.45 * drip);
  coat += rivet * 0.06;
  // Burnt black toward the engine.
  coat *= mix(1.0, 0.12, smoothstep(5.2, 1.4, y));
  diffuseColor.rgb = coat;
  roughnessFactor = 0.30 + 0.35 * grime + 0.2 * seam;
  metalnessFactor = 0.25 + 0.6 * worn;
}`;
export const harlequin = `
  vec2 d = vec2(a / 6.28318 * 12.0, (y - 1.0) / 1.95);
  vec2 e = vec2(d.x + d.y, d.x - d.y);
  float one_ = mod(floor(e.x) + floor(e.y), 2.0);
  float two_ = step(0.5, bit_(vec2(mod(floor(e.x), 12.0), floor(e.y) + 40.0)));
  coat = one_ < 0.5 ? vec3(0.88, 0.76, 0.58) : mix(vec3(0.80, 0.16, 0.045), vec3(0.055, 0.045, 0.085), two_);`;
export const stripes = `
  float turn_ = fract(a / 6.28318 * 3.0 + y * 0.42);
  coat = mix(vec3(0.90, 0.85, 0.80), vec3(0.78, 0.035, 0.06), smoothstep(0.48, 0.52, turn_) * (1.0 - smoothstep(0.98, 1.0, turn_)));
  coat = mix(coat, vec3(0.95, 0.62, 0.16), smoothstep(28.2, 28.4, y));`;

export const painted = (paint: string): MeshStandardMaterial =>
  dressed(
    new MeshStandardMaterial({ metalness: 0.3, roughness: 0.45 }),
    plating(paint),
    {},
    groundNoise,
  );
export const brass = new MeshStandardMaterial({
  color: "#d79a3c",
  emissive: "#3a2006",
  metalness: 0.95,
  roughness: 0.28,
});
