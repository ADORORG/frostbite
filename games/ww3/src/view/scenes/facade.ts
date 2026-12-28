import { DoubleSide, MeshStandardMaterial } from "three";

import { outside } from "../daylight.ts";
import { noiseGlsl } from "../noise-glsl.ts";

// The paint on every building in town (`walls.ts` says where along a wall each point is): curtain walls of glass, brick with sash windows,
// the Strip's bands of colour, clapboard houses, the Undercity's works, barns, and shop fronts with their awnings. Behind each window is
// a room with a floor, a ceiling and a back wall, that slides past as you walk by; as it gets dark more and more of them are lit.

const paint = /* glsl */ `
${noiseGlsl}
uniform float uNight; uniform float uTime; uniform vec3 uHigh; uniform vec3 uLow;
varying vec4 vWall; varying vec3 vTint; varying vec2 vExtent; varying vec3 vSeen;
struct Front { vec3 colour; vec3 lit; float rough; float metal; };

// What is seen through a window: into a room so wide, high and deep, from an eye coming at it along \`way\` (along the wall, up, in).
vec3 roomIn(vec2 at, vec2 size, float deep, vec3 way, float own, out float glow) {
  vec3 d = vec3(way.x, way.y, max(way.z, 0.05));
  vec2 to = vec2(d.x > 0.0 ? (size.x - at.x) / max(d.x, 1e-4) : at.x / max(-d.x, 1e-4), d.y > 0.0 ? (size.y - at.y) / max(d.y, 1e-4) : at.y / max(-d.y, 1e-4));
  float back = deep / d.z;
  float t = min(back, min(to.x, to.y));
  vec3 hit = vec3(at, 0.0) + d * t;
  vec3 wallTint = mix(vec3(0.75, 0.55, 0.36), mix(vec3(0.3, 0.45, 0.6), vec3(0.65, 0.3, 0.35), fract(own * 7.3)), step(0.45, fract(own * 3.1)));
  vec3 colour = wallTint;
  if (t == to.y) colour = d.y > 0.0 ? vec3(0.8, 0.76, 0.68) : vec3(0.24, 0.15, 0.1);
  else if (t == back) {
    // Something against the back wall: shelves, a picture, a plant.
    vec2 q = hit.xy / size;
    float thing = step(0.18, q.x) * step(q.x, 0.55 + own * 0.3) * step(q.y, 0.42 + 0.2 * fract(own * 5.0));
    colour = mix(colour, vec3(0.16, 0.1, 0.09), thing * 0.8);
    colour = mix(colour, vec3(0.9, 0.75, 0.3) * fract(own * 11.0), step(0.6, q.x) * step(q.x, 0.8) * step(0.5, q.y) * step(q.y, 0.75) * 0.6);
  }
  glow = 0.45 + 0.75 * exp(-distance(hit, vec3(size.x * 0.5, size.y * 0.95, deep * 0.5)) * 0.5);
  return colour;
}

Front frontOf(vec3 view3) {
  float u = vWall.x; float v = vWall.y; float own = vWall.w;
  float style = floor(vWall.z + 0.05); float side = floor(fract(vWall.z + 0.05) * 10.0);
  Front f = Front(vTint * (0.9 + 0.2 * noiseOf(vec2(u, v) * 2.0)), vec3(0.0), 0.85, 0.0);
  if (style < 0.5) return f;
  if (style > 8.5) { f.lit = vTint * (0.4 + uNight * own * 2.0); return f; }
  if (style > 7.5) {
    // Shingles.
    float row = floor(v / 0.34);
    float one = rnd(vec2(floor(u / 0.42 + mod(row, 2.0) * 0.5), row));
    f.colour = vTint * (0.7 + 0.5 * one) * (1.0 - 0.45 * lineAt(v, 0.34, 0.05) - 0.25 * lineAt(u + mod(row, 2.0) * 0.21, 0.42, 0.03));
    return f;
  }
  float tallest = vExtent.y;
  vec2 cell; vec4 pane; float deep = 3.2; float often = 0.6;
  // The cell a window repeats in, and the pane in it (left, low, right, high).
  if (style < 1.5) { cell = vec2(1.6, 3.4); pane = vec4(0.05, 0.42, 1.55, 3.32); often = 0.5; }
  else if (style < 2.5) { cell = vec2(2.3, 3.2); pane = vec4(0.62, 0.85, 1.68, 2.6); }
  else if (style < 3.5) { cell = vec2(3.1, 3.3); pane = vec4(0.25, 0.75, 2.85, 2.65); often = 0.75; }
  else if (style < 4.5) { cell = vec2(2.6, 2.9); pane = vec4(0.78, 0.9, 1.82, 2.2); often = 0.7; }
  else if (style < 5.5) { cell = vec2(3.6, 4.6); pane = vec4(0.4, 1.3, 3.2, 3.9); deep = 6.0; often = 0.45; }
  else if (style < 6.5) { cell = vec2(3.4, 40.0); pane = vec4(1.2, 3.1, 2.2, 3.9); often = 0.3; }
  else { cell = vec2(99.0, 4.2); pane = vec4(0.5, 0.55, 98.0, 3.0); deep = 4.5; often = 1.0; }
  float many = max(1.0, floor(vExtent.x / cell.x + 0.2));
  float wide = vExtent.x / many;
  float low = style > 0.5 && style < 3.5 ? 4.2 : 0.0;
  bool street = v < low || style > 6.5;
  vec2 at; vec2 which; vec2 size;
  if (street) {
    // The street floor: a shop's great panes between piers, a door in the middle of a front, and a lit band over them.
    float bays = style > 6.5 ? 1.0 : max(1.0, floor(vExtent.x / 3.4));
    float bay = vExtent.x / bays;
    which = vec2(floor(u / bay), -1.0);
    at = vec2(mod(u, bay), v);
    size = vec2(bay, 4.2);
    pane = vec4(0.32, 0.5, bay - 0.32, 3.05);
    often = side < 0.5 ? 0.95 : 0.5;
    deep = 5.0;
  } else {
    which = vec2(floor(u / wide), floor((v - low) / cell.y));
    at = vec2(mod(u, wide), mod(v - low, cell.y));
    size = vec2(wide, cell.y);
    float middle = (wide - cell.x) * 0.5;
    pane.xz += middle;
    if (style < 1.5) { pane.x = 0.05; pane.z = wide - 0.05; }
    if (style > 2.5 && style < 3.5) { pane.x = 0.22; pane.z = wide - 0.22; }
    if (v > tallest - 0.7 || (v - low) - which.y * cell.y > tallest - low - which.y * cell.y - 0.5) pane = vec4(9.0, 9.0, 9.0, 9.0);
    if (which.y * cell.y + pane.w > tallest - low - 0.3) pane = vec4(99.0);
  }
  float mine = rnd(which + vec2(floor(own * 977.0) + side * 13.0, floor(own * 131.0)));
  // The wall itself.
  float dirt = 0.86 + 0.2 * cloudy(vec2(u * 0.5 + own * 40.0, v * 0.35)) - 0.14 * exp(-v * 1.4);
  if (style < 1.5) { f.colour = vTint * 0.35; f.rough = 0.4; f.metal = 0.4; }
  else if (style < 2.5) {
    vec2 b = vec2(u / 0.42, v / 0.16);
    b.x += mod(floor(b.y), 2.0) * 0.5;
    f.colour = vTint * (0.72 + 0.45 * rnd(floor(b))) * (1.0 - 0.35 * max(lineAt(b.x + 0.5, 1.0, 0.07), lineAt(b.y + 0.5, 1.0, 0.16)));
  } else if (style < 3.5) f.colour = mix(vTint, vTint * 0.55, step(2.8, mod(v - low, 3.3)));
  else if (style < 4.5) f.colour = vTint * (1.0 - 0.28 * lineAt(v, 0.24, 0.035));
  else if (style < 5.5) f.colour = vTint * (1.0 - 0.2 * lineAt(u, 0.3, 0.09)) * (0.75 + 0.4 * cloudy(vec2(u * 1.3, v * 0.3 + own * 9.0)));
  else if (style < 6.5) {
    f.colour = vTint * (0.8 + 0.3 * rnd(vec2(floor(u / 0.32), own))) * (1.0 - 0.4 * lineAt(u, 0.32, 0.03));
    // A great door with its cross, on the front.
    float dx = abs(u - vExtent.x * 0.5);
    float inDoor = under(dx, 1.5) * under(v, 2.8) * step(side, 0.5);
    float cross2 = max(max(band(dx, 1.45, 0.16), band(v, 2.75, 0.16)), max(band(dx, 0.0, 0.1), band(abs(dx / 1.5 - v / 2.8), 0.0, 0.07)));
    f.colour = mix(f.colour, mix(vTint * 0.6, vec3(0.8, 0.77, 0.7), cross2), inDoor);
    if (dx < 1.5 && v < 2.8 && side < 0.5) return f;
  }
  f.colour *= dirt;
  // The frame round a pane, and the pane.
  vec2 half2 = (pane.zw - pane.xy) * 0.5; vec2 mid = (pane.zw + pane.xy) * 0.5;
  vec2 off = abs(at - mid) - half2;
  float outer = max(off.x, off.y);
  float soft = fwidth(u) + fwidth(v) + 0.004;
  float framed = 1.0 - smoothstep(0.1 - soft, 0.1 + soft, outer);
  float open2 = 1.0 - smoothstep(-soft, soft, outer);
  vec3 trim = style < 1.5 ? vTint * 0.25 : style > 4.5 && style < 5.5 ? vec3(0.06) : style > 6.5 || street ? vec3(0.07, 0.06, 0.07) : vec3(0.72, 0.68, 0.62);
  f.colour = mix(f.colour, trim, framed);
  // A ledge under each window catches the light; the wall under it does not.
  if (!street && style > 1.5 && style < 4.5) f.colour *= 1.0 - 0.3 * band(at.y, pane.y - 0.2, 0.14) * step(abs(at.x - mid.x), half2.x + 0.12);
  // Bars across it.
  float bars = 0.0;
  if (!street && style > 1.5 && style < 2.5 || style > 3.5 && style < 4.5) bars = max(band(at.y, mid.y, 0.06), band(at.x, mid.x, 0.045));
  if (style > 4.5 && style < 5.5) bars = max(lineAt(at.x - pane.x, 0.7, 0.05), lineAt(at.y - pane.y, 0.65, 0.05));
  float door = 0.0;
  if (street && side < 0.5) {
    float dx = abs(u - vExtent.x * 0.5);
    if (style > 6.5) door = under(dx, 1.05) * under(v, 2.75);
    else if (mod(which.x, 2.0) < 1.0) door = under(abs(at.x - mid.x), 0.75) * under(at.y, 2.5);
  }
  if (open2 > 0.0 || door > 0.0) {
    float glow;
    float lamp = step(1.0 - mix(often * 0.12, often, smoothstep(0.1, 0.9, uNight)), mine);
    if (street && side < 0.5) lamp = max(lamp, 0.75);
    vec3 inside = roomIn(clamp(at - pane.xy + vec2(0.0, 0.2), vec2(0.0), pane.zw), max(pane.zw - pane.xy + vec2(0.0, 0.3), vec2(0.1)), deep, view3, mine, glow);
    vec3 lampTint = mix(vec3(1.0, 0.68, 0.36), vec3(0.72, 0.85, 1.0), step(0.78, fract(mine * 17.0)));
    if (style > 2.5 && style < 3.5) lampTint = mix(lampTint, mix(vec3(1.0, 0.3, 0.65), vec3(0.3, 0.95, 0.9), fract(mine * 9.0)), 0.55);
    // Curtains half drawn at some.
    float drawn = street ? 0.0 : step(0.62, fract(mine * 5.7)) * step(abs(at.x - mid.x) / half2.x, 1.0) * step(0.45 + 0.3 * fract(mine * 3.0), abs(at.x - mid.x) / half2.x);
    inside = mix(inside, vec3(0.7, 0.62, 0.5), drawn);
    float bounce = pow(1.0 - clamp(view3.z, 0.0, 1.0), 3.0);
    vec3 sky = mix(uLow, uHigh, 0.35 + 0.5 * clamp(v / 30.0, 0.0, 1.0)) * (0.32 + 0.5 * bounce) * (1.0 - uNight * 0.7);
    float shade = 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.16, pane.w - at.y)) - 0.25 * (1.0 - smoothstep(0.0, 0.1, at.x - pane.x));
    vec3 lit = inside * lampTint * glow * lamp * (0.28 + 1.15 * uNight);
    vec3 dim = inside * 0.05 * (1.0 - uNight * 0.7);
    float solid = max(bars * open2, 0.0);
    float clear2 = open2 * (1.0 - solid);
    f.colour = mix(f.colour, trim, solid);
    f.colour = mix(f.colour, vec3(0.02), clear2);
    f.lit = (lit + dim + sky * (style < 1.5 ? 1.15 : 0.6)) * shade * clear2;
    f.rough = mix(f.rough, 0.12, clear2);
    f.metal *= 1.0 - clear2;
    if (door > 0.5) {
      float dx = abs(style > 6.5 ? u - vExtent.x * 0.5 : at.x - mid.x) / (style > 6.5 ? 1.05 : 0.75);
      float leaf = max(max(band(dx, 0.97, 0.09), band(dx, 0.0, 0.05)), band(at.y, style > 6.5 ? 2.68 : 2.45, 0.12));
      f.colour = mix(f.colour, vTint * 0.35, leaf);
      f.lit = mix(f.lit + inside * lampTint * 0.35 * (0.4 + uNight), vec3(0.0), leaf);
      f.colour = mix(f.colour, vec3(0.8, 0.62, 0.25), band(dx, 0.14, 0.05) * band(at.y, 1.15, 0.5));
    }
  }
  if (street) {
    // The awning over the panes, striped, and the shade it throws.
    float over = step(3.05, v) * step(v, 3.75);
    float stripe = step(0.5, fract(u / 0.62));
    if (style > 1.5 && style < 2.5 || style > 6.5) f.colour = mix(f.colour, mix(vec3(0.8, 0.76, 0.68), vTint, stripe) * (0.6 + 0.5 * (v - 3.05) / 0.7), over * step(side, 0.5));
    f.colour *= 1.0 - 0.45 * step(v, 3.05) * smoothstep(2.4, 3.05, v);
  }
  if (style > 2.5 && style < 3.5) {
    // The Strip's tubes of light, round every floor.
    float tube = band(mod(v - low, 3.3), 2.8, 0.09) * step(low, v);
    vec3 hue = mix(vec3(1.0, 0.18, 0.5), vec3(0.15, 0.85, 0.9), step(0.5, own));
    f.lit += hue * tube * (0.35 + 2.2 * uNight);
  }
  return f;
}
`;

export function facadePaint(): MeshStandardMaterial {
  const made = new MeshStandardMaterial({
    metalness: 0,
    roughness: 0.85,
    side: DoubleSide,
  });
  made.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, outside);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         attribute vec4 wall; attribute vec3 tint; attribute vec2 extent;
         varying vec4 vWall; varying vec3 vTint; varying vec2 vExtent; varying vec3 vSeen;`,
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
         vWall = wall; vTint = tint; vExtent = extent;
         // The way the eye looks, along the wall, up it and into it.
         vec3 from = transformed - (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
         vec3 along = normalize(cross(vec3(0.0, 1.0, 0.0), normal + vec3(0.0, 0.0, 1e-5)));
         vSeen = vec3(dot(from, along), from.y, -dot(from, normal));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${paint}`)
      .replace(
        "#include <color_fragment>",
        "Front here = frontOf(normalize(vSeen));\ndiffuseColor.rgb = here.colour;",
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = here.rough;",
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "float metalnessFactor = here.metal;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "totalEmissiveRadiance += here.lit;",
      );
  };
  made.customProgramCacheKey = () => "facade";
  return made;
}
