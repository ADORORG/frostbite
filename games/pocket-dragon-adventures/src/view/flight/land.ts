import {
  Group,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three";

import { groundNoise } from "../lair/build.ts";
import { buildOutsideTower } from "../lair/outside-tower.ts";
import { thorns } from "../lair/spikes.ts";
import { dressed } from "../treasures/looks.ts";
import { laidFlat, surfaced } from "../world/works.ts";
import { buildFlames, type Flames } from "./flames.ts";
import { bends, burnFrom, burnt, flightBeats } from "./path.ts";

// The land they fly over: Defu's acid waste, black crust and glowing green rivers of it between low hills, thorns standing in it, her tower
// at one end with its roof open; and what the ancient dragon's fire does to it: a long bright burn, white at its edge, that cools to
// embers, and a while after, all along it, small lights: something has begun to grow.
export interface Land {
  readonly group: Group;
  update(s: number, morning: number): void;
}

const soft = (x: number, z: number): number =>
  Math.sin(x * 0.031 + 1.7) * Math.cos(z * 0.027) * 0.5 +
  Math.sin(x * 0.067 + z * 0.041) * 0.3 +
  Math.sin(z * 0.093 - x * 0.071 + 2.1) * 0.2;
// How high the land is, so far across and so far along (metres): a flat floor where they fly, hills to either side, higher further off.
export function landAt(x: number, d: number): number {
  const off = Math.abs(x - bends(d) * 0.8);
  const out = Math.max(0, off - 24);
  const hills = Math.min(1, out / 90);
  const tower = Math.min(1, Math.max(0, Math.hypot(x, d) - 24) / 30);
  return (
    (0.55 * soft(x * 3.1, d * 3.1) +
      hills * hills * (26 + 24 * soft(x, d)) +
      hills * 7 * soft(x * 2.3, d * 2.3)) *
      tower -
    0.4
  );
}

const chance = (n: number): number => {
  const v = Math.sin(n * 73.1 + 4.3) * 43758.5453;
  return v - Math.floor(v);
};

export function buildLand(detail: number): Land {
  const group = new Group();
  const [wide, long, from] = [460, 760, 170];
  const cells = Math.round(110 + 70 * detail);
  const shape = new PlaneGeometry(wide, long, cells, Math.round(cells * 1.6));
  shape.rotateX(-Math.PI / 2).translate(0, 0, from - long / 2);
  const at = shape.getAttribute("position");
  for (let k = 0; k < at.count; k += 1)
    at.setY(k, landAt(at.getX(k), -at.getZ(k)));
  shape.computeVertexNormals();
  const burn = {
    burnt: { value: 0 },
    late: { value: 0 },
    morning: { value: 0 },
  };
  const crust = dressed(
    surfaced("ground", { envMapIntensity: 0.45 }),
    `
{
  vec2 p = vOwn.xz;
  float d = -p.y;
  float big = wave_(p * 0.045) * 0.6 + wave_(p * 0.13 + 4.0) * 0.4;
  // The same crust laid again, turned and much larger, so it never shows its squares.
  vec2 turned_ = mat2(0.82, 0.57, -0.57, 0.82) * p;
  vec3 wide_ = texture2D(map, turned_ * 0.031 + 0.37).rgb;
  vec3 mid_ = texture2D(map, turned_ * 0.092 + 0.11).rgb;
  float near_ = 1.0 - smoothstep(18.0, 70.0, length(vViewPosition));
  diffuseColor.rgb = mix(mix(wide_, mid_, 0.45), diffuseColor.rgb, 0.18 + 0.5 * near_);
  diffuseColor.rgb *= 0.35 + 0.95 * big;
  roughnessFactor = 0.72 + 0.2 * big;
  // Rivers of acid, winding between the plates of it.
  float river = abs(wave_(p * 0.022 + 7.0) + 0.35 * wave_(p * 0.07) - 0.68);
  float acid = (1.0 - smoothstep(0.012, 0.030, river)) * (1.0 - smoothstep(4.0, 9.0, vOwn.y));
  float churn = 0.72 + 0.28 * sin(treasureTime * 1.3 + p.x * 0.6) * sin(treasureTime * 0.8 + p.y * 0.4);
  totalEmissiveRadiance *= vec3(0.26, 1.0, 0.08) * 0.42 * near_ * big;
  // Where the fire has been.
  float middle = 13.0 * sin(d * 0.021 + 0.4) + 6.0 * sin(d * 0.047);
  float rough = 2.6 * wave_(p * 0.35) + 1.4 * wave_(p * 1.1);
  float off = abs(p.x - middle) + rough - 2.0;
  float since = burnt - d + 1.5 * wave_(p * 0.8);
  float here = step(${burnFrom.toFixed(1)}, d) * step(0.0, since) * (1.0 - smoothstep(5.4, 7.4, off));
  acid *= 1.0 - here;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.38, 0.05), acid * 0.8);
  roughnessFactor = mix(roughnessFactor, 0.24, acid);
  totalEmissiveRadiance += vec3(0.16, 0.86, 0.10) * acid * churn * 0.5;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.010, 0.008, 0.008), here * 0.92);
  float cracks = 1.0 - smoothstep(0.02, 0.10, abs(wave_(p * 0.9) - 0.5));
  float cools = exp(-max(since, 0.0) * 0.022);
  float ember = 0.55 + 0.45 * sin(treasureTime * 2.1 + wave_(p * 0.7) * 20.0);
  totalEmissiveRadiance += here * vec3(1.0, 0.26, 0.03) * (0.8 * exp(-max(since, 0.0) * 0.16) + cracks * (0.22 + 0.65 * cools) * ember);
  // Its edge, still catching.
  float lip = here * smoothstep(3.6, 5.4, off);
  totalEmissiveRadiance += vec3(1.0, 0.45, 0.08) * lip * cools * ember * 0.9;
  // And, after, along all of it, small lights.
  vec2 cell = floor(p * 1.15);
  vec2 in_ = fract(p * 1.15) - 0.5;
  float seed_ = bit_(cell);
  float sprung = here * step(0.80, seed_) * smoothstep(0.0, 1.0, late * 1.6 - bit_(cell + 3.0) * 0.6);
  totalEmissiveRadiance += (0.5 + 0.5 * cos(vec3(0.0, 2.1, 4.2) + seed_ * 60.0)) * sprung * exp(-dot(in_, in_) * 26.0) * 1.5;
  // Far off it goes into the sky.
  float far_ = length(vViewPosition);
  float haze = smoothstep(130.0, 390.0, far_);
  vec3 air = mix(vec3(0.060, 0.026, 0.110), vec3(0.40, 0.15, 0.13), morning);
  diffuseColor.rgb *= 1.0 - haze;
  totalEmissiveRadiance = mix(totalEmissiveRadiance, air, haze);
}`,
    burn,
    `uniform float burnt; uniform float late; uniform float morning;${groundNoise}`,
  );
  const land = new Mesh(laidFlat(shape, "ground"), crust);
  land.frustumCulled = false;
  group.add(land);
  // Thorns, in clumps, everywhere but where the fire will go.
  const places: Matrix4[] = [];
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const many = Math.round(150 + 170 * detail);
  for (let k = 0; places.length < many && k < many * 3; k += 1) {
    const d = 20 + 380 * chance(k);
    const side = chance(k + 200) < 0.5 ? -1 : 1;
    const x = bends(d) + side * (9 + 46 * chance(k + 400) ** 1.5);
    if (Math.hypot(x, d) < 30) continue;
    const tall = 1.6 + 7.5 * chance(k + 600) ** 2.4;
    const thick = tall * (0.42 + 0.3 * chance(k + 800));
    turn.setFromAxisAngle(up, chance(k + 100) * 6.28);
    places.push(
      new Matrix4().compose(
        new Vector3(x, landAt(x, d) - 0.2, -d),
        turn,
        new Vector3(thick, tall, thick),
      ),
    );
  }
  group.add(...thorns(places, surfaced("basalt", { envMapIntensity: 1.3 })));
  const tower = buildOutsideTower(1);
  tower.position.set(0, -0.5, 0);
  group.add(tower);
  const flames: Flames = buildFlames(landAt, Math.round(110 + 90 * detail));
  group.add(flames.group);
  return {
    group,
    update(s, morning) {
      burn.burnt.value = burnt(s);
      burn.late.value = Math.max(
        0,
        Math.min(1, (s - flightBeats.spent - 1.5) / 6),
      );
      burn.morning.value = morning;
      flames.update(s);
    },
  };
}
