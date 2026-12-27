// The burnt lens. The flames are the same solved ones the rest of the game burns with, thrown at the glass one after another and spreading out
// over it from where they hit; the char is one picture (`char.json`: how the light catches it, the order it burns in, where its cracks are).
export const scorchVertex = `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export const scorchFragment = `
varying vec2 vAt;
uniform sampler2D film;
uniform sampler2D charred;
uniform float aspect;
uniform float seconds;
uniform vec2 hit;
uniform float fire;
uniform float burnt;
uniform float cleared;
uniform float heat;
uniform float haze;
uniform float left;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
vec4 filmAt(vec2 uv, float moment) {
  float a = floor(moment);
  vec2 at = vec2(uv.x, 1.0 - uv.y) * 0.96 + 0.02;
  vec2 one = vec2(mod(a, 8.0), floor(mod(a, 64.0) / 8.0));
  return textureLod(film, (one + at) / 8.0, 0.0);
}
// One flame hitting the glass and running out over it, its tip away from where it hit.
vec2 lickOf(vec2 p, float n) {
  float beat = seconds * 1.9 + n * 0.137;
  float t = fract(beat);
  float turn = (n + 11.0 * hash(vec2(n, floor(beat)))) * 2.399;
  vec2 out2 = vec2(cos(turn), sin(turn));
  float size = 0.9 + 1.9 * t;
  vec2 q = p - out2 * (0.75 * t - 0.12);
  vec2 uv = vec2(dot(q, vec2(-out2.y, out2.x)), dot(q, out2)) / size + vec2(0.5, 0.09);
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec2(0.0);
  vec4 f = filmAt(uv, fract(n * 0.37 + t * 0.8) * 64.0);
  float on = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.72, 1.0, t));
  return vec2(f.a * (0.62 * f.b + (0.52 + 0.2 * f.r) * (1.0 - 0.75 * uv.y)), f.a) * on;
}
// Cinders stuck to the glass or drifting up it: each glows, breathes, and goes out in its own time.
float cinders(vec2 p, float scale, float rise, float n) {
  vec2 g = p * scale + vec2(0.35 * sin(seconds * 0.9 + n), -seconds * rise);
  vec2 cell = floor(g);
  float r = hash(cell + n);
  vec2 at = vec2(hash(cell + n + 3.1), hash(cell + n + 7.7)) * 0.6 + 0.2;
  float size = 0.05 + 0.09 * hash(cell + n + 5.3);
  float d = length((fract(g) - at) * vec2(1.0, 0.8 + 0.4 * r));
  float lives = step(1.0 - 0.62 * heat, r) * (0.55 + 0.45 * sin(seconds * (5.0 + 9.0 * r) + r * 40.0));
  return lives * (exp(-d * d / (size * size * 0.35)) + 0.25 * exp(-d / (size * 1.6)));
}
void main() {
  vec2 p = vec2(vAt.x * aspect, vAt.y);
  vec2 from = p - vec2(hit.x * aspect, hit.y);
  float corner = length(vec2(aspect, 1.0));
  float far = length(from) / corner;
  vec4 tile = texture2D(charred, p * 0.46 + 0.5);
  float fine = texture2D(charred, p * 1.7 + 0.21).g;
  float order = tile.g * 0.78 + fine * 0.22;
  // It catches where the flame hits and creeps out from there; it clears from the middle too, and hangs on longest round the edges.
  float catches = order * 0.5 + far * 0.62;
  float clears = order * 0.46 + far * 0.72;
  float on = smoothstep(catches - 0.03, catches + 0.03, burnt);
  float off = smoothstep(clears - 0.012, clears + 0.012, cleared);
  float cover = on * (1.0 - off);
  // Beyond the char, smoke-stained glass.
  float stain = smoothstep(catches - 0.34, catches, burnt) * (1.0 - smoothstep(clears - 0.02, clears + 0.42, cleared));
  float rim = on * (1.0 - smoothstep(0.0, 0.075, abs(clears - cleared - 0.02))) * step(0.001, cleared);
  float creeping = (1.0 - smoothstep(0.0, 0.05, abs(catches - burnt))) * step(burnt, 1.2);
  float breath = 0.72 + 0.28 * sin(seconds * 3.1 + order * 14.0);
  vec3 coal = vec3(0.050, 0.044, 0.041) * tile.r * tile.r + vec3(0.0016, 0.0014, 0.0014);
  // Fire still in the cracks, and all through whatever is about to go.
  float crack = pow(max(tile.b, 0.0), 4.0) * smoothstep(0.1, 0.95, heat + 0.7 * (tile.g - 0.5) + 0.35 * (fine - 0.5));
  float live = crack * breath + rim * (0.5 + 0.7 * fine) * (0.12 + 1.1 * heat) + creeping * 0.8;
  vec3 ember = vec3(0.62, 0.085, 0.006) * live + vec3(0.55, 0.27, 0.05) * live * live;
  ember += vec3(0.16, 0.017, 0.002) * smoothstep(0.35, 1.0, heat) * tile.r * 0.35 * smoothstep(0.5, 0.95, fine + heat * 0.2);
  vec3 colour = coal * cover + ember * max(cover, 0.7 * creeping * (1.0 - off));
  float alpha = max(cover * 0.985, stain * (0.34 + 0.4 * fine));
  // The flames.
  vec2 hot = vec2(0.0);
  if (fire > 0.002) {
    vec2 bent = from + (vec2(fine, tile.g) - 0.5) * 0.16;
    for (int k = 0; k < 9; k += 1) {
      vec2 one = lickOf(bent, float(k));
      hot = vec2(max(hot.x, one.x) + 0.22 * min(hot.x, one.x), hot.y + (1.0 - hot.y) * one.y);
    }
    float core = exp(-dot(from, from) * 5.0);
    hot.x = min(1.2, hot.x + core * 0.4) * fire;
    vec3 flame = vec3(0.42, 0.045, 0.004) * smoothstep(0.02, 0.22, hot.x);
    flame += vec3(0.62, 0.20, 0.022) * smoothstep(0.16, 0.58, hot.x);
    flame += vec3(0.55, 0.42, 0.16) * smoothstep(0.52, 1.05, hot.x);
    flame += vec3(0.05, 0.007, 0.001) * hot.y * fire;
    float full = clamp(fire * (0.4 * hot.y + smoothstep(0.03, 0.3, hot.x)), 0.0, 0.96);
    colour = colour * (1.0 - full) + flame;
    alpha = alpha + (1.0 - alpha) * full;
  }
  // Smoke curling off it.
  if (haze > 0.004) {
    vec2 s = p * 0.62 + vec2(0.05 * sin(p.y * 3.0 + seconds), -seconds * 0.13);
    float a = texture2D(charred, s * 0.55).g;
    float b = texture2D(charred, s * 0.93 + vec2(0.4, -seconds * 0.05)).g;
    float wisp = smoothstep(0.42, 0.95, a * 0.6 + b * 0.55) * haze * (0.35 + 0.65 * far);
    colour = colour * (1.0 - wisp) + vec3(0.030, 0.027, 0.026) * wisp;
    alpha = alpha + (1.0 - alpha) * wisp;
  }
  float specks = cinders(p, 5.5, 0.16, 1.0) + 0.8 * cinders(p, 9.0, 0.42, 4.0) + 0.6 * cinders(p, 15.0, 0.9, 9.0);
  specks *= smoothstep(0.02, 0.2, heat);
  colour += (vec3(0.75, 0.13, 0.012) * specks + vec3(0.55, 0.30, 0.07) * specks * specks) * left;
  colour *= left;
  alpha *= left;
  if (alpha < 0.002 && specks < 0.002) discard;
  gl_FragColor = vec4(colour, alpha);
}`;
