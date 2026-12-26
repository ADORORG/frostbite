// The garden's ground and the cloud it floats on, drawn in the shader: grass with stars in it grown over cracked flagstones.
export const turf = `
{
  vec2 p = vOwn.xz;
  vec2 q = p / 1.35; q.x += 0.5 * mod(floor(q.y), 2.0);
  vec2 f = abs(fract(q) - 0.5);
  float joint = smoothstep(0.40, 0.47, max(f.x, f.y) + 0.05 * (wave_(p * 5.0) - 0.5));
  float moss = smoothstep(0.30, 0.62, wave_(p * 0.55) * 0.65 + wave_(p * 2.3) * 0.35 + joint * 0.35);
  float fine = wave_(p * 11.0) * 0.6 + wave_(p * 31.0) * 0.4;
  vec3 flag = mix(vec3(0.16, 0.17, 0.24), vec3(0.34, 0.34, 0.42), fine) * (0.75 + 0.35 * bit_(floor(q)));
  vec3 grass = mix(vec3(0.030, 0.090, 0.070), vec3(0.10, 0.25, 0.12), fine);
  diffuseColor.rgb = mix(flag * (1.0 - 0.7 * joint), grass, moss);
  roughnessFactor = mix(0.6, 0.95, moss);
  vec2 s = floor(p * 5.0);
  float star_ = step(0.985, bit_(s)) * moss * smoothstep(0.35, 0.05, length(fract(p * 5.0) - 0.5));
  totalEmissiveRadiance += vec3(0.65, 0.85, 1.0) * star_ * (0.7 + 0.6 * sin(treasureTime * 2.0 + bit_(s) * 40.0));
}`;
// The cloud it floats on: bright where the moon catches it, thin at the edges, drifting.
export const cloud = `
{
  vec2 p = vOwn.xz * 0.055;
  p += 0.35 * vec2(wave_(p * 1.7 + treasureTime * 0.012), wave_(p * 1.7 + 9.0 - treasureTime * 0.010));
  float puff = wave_(p + treasureTime * 0.015) * 0.5 + wave_(p * 2.6 - treasureTime * 0.02) * 0.3 + wave_(p * 6.1) * 0.2;
  float high = wave_((p + vec2(0.03, 0.05)) * 2.6 - treasureTime * 0.02) * 0.6 + wave_((p + vec2(0.02, 0.04)) * 6.1) * 0.4;
  float litUp = clamp((puff - high) * 2.4 + 0.5, 0.0, 1.0);
  diffuseColor.rgb = vec3(0.0);
  totalEmissiveRadiance = mix(vec3(0.045, 0.050, 0.13), vec3(0.36, 0.40, 0.66), smoothstep(0.30, 0.78, puff) * (0.35 + 0.65 * litUp));
  // Its far edge goes away into the haze of the sky.
  diffuseColor.a = 1.0 - smoothstep(52.0, 104.0, length(vOwn.xz) + 9.0 * puff);
  roughnessFactor = 1.0;
}`;
