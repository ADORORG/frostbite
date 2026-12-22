// The canyon road's own shaders: what the weather has done to each stretch of it, the paving with its worn paint, and the walls of layered
// rock.
export const noises = `
float bit_(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
float wave_(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bit_(i), bit_(i + vec2(1.0, 0.0)), f.x), mix(bit_(i + vec2(0.0, 1.0)), bit_(i + vec2(1.0, 1.0)), f.x), f.y); }
uniform vec4 zoneA[6];
// How wet, how icy, how white and how strewn a place is, by how far along it lies.
vec4 lies_(float s) {
  vec4 all_ = vec4(0.0);
  for (int k = 0; k < 6; k += 1) {
    float from = zoneStart[k]; float to = k < 5 ? zoneStart[k + 1] : 9000.0;
    float in_ = smoothstep(from - 20.0, from + 20.0, s) * (1.0 - smoothstep(to - 20.0, to + 20.0, s));
    all_ += zoneA[k] * in_;
  }
  return all_;
}`;

// \`vColor.r\` is how far along (thousands of metres), \`vColor.g\` how far across (from the middle, tens of metres, half being the middle).
export const paving = `
{
  float s = vColor.r * 2000.0;
  float a = (vColor.g - 0.5) * 40.0;
  vec4 w = lies_(s);
  vec2 p = vec2(a, s);
  float grit = wave_(p * 9.0) * 0.5 + wave_(p * 27.0) * 0.5;
  float patch_ = smoothstep(0.56, 0.62, wave_(p * vec2(0.45, 0.16) + 7.0));
  float crackle = abs(wave_(p * 1.5) - 0.5) + 0.6 * abs(wave_(p * 4.3 + 3.0) - 0.5);
  float crack = 1.0 - smoothstep(0.012, 0.05, crackle);
  vec3 tar = mix(vec3(0.050, 0.048, 0.050), vec3(0.105, 0.098, 0.094), grit) * (1.0 - 0.45 * patch_);
  tar = mix(tar, vec3(0.012), crack * 0.8);
  float edge = abs(a);
  // Paint, worn: a broken yellow line down the middle and a white one along each edge.
  float worn = smoothstep(0.30, 0.55, wave_(p * 5.0) * 0.7 + wave_(p * 19.0) * 0.3);
  float middle = (1.0 - smoothstep(0.07, 0.09, edge)) * step(fract(s / 9.0), 0.52);
  float side = 1.0 - smoothstep(0.055, 0.075, abs(edge - 3.95));
  tar = mix(tar, vec3(0.85, 0.52, 0.06), middle * worn);
  tar = mix(tar, vec3(0.62, 0.60, 0.55), side * worn);
  // The rumble strip, red and white, and past it the dirt.
  float strip = smoothstep(4.26, 4.32, edge) * (1.0 - smoothstep(4.86, 4.92, edge));
  tar = mix(tar, mix(vec3(0.50, 0.05, 0.035), vec3(0.58, 0.55, 0.50), step(0.5, fract(s / 2.4))) * (0.6 + 0.5 * grit), strip * (0.55 + 0.45 * worn));
  float dirt = smoothstep(4.8, 5.3, edge + 0.7 * (wave_(p * 1.1) - 0.5));
  vec3 earth = mix(vec3(0.17, 0.075, 0.040), vec3(0.34, 0.17, 0.095), grit * 0.6 + wave_(p * 0.7) * 0.4);
  float blown = smoothstep(0.62, 0.86, wave_(p * vec2(0.30, 0.09)) + 0.05 * edge) * (1.0 - w.x) * 0.75;
  vec3 ground = mix(tar, earth, max(dirt, blown));
  // Rain: darker, and it shines; ruts of water.
  float pool = smoothstep(0.50, 0.66, wave_(p * vec2(0.55, 0.16) + 3.0));
  ground *= 1.0 - 0.45 * w.x;
  roughnessFactor = mix(0.92 - 0.15 * grit, mix(0.34, 0.06, pool), w.x);
  // Sleet: a skin of ice, grey and glassy.
  float glaze = w.y * (0.55 + 0.45 * pool);
  ground = mix(ground, vec3(0.30, 0.37, 0.44) * (0.7 + 0.5 * grit), glaze * 0.55);
  roughnessFactor = mix(roughnessFactor, 0.09 + 0.12 * grit, glaze);
  // Snow: deep at the sides, worn thin where wheels go.
  float ruts = min(abs(edge - 1.0), abs(edge - 2.6));
  float white_ = w.z * smoothstep(0.25, 0.60, 0.62 + 0.30 * wave_(p * 0.6) + 0.10 * edge - 0.42 * (1.0 - smoothstep(0.10, 0.42, ruts)));
  ground = mix(ground, mix(vec3(0.62, 0.68, 0.80), vec3(0.90, 0.93, 1.0), grit * 0.5 + 0.5 * wave_(p * 2.0)), white_);
  roughnessFactor = mix(roughnessFactor, 0.86, white_);
  // Hail: stones of ice lying about.
  vec2 cell = floor(p * 5.2); vec2 off = fract(p * 5.2) - 0.5 - 0.6 * (vec2(bit_(cell), bit_(cell + 5.0)) - 0.5);
  float big = 0.07 + 0.13 * bit_(cell + 3.0);
  float heap = smoothstep(0.35, 0.75, wave_(p * vec2(0.8, 0.35)) + 0.06 * edge);
  float stone = w.w * step(0.75 - 0.5 * heap, bit_(cell + 9.0)) * (1.0 - smoothstep(big * 0.75, big, length(off)));
  // Each has a lit side and one in shade.
  ground = mix(ground, mix(vec3(0.34, 0.42, 0.54), vec3(0.86, 0.92, 1.0), smoothstep(-big, big, off.y * 0.8 - off.x * 0.5)), stone);
  ground *= 1.0 - 0.35 * w.w * (1.0 - stone) * (1.0 - smoothstep(big, big + 0.12, length(off + vec2(0.03, -0.05)))) * step(0.75 - 0.5 * heap, bit_(cell + 9.0));
  roughnessFactor = mix(roughnessFactor, 0.2, stone);
  totalEmissiveRadiance += vec3(0.35, 0.42, 0.55) * (white_ * 0.05 + stone * 0.10);
  diffuseColor.rgb = ground;
}`;
export const cliff = `
{
  float s = vColor.r * 2000.0;
  float up = vColor.b * 40.0;
  vec4 w = lies_(s);
  vec3 q = vOwn;
  float bend_ = 1.3 * wave_(vec2(s * 0.05, up * 0.1)) + 0.4 * wave_(vec2(s * 0.3, up));
  float layer = fract((up + bend_) * 0.62);
  float band = wave_(vec2(floor((up + bend_) * 0.62) * 3.7, 1.0));
  float grit = wave_(vec2(s * 3.0, up * 3.0)) * 0.55 + wave_(vec2(s * 11.0, up * 11.0)) * 0.45;
  vec3 rock = mix(vec3(0.20, 0.065, 0.038), vec3(0.50, 0.235, 0.130), band) * (0.55 + 0.75 * grit);
  rock *= 0.55 + 0.45 * smoothstep(0.0, 0.16, layer);
  rock *= 1.0 - 0.45 * w.x;
  roughnessFactor = mix(0.95, 0.5, w.x);
  float ledge = smoothstep(0.35, 0.75, normalize(normal).y * 0.0 + smoothstep(0.80, 0.98, layer) + 0.55 * wave_(vec2(s * 0.8, up * 1.7)));
  rock = mix(rock, vec3(0.80, 0.85, 0.95), clamp(w.z * ledge + w.y * ledge * 0.5, 0.0, 1.0));
  diffuseColor.rgb = rock;
  totalEmissiveRadiance += rock * 0.05;
}`;
