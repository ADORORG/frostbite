// How the flat things on the road look (a boost pad's running arrows, a pool of acid, a puddle, a sheet of ice), as the pieces of shader
// `dressed` puts into a plain material.
export const pad = `
  vec2 p = vOwn.xz;
  float v = fract(p.y * 0.85 + abs(p.x) * 0.75 - treasureTime * 2.6);
  float arrow = smoothstep(0.30, 0.38, v) * (1.0 - smoothstep(0.62, 0.70, v));
  float edge = smoothstep(0.86, 0.94, max(abs(p.x) / 1.1, abs(p.y) / 1.5));
  diffuseColor.rgb *= 0.45;
  arrow *= step(0.02, vOwn.y); edge *= step(0.02, vOwn.y);
  totalEmissiveRadiance += vec3(0.12, 1.0, 0.78) * (arrow * 1.4 + edge * 0.9);`;
export const slime = `
  float roll_ = wave_(vOwn.xz * 3.0 + treasureTime * 0.4) * 0.6 + wave_(vOwn.xz * 8.0 - treasureTime * 0.6) * 0.4;
  float away = length(vOwn.xz) / 1.15;
  float rag = away + 0.22 * (wave_(vOwn.xz * 2.2 + vSeed * 40.0) - 0.5);
  if (rag > 0.92) discard;
  totalEmissiveRadiance += mix(vec3(0.06, 0.4, 0.02), vec3(0.62, 1.0, 0.2), smoothstep(0.3, 0.8, roll_)) * 0.85;`;
export const water = `
  float rag = length(vOwn.xz * vec2(1.0, 0.72)) / 1.3 + 0.3 * (wave_(vOwn.xz * 1.6 + vSeed * 40.0) - 0.5);
  if (rag > 0.9) discard;
  float ring_ = sin(length(vOwn.xz - vec2(sin(vSeed * 30.0), cos(vSeed * 21.0)) * 0.6) * 26.0 - treasureTime * 9.0);
  diffuseColor.rgb = vec3(0.03, 0.045, 0.06) + 0.02 * ring_;
  roughnessFactor = 0.04;
  totalEmissiveRadiance += vec3(0.30, 0.40, 0.55) * (0.10 + 0.05 * ring_) * smoothstep(0.9, 0.6, rag);`;
export const glass = `
  float rag = length(vOwn.xz * vec2(1.0, 0.7)) / 1.3 + 0.26 * (wave_(vOwn.xz * 1.9 + vSeed * 40.0) - 0.5);
  if (rag > 0.92) discard;
  float crack_ = 1.0 - smoothstep(0.0, 0.05, abs(wave_(vOwn.xz * 2.6 + vSeed * 9.0) - 0.5));
  diffuseColor.rgb = mix(vec3(0.32, 0.50, 0.66), vec3(0.86, 0.95, 1.0), crack_ * 0.8 + 0.3 * wave_(vOwn.xz * 9.0));
  roughnessFactor = 0.05 + 0.4 * crack_;
  totalEmissiveRadiance += vec3(0.25, 0.55, 0.85) * (0.10 + 0.20 * crack_);`;
