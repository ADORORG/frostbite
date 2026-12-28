// The front of Defu's Lair: a hoard of ancient gems, set edge to edge over the whole of it like the cover of some old king's book. Each is cut
// as a brilliant: a table in the middle, a ring of star facets leaning out from it and a ring of smaller ones outside those, no two gems the
// same size or turned the same way; between them runs a thread of worn gold. Every facet is a shade of its own and takes the light its own
// way; what lies deep in the stone shows through it, split into its colours, and moves as the eye does; the oldest are dull with dust, and a
// glint jumps from one facet to the next.
export const ancient = `
{
  vec3 cut_ = normalize(cross(dFdx(vOwn), dFdy(vOwn)));
  vec3 key_ = floor(cut_ * 9.0 + 0.5);
  vec3 toEye = normalize(vViewPosition);
  vec3 face_ = normalize(normal);
  // Two ways along this face, in the model's own space and as the eye has them.
  vec3 t1 = normalize(cross(cut_, abs(cut_.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 t2 = cross(cut_, t1);
  vec3 ox = dFdx(vOwn), oy = dFdy(vOwn), px = -dFdx(vViewPosition), py = -dFdy(vViewPosition);
  float xx = dot(ox, ox), xy = dot(ox, oy), yy = dot(oy, oy), det = max(1e-12, xx * yy - xy * xy);
  vec2 a1 = vec2(dot(t1, ox), dot(t1, oy)), a2 = vec2(dot(t2, ox), dot(t2, oy));
  vec3 v1 = normalize((a1.x * yy - a1.y * xy) / det * px + (a1.y * xx - a1.x * xy) / det * py + 1e-6);
  vec3 v2 = normalize((a2.x * yy - a2.y * xy) / det * px + (a2.y * xx - a2.x * xy) / det * py + 1e-6);
  // Which gem this is of all those set in the face, how far out from its middle, and how near its edge.
  vec2 at_ = vec2(dot(vOwn, t1), dot(vOwn, t2)) * 0.92 + key_.xy * 3.7 + key_.z * 1.9;
  vec2 cell = floor(at_);
  float near1 = 9.0, near2 = 9.0; vec2 middle = vec2(0.0), who = vec2(0.0), other = vec2(0.0);
  for (int j = -1; j <= 1; j += 1) for (int i = -1; i <= 1; i += 1) {
    vec2 c = cell + vec2(float(i), float(j));
    vec2 m = c + 0.5 + 0.36 * (vec2(speck(vec3(c, 1.0)), speck(vec3(c, 2.0))) * 2.0 - 1.0);
    float d = length(at_ - m);
    if (d < near1) { near2 = near1; other = middle; near1 = d; middle = m; who = c; }
    else if (d < near2) { near2 = d; other = m; }
  }
  vec2 from_ = at_ - middle;
  float border = dot(0.5 * (middle + other) - at_, normalize(other - middle + 1e-5));
  float out_1 = near1 / max(1e-4, near1 + max(0.0, border));
  float gemOwn = speck(vec3(who, 3.0));
  float around = atan(from_.y, from_.x) / 6.28318 + gemOwn;
  // The table, the star facets round it, and the girdle's, each set between two of the last.
  float flat_ = out_1 * cos((fract(around * 8.0) - 0.5) * 0.7854);
  float ring_ = flat_ < 0.37 ? 0.0 : out_1 < 0.40 + 0.28 * (1.0 - abs(fract(around * 8.0) - 0.5) * 1.1) ? 1.0 : 2.0;
  float sides = ring_ < 0.5 ? 1.0 : 8.0;
  float slot = floor(around * 8.0 + (ring_ > 1.5 ? 0.5 : 0.0));
  float toward = ((ring_ > 1.5 ? slot : slot + 0.5) / 8.0 - gemOwn) * 6.28318;
  float steep = ring_ < 0.5 ? 0.0 : ring_ < 1.5 ? 0.42 : 0.80;
  vec2 tip_ = vec2(cos(toward), sin(toward)) * steep + (vec2(speck(vec3(who, 5.0)), speck(vec3(who, 6.0))) - 0.5) * 0.36;
  face_ = normalize(face_ + v1 * tip_.x + v2 * tip_.y);
  float own_ = speck(vec3(who + key_.xy, ring_ * 9.0 + (sides > 1.5 ? mod(slot, 8.0) : 0.0) + key_.z));
  float two_ = speck(key_ + vec3(who, 17.0));
  float wide_ = fwidth(at_.x) + fwidth(at_.y);
  // The gold between them; and the ridges between the facets of one gem, which catch the light.
  float gold_ = (1.0 - smoothstep(0.020, 0.032 + wide_, border)) * (0.35 + 0.65 * smoothstep(0.25, 0.55, flake(vOwn * 3.0)));
  float ridge = (1.0 - smoothstep(0.0, 0.010 + wide_ * 0.7, abs(flat_ - 0.37))) * 0.5
    + (ring_ > 0.5 ? (1.0 - smoothstep(0.0, 0.02 + wide_ * 0.9, abs(fract(around * 8.0 + (ring_ > 1.5 ? 0.5 : 0.0)) - 0.5) < 0.5 ? min(fract(around * 8.0 + (ring_ > 1.5 ? 0.5 : 0.0)), 1.0 - fract(around * 8.0 + (ring_ > 1.5 ? 0.5 : 0.0))) * near1 : 1.0)) * 0.6 : 0.0);
  float lean = 1.0 - clamp(dot(face_, toEye), 0.0, 1.0);
  // Gems of many kinds, side by side.
  vec3 kind = vColor.rgb;
  kind = mix(kind, kind.brg, step(0.70, gemOwn));
  kind = mix(kind, kind.gbr * 0.9, step(0.86, gemOwn));
  vec3 body = kind * (0.45 + 1.25 * own_) * (0.8 + 0.5 * speck(vec3(who, 8.0)));
  vec3 deep = vec3(0.0);
  float glint = 0.0;
  for (int k = 0; k < 3; k += 1) {
    vec3 way = refract(-toEye, face_, 0.42 + 0.022 * float(k));
    vec3 back = normalize(floor(way * 3.4 + own_ * 9.0) + 0.5 + 0.3 * way);
    vec3 out_ = reflect(way, back);
    float seen = pow(max(0.5 + 0.5 * sin(dot(out_, vec3(5.1, 7.3, 4.2)) + dot(vOwn, vec3(0.42, 0.31, 0.55)) + own_ * 6.0), 0.0), 2.6);
    deep[k] = seen; glint = max(glint, seen);
  }
  vec3 in_ = vOwn - toEye * 0.55;
  float veil = flake(in_ * 1.4) * 0.6 + flake(in_ * 3.7) * 0.4;
  float old = smoothstep(0.62, 0.86, flake(vOwn * 0.8) * 0.5 + flake(vOwn * 5.0) * 0.26 + 0.20 * cut_.y + 0.22 * speck(vec3(who, 4.0)));
  float spark = pow(max(0.0, sin(dot(face_, vec3(17.0, 23.0, 11.0)) + dot(toEye, vec3(9.0, 13.0, 7.0)) * 2.0 + own_ * 40.0 + treasureTime * 0.7)), 22.0);
  vec3 lit = body * (0.14 + 1.05 * mix(deep, vec3(glint), 0.45) * (0.5 + 0.8 * veil)) + body * pow(max(lean, 0.0), 2.6) * 1.2;
  lit += vec3(1.0, 0.94, 1.0) * spark * 0.8 * (1.0 - old) + (kind * 1.6 + 0.10) * ridge * (0.25 + 0.6 * glint);
  lit += vColor.rgb * vColor.a * 2.4;
  vec3 leaf_ = vec3(1.0, 0.62, 0.20) * (0.55 + 0.6 * flake(vOwn * 9.0));
  lit = mix(lit * (1.0 - 0.72 * old), leaf_ * 0.20, gold_);
  totalEmissiveRadiance += lit;
  diffuseColor.rgb = mix(mix(body * 0.55, vec3(0.115, 0.105, 0.135) * (0.7 + 0.6 * flake(vOwn * 17.0)), 0.8 * old), leaf_ * 0.75, gold_);
  diffuseColor.a = 1.0;
  roughnessFactor = mix(mix(0.07 + 0.16 * two_, 0.78, old), 0.34, gold_);
  metalnessFactor = 0.85 * gold_;
  normal = normalize(mix(face_, normalize(normal), gold_));
}`;
