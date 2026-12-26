import { Group, LatheGeometry, Mesh, TorusGeometry, Vector2 } from "three";

import { lairGate } from "../../rules/places.ts";
import { surfaced } from "../world/works.ts";
import { groundNoise, lightOf, metres, neonColours } from "./build.ts";
import { buildRoof } from "./roof.ts";

// The Lair from outside: the great tower standing up behind its front, three floors of round windows with something moving behind them, a
// band of light round each floor, and its roof, shut or `open` (0 to 1).
export function buildOutsideTower(open = 0): Group {
  const group = new Group();
  group.name = "outside-tower";
  const profile = [
    [21.5, -0.5],
    [20.6, 2],
    [19.6, 6],
    [19.9, 10],
    [19.2, 14],
    [19.5, 20],
    [18.7, 24],
    [18.9, 29],
    [18.1, 31],
  ] as const;
  const round = new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    96,
  );
  const at = round.getAttribute("position");
  const uv = round.getAttribute("uv");
  for (let i = 0; i < uv.count; i += 1)
    uv.setXY(i, uv.getX(i) * 30, -at.getY(i) / 4);
  const wall = new Mesh(
    round,
    surfaced(
      "scales",
      { envMapIntensity: 1.7, side: 2 },
      `
{
  float a = atan(vOwn.z, vOwn.x) / 6.28318;
  float y = vOwn.y;
  float grime = wave_(vec2(a * 70.0, y * 0.6)) * 0.6 + wave_(vec2(a * 260.0, y * 2.0)) * 0.4;
  diffuseColor.rgb *= mix(vec3(0.75, 0.65, 1.05), vec3(1.55, 1.30, 1.90), grime);
  float floor_ = floor(y / 10.0);
  float up = y - floor_ * 10.0;
  // Windows, round, two rows to a floor, some lit and some not.
  for (int row = 0; row < 2; row += 1) {
    float many = row == 0 ? 30.0 : 22.0;
    float mid = row == 0 ? 3.4 : 6.9;
    float big = row == 0 ? 0.95 : 1.35;
    vec2 cell = vec2(floor(a * many), floor_ * 2.0 + float(row));
    vec2 p = vec2((fract(a * many) - 0.5) * 122.0 / many, up - mid);
    float d = length(p) - big;
    float on_ = step(0.42, bit_(cell + 7.0));
    float shade = 0.5 + 0.5 * sin(treasureTime * (0.4 + bit_(cell)) + bit_(cell + 3.0) * 20.0);
    vec3 tint = bit_(cell + 11.0) < 0.55 ? vec3(0.10, 0.80, 0.78) : vec3(0.55, 1.0, 0.20);
    float pane = 1.0 - smoothstep(-0.05, 0.0, d);
    // Each set in a heavy bolted ring, its glass dirty, crossed by bars, brighter toward its middle.
    float ring = 1.0 - smoothstep(0.11, 0.14, abs(d - 0.13));
    float turn_ = atan(p.y, p.x);
    float bolt = smoothstep(0.80, 0.90, cos(turn_ * 14.0)) * (1.0 - smoothstep(0.03, 0.05, abs(d - 0.14)));
    float bars = smoothstep(0.035, 0.05, min(abs(p.x), abs(p.y)));
    float dirt_ = 0.45 + 0.75 * wave_(p * 2.3 + cell) * wave_(p * 7.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.085, 0.10) * (0.6 + 0.6 * grime) + 0.10 * bolt, ring);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.010, 0.014, 0.020), pane);
    roughnessFactor = mix(roughnessFactor, mix(0.8, 0.12, bars), pane);
    metalnessFactor = mix(metalnessFactor, 0.0, pane);
    totalEmissiveRadiance += tint * pane * bars * on_ * dirt_ * (0.10 + 0.42 * exp(-dot(p, p) * 1.3) + 0.16 * shade);
    totalEmissiveRadiance += tint * exp(-max(d, 0.0) * 5.0) * (1.0 - pane) * on_ * 0.05;
  }
  float wave = up - 0.7 - 0.35 * sin(a * 6.28318 * 9.0);
  totalEmissiveRadiance += vec3(1.0, 0.16, 0.62) * exp(-wave * wave * 260.0) * 1.1;
}`,
      groundNoise,
    ),
  );
  group.add(wall);
  for (const [y, r] of [
    [10, 20.05],
    [20, 19.65],
    [30.6, 18.4],
  ] as const) {
    const band = new Mesh(
      new TorusGeometry(r, 0.16, 8, 120).rotateX(Math.PI / 2),
      lightOf(y > 30 ? neonColours.pink : neonColours.teal),
    );
    band.position.y = y;
    group.add(band);
  }
  const roof = buildRoof(18.2);
  roof.group.position.y = 30.8;
  roof.open(open);
  group.add(roof.group);
  group.position.set(0, 0, metres(lairGate.z) - 21.5);
  return group;
}
