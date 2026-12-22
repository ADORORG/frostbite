// The ground outside Defu's Lair: black and cracked into plates, and acid glowing in some of the cracks, coming and going.
export const ground = `
{
  vec2 p = vOwn.xz;
  float big = wave_(p * 0.35) * 0.6 + wave_(p * 0.9 + 4.0) * 0.4;
  vec2 cell = floor(p * 0.55);
  float near1 = 9.0; float near2 = 9.0;
  for (int i = -1; i <= 1; i += 1) for (int j = -1; j <= 1; j += 1) {
    vec2 c = cell + vec2(float(i), float(j));
    vec2 at = c + vec2(bit_(c), bit_(c + 7.0));
    float d = length(p * 0.55 - at);
    if (d < near1) { near2 = near1; near1 = d; } else if (d < near2) near2 = d;
  }
  float crack = 1.0 - smoothstep(0.0, 0.055 + 0.04 * big, near2 - near1);
  float grit = wave_(p * 9.0) * 0.6 + wave_(p * 27.0) * 0.4;
  diffuseColor.rgb = mix(vec3(0.045, 0.040, 0.070), vec3(0.135, 0.120, 0.170), big * 0.6 + grit * 0.4) * (1.0 - 0.7 * crack);
  float alive = smoothstep(0.42, 0.75, wave_(p * 0.18 + vec2(0.0, treasureTime * 0.05)));
  totalEmissiveRadiance += vec3(0.30, 1.0, 0.14) * crack * alive * (0.55 + 0.3 * sin(treasureTime * 1.4 + p.x));
  roughnessFactor = 0.85 - 0.3 * grit;
}`;
