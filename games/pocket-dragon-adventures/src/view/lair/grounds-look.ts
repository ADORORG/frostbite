// The crust outside Defu's Lair: what it is made of is in its pictures; here the acid under it comes and goes in its cracks, and the same
// picture, laid again much larger, lightens and darkens it so that it never shows its squares.
export const ground = `
{
  vec2 p = vOwn.xz;
  float big = wave_(p * 0.11) * 0.6 + wave_(p * 0.33 + 4.0) * 0.4;
  float other = dot(texture2D(map, p * 0.043 + 0.37).rgb, vec3(0.5, 0.3, 0.2));
  diffuseColor.rgb *= (0.45 + 0.75 * big) * (0.62 + 3.2 * other);
  float alive = smoothstep(0.40, 0.80, wave_(p * 0.16 + vec2(0.0, treasureTime * 0.05)));
  float churn = 0.7 + 0.3 * sin(treasureTime * 1.4 + p.x * 1.3) * sin(treasureTime * 0.9 + p.y);
  totalEmissiveRadiance *= vec3(0.34, 1.0, 0.10) * alive * churn * 1.25;
  roughnessFactor = clamp(roughnessFactor * (0.75 + 0.5 * big), 0.08, 1.0);
}`;
