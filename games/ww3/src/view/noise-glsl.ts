// Put before and first in the main of a surface that is lit: whatever comes right up to the camera thins out, and so does whatever stands
// between it and the player (`uPlayer`, where they are seen from the camera), so no post or bough is ever in front of them.
export const thinningHead = "uniform vec3 uPlayer;";
export const thinning = `
  float apart_ = 1.0 / max(gl_FragCoord.w, 1e-6);
  float along_ = dot(vViewPosition, uPlayer) / max(dot(uPlayer, uPlayer), 1e-4);
  float aside_ = length(vViewPosition - uPlayer * along_);
  float stays_ = min((apart_ - 1.1) / 1.3, along_ > 0.0 && along_ < 0.9 ? 0.12 + smoothstep(0.7, 1.3, aside_) : 1.0);
  if (stays_ < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > stays_) discard;
`;

// The noise every painted surface outdoors is made with, in the shading language.
export const noiseGlsl = /* glsl */ `
float rnd(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noiseOf(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(rnd(i), rnd(i + vec2(1.0, 0.0)), f.x), mix(rnd(i + vec2(0.0, 1.0)), rnd(i + vec2(1.0, 1.0)), f.x), f.y);
}
float cloudy(vec2 p) {
  return noiseOf(p) * 0.55 + noiseOf(p * 2.03 + 7.1) * 0.28 + noiseOf(p * 4.1 + 3.7) * 0.17;
}
// How near a line repeated every so far, drawn so wide, with an edge as soft as the pixel is big.
float lineAt(float x, float every, float wide) {
  float d = abs(fract(x / every + 0.5) - 0.5) * every;
  float w = fwidth(x) * 0.75 + 0.002;
  return (1.0 - smoothstep(wide * 0.5 - w, wide * 0.5 + w, d)) * clamp(every * 0.35 / w, 0.0, 1.0);
}
float band(float x, float at, float wide) {
  float w = fwidth(x) * 0.75 + 0.002;
  return 1.0 - smoothstep(wide * 0.5 - w, wide * 0.5 + w, abs(x - at));
}
float under(float x, float edge) {
  float w = fwidth(x) * 0.75 + 0.002;
  return 1.0 - smoothstep(edge - w, edge + w, x);
}
`;
