import { MeshStandardMaterial } from "three";

import { court, courts, plaza } from "../../world/town-map.ts";
import { outside } from "../daylight.ts";
import { noiseGlsl } from "../noise-glsl.ts";

// What the ground is painted with, worked out for each point as it is drawn, so it is as sharp underfoot as from the hill: grass and dry
// brush, sand that is wet and dark by the water, rock where it is steep; the plaza's ring of stone and its road, the avenues with their
// kerbs and crossings, each court's own paving with a ring of light in it, the slabs between the buildings, and the Farmland's rows.

const middles = courts
  .map((one) => `vec2(${one.x.toFixed(3)}, ${one.z.toFixed(3)})`)
  .join(", ");
const ways = courts
  .map(
    (one) =>
      `vec2(${Math.cos(one.angle).toFixed(4)}, ${Math.sin(one.angle).toFixed(4)})`,
  )
  .join(", ");

const ground = /* glsl */ `
${noiseGlsl}
uniform float uNight;
uniform float uTime;
varying vec3 vPlace;
varying vec3 vOut;
const vec2 courtAt[6] = vec2[6](${middles});
const vec2 courtWay[6] = vec2[6](${ways});
const vec3 courtHue[6] = vec3[6](vec3(0.58, 0.47, 1.0), vec3(1.0, 0.2, 0.43), vec3(0.21, 0.87, 0.74), vec3(0.35, 0.8, 0.16), vec3(0.89, 0.57, 0.07), vec3(0.05, 0.46, 0.8));
struct Ground { vec3 colour; vec3 lit; float rough; float bump; };

// Slabs so big, their joints and how each is a little lighter or darker than the next.
vec3 slabs(vec2 p, vec2 size, vec3 tint, float joint) {
  vec2 q = p / size;
  q.x += floor(q.y) * 0.5;
  float own = rnd(floor(q));
  float seam = max(lineAt(q.x + 0.5, 1.0, joint / size.x), lineAt(q.y + 0.5, 1.0, joint / size.y));
  return tint * (0.88 + own * 0.2) * (1.0 - seam * 0.5) * (0.9 + 0.16 * noiseOf(p * 9.0));
}
vec3 tarmac(vec2 p) {
  return vec3(0.052, 0.05, 0.058) * (0.8 + 0.35 * noiseOf(p * 26.0) + 0.3 * cloudy(p * 0.5));
}

Ground groundAt(vec3 place, vec3 out3) {
  vec2 p = place.xz;
  float r = length(p);
  float grain = noiseOf(p * 7.0);
  float broad = cloudy(p * 0.045);
  float middle = cloudy(p * 0.4 + 4.0);
  // Grass: two greens and a dry one, in drifts, with the shade of its own blades.
  vec3 grass = mix(vec3(0.052, 0.115, 0.024), vec3(0.125, 0.185, 0.04), middle);
  grass = mix(grass, vec3(0.24, 0.2, 0.075), smoothstep(0.52, 0.8, broad) * 0.75);
  grass *= 0.78 + 0.44 * grain;
  Ground g = Ground(grass, vec3(0.0), 0.95, 0.5);
  // The mountain turns to brush, then to bare rock.
  float high = smoothstep(9.0, 21.0, place.y + (middle - 0.5) * 9.0);
  g.colour = mix(g.colour, vec3(0.2, 0.165, 0.09) * (0.7 + 0.6 * grain), smoothstep(5.0, 15.0, place.y + broad * 4.0));
  vec3 rock = mix(vec3(0.2, 0.18, 0.165), vec3(0.34, 0.31, 0.28), cloudy(p * 0.9 + place.y * 0.7)) * (0.72 + 0.5 * noiseOf(vec2(p.x + p.y, place.y * 3.0)));
  // Close to, it is grit and pebbles, with cracks through it.
  vec2 q = p + vec2(cloudy(p * 1.7), cloudy(p * 1.7 + 9.0)) * 0.9;
  rock *= 0.74 + 0.34 * noiseOf(q * 6.0) + 0.22 * noiseOf(p * 31.0);
  rock *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.035, abs(noiseOf(q * 1.1) - 0.5)));
  float steep = 1.0 - smoothstep(0.72, 0.86, out3.y);
  g.colour = mix(g.colour, rock, clamp(max(steep, high), 0.0, 1.0));
  // Sand down to the water, dark and shining where a wave has been.
  float sandy = 1.0 - smoothstep(-0.32, 0.02, place.y + (middle - 0.5) * 0.22);
  vec3 sand = mix(vec3(0.62, 0.47, 0.27), vec3(0.78, 0.63, 0.4), middle) * (0.86 + 0.2 * noiseOf(p * 21.0));
  sand *= 0.95 + 0.05 * sin(p.x * 2.2 + sin(p.y * 0.8) * 2.4 + p.y * 1.1);
  float wet = 1.0 - smoothstep(-0.72, -0.5, place.y + 0.06 * sin(uTime * 0.7 + p.x * 0.09 + p.y * 0.07));
  sand *= mix(1.0, 0.5, wet);
  g.colour = mix(g.colour, sand, sandy);
  g.rough = mix(g.rough, mix(0.95, 0.44, wet), sandy);
  // The Farmland's rows, out past its court.
  float farm = 1.0 - smoothstep(34.0, 40.0, length((p - vec2(-94.0, 56.0)) * vec2(1.0, 1.15)));
  farm *= smoothstep(26.0, 30.0, distance(p, courtAt[4]));
  vec2 turned = vec2(p.x * 0.5 + p.y * 0.866, -p.x * 0.866 + p.y * 0.5);
  float row = 0.5 + 0.5 * sin(turned.x * 3.6);
  float crop = rnd(vec2(floor(turned.y / 15.0), 3.0));
  vec3 rows = mix(vec3(0.14, 0.085, 0.045), mix(vec3(0.2, 0.26, 0.05), vec3(0.42, 0.3, 0.07), crop), smoothstep(0.35, 0.75, row));
  g.colour = mix(g.colour, rows * (0.8 + 0.4 * grain), farm);
  // City ground between the buildings: slabs laid round the town, by the districts that have streets.
  float way = atan(p.y, p.x);
  float streets = max(1.0 - smoothstep(0.96, 1.12, abs(way + 1.08)), 1.0 - smoothstep(0.42, 0.56, abs(abs(way) - 2.75) * step(way, 0.0) + step(0.0, way) * 9.0));
  streets *= under(r, 109.0 + 3.0 * middle) * smoothstep(-0.2, 0.0, place.y) * (1.0 - smoothstep(0.3, 1.1, place.y));
  vec3 paving = slabs(vec2(way * 60.0, r), vec2(2.4, 1.6), vec3(0.2, 0.19, 0.2), 0.04);
  g.colour = mix(g.colour, paving * (0.75 + 0.5 * middle), streets);
  g.rough = mix(g.rough, 0.82, streets);
  // The avenues: tarmac, a kerb and a pavement each side, a broken line down the middle and a crossing at each end.
  for (int i = 0; i < 6; i++) {
    float along = dot(p, courtWay[i]);
    float side = -p.x * courtWay[i].y + p.y * courtWay[i].x;
    if (along < 20.0 || along > 40.0 || abs(side) > 5.0) continue;
    float on = under(abs(side), 3.4);
    vec3 way2 = slabs(vec2(side, along), vec2(0.8, 0.8), vec3(0.3, 0.28, 0.27), 0.03);
    float road = under(abs(side), 2.35);
    vec3 paint = tarmac(p);
    float dash = band(side, 0.0, 0.13) * step(0.45, fract(along / 2.6));
    paint = mix(paint, vec3(0.75, 0.6, 0.2), dash * 0.85);
    float zebra = step(0.5, fract(side / 0.9)) * (band(along, 28.6, 2.0) + band(along, 36.0, 1.6));
    paint = mix(paint, vec3(0.7, 0.68, 0.64), zebra * 0.85);
    way2 = mix(way2, paint, road);
    way2 = mix(way2, vec3(0.46, 0.44, 0.42), band(abs(side), 2.42, 0.14));
    g.colour = mix(g.colour, way2, on);
    g.rough = mix(g.rough, mix(0.8, 0.62, road), on);
    g.lit += vec3(1.0, 0.62, 0.12) * dash * 0.7 * uNight * on;
  }
  // Each court's own floor.
  for (int i = 0; i < 6; i++) {
    vec2 q = p - courtAt[i];
    float far = length(q);
    if (far > ${(court.walk + 2).toFixed(1)}) continue;
    float on = under(far, ${(court.walk + 0.4).toFixed(1)});
    float turn = atan(q.y, q.x);
    vec3 floorTint;
    float rough = 0.7;
    vec3 lit = vec3(0.0);
    if (i == 0) floorTint = slabs(q, vec2(1.6, 1.6), vec3(0.42, 0.4, 0.44), 0.03);
    else if (i == 1) {
      vec2 tile = floor(q / 1.1);
      float dark = mod(tile.x + tile.y, 2.0);
      floorTint = mix(vec3(0.05, 0.025, 0.075), vec3(0.13, 0.05, 0.15), dark) * (1.0 - 0.5 * max(lineAt(q.x, 1.1, 0.03), lineAt(q.y, 1.1, 0.03)));
      rough = 0.58;
    } else if (i == 2) {
      floorTint = slabs(q.yx, vec2(4.2, 0.24), vec3(0.34, 0.2, 0.11), 0.02) * (0.82 + 0.3 * noiseOf(vec2(q.x * 26.0, q.y * 1.5)));
    } else if (i == 3) floorTint = grass * mix(0.85, 1.3, step(0.5, fract(far / 3.2)));
    else if (i == 4) floorTint = mix(vec3(0.23, 0.145, 0.08), vec3(0.33, 0.22, 0.12), middle) * (0.8 + 0.4 * grain) * (1.0 - 0.25 * band(abs(far - 8.0), 0.8, 0.5));
    else {
      floorTint = slabs(q, vec2(2.2, 2.2), vec3(0.035, 0.036, 0.05), 0.03);
      rough = 0.6;
      float wire = max(lineAt(q.x, 4.4, 0.05), lineAt(q.y, 4.4, 0.05));
      lit += vec3(0.05, 0.5, 0.95) * wire * (0.35 + 0.65 * uNight) * (0.6 + 0.4 * sin(uTime * 1.6 - far * 0.6));
    }
    float halo = band(far, 5.7, 0.16) + band(far, ${(court.walk + 0.15).toFixed(2)}, 0.1);
    float rays = band(far, 5.7, 1.1) * band(fract(turn * 3.8197) - 0.5, 0.0, 0.16);
    floorTint = mix(floorTint, floorTint * 1.35, rays * 0.6);
    floorTint = mix(floorTint, courtHue[i] * 0.5, halo * 0.8);
    lit += courtHue[i] * halo * (0.25 + 1.5 * uNight);
    g.colour = mix(g.colour, floorTint, on);
    g.rough = mix(g.rough, rough, on);
    g.lit = mix(g.lit, lit, on);
  }
  // The plaza: rings of stone round the spire, a road round it with lit edges, and a pavement outside.
  float on = under(r, ${plaza.edge.toFixed(1)});
  if (on > 0.0) {
    float turn = way * 57.29578;
    float course = floor(r / 1.25);
    float across2 = r * way / (1.7) + course * 0.37;
    vec3 stone = mix(vec3(0.36, 0.3, 0.27), vec3(0.45, 0.4, 0.37), rnd(vec2(floor(across2), course)));
    stone *= (1.0 - 0.5 * max(lineAt(r, 1.25, 0.03), lineAt(across2, 1.0, 0.02))) * (0.88 + 0.2 * noiseOf(p * 8.0));
    // A star of darker stone, a point for each avenue.
    float point = abs(mod(turn + 30.0, 60.0) - 30.0) / 30.0;
    float star = under(r, mix(15.5, 7.6, point)) * (1.0 - under(r, mix(14.7, 7.0, point)));
    stone = mix(stone, vec3(0.13, 0.08, 0.17), star * 0.85 + band(r, 16.4, 0.5) * 0.75);
    vec3 lit = vec3(1.0, 0.58, 0.14) * star * 0.5 * uNight;
    float road = under(abs(r - ${plaza.ring.toFixed(1)}), 2.4);
    vec3 paint = tarmac(p);
    float dash = band(r, ${plaza.ring.toFixed(1)}, 0.12) * step(0.4, fract(turn / 6.0));
    paint = mix(paint, vec3(0.7, 0.68, 0.64), dash * 0.8);
    stone = mix(stone, paint, road);
    float edge = band(abs(r - ${plaza.ring.toFixed(1)}), 2.45, 0.12);
    stone = mix(stone, vec3(0.3, 0.5, 0.48), edge);
    lit += vec3(0.2, 0.9, 0.78) * edge * (0.2 + 1.3 * uNight);
    g.colour = mix(g.colour, stone, on);
    g.lit = mix(g.lit, lit, on);
    g.rough = mix(g.rough, mix(0.55, 0.62, road), on);
  }
  return g;
}
`;

export function landPaint(): MeshStandardMaterial {
  const made = new MeshStandardMaterial({ metalness: 0, roughness: 0.9 });
  made.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, outside);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vPlace;\nvarying vec3 vOut;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvPlace = position;\nvOut = normal;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${ground}`)
      .replace(
        "#include <color_fragment>",
        "Ground here = groundAt(vPlace, normalize(vOut));\ndiffuseColor.rgb = here.colour;",
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = here.rough;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "totalEmissiveRadiance += here.lit;",
      );
  };
  made.customProgramCacheKey = () => "land";
  return made;
}
