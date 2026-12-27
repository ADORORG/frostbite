import { type Material, Vector3 } from "three";

// What beckons: the light that plays over anything the dragon can use or break. Its edges catch it, a band of it climbs the thing from
// the floor up, again and again, and it beats faster the nearer the dragon comes. Every material that can beckon looks in one shared list
// of places, so a stone statue or a brazier glows only where one stands.
export const beckonMost = 8;

const spots = Array.from({ length: beckonMost }, () => new Vector3(0, -99, 0));
const halves = Array.from({ length: beckonMost }, () => new Vector3(1, 1, 1));
const tints = Array.from({ length: beckonMost }, () => new Vector3());
const shared = {
  beckonAt: { value: spots },
  beckonHalf: { value: halves },
  beckonTime: { value: 0 },
  beckonTint: { value: tints },
};

const declarations = `
varying vec3 vBeckonAt;
uniform vec3 beckonAt[${String(beckonMost)}];
uniform vec3 beckonHalf[${String(beckonMost)}];
uniform vec3 beckonTint[${String(beckonMost)}];
uniform float beckonTime;`;

const glow = `
{
  float beckonRim = pow(max(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 0.0), 2.2);
  for (int i = 0; i < ${String(beckonMost)}; i += 1) {
    vec3 beckonOff = abs(vBeckonAt - beckonAt[i]) - beckonHalf[i];
    float beckonIn = 1.0 - smoothstep(0.0, 0.1, max(beckonOff.x, max(beckonOff.y, beckonOff.z)));
    float beckonUp = (vBeckonAt.y - beckonAt[i].y) / (2.0 * beckonHalf[i].y) + 0.5;
    float beckonBand = (beckonUp - fract(beckonTime * 0.42 + float(i) * 0.37) * 1.6 + 0.3) * 6.0;
    totalEmissiveRadiance += beckonTint[i] * beckonIn * (0.03 + beckonRim * 0.62 + 0.4 * exp(-beckonBand * beckonBand));
  }
}`;

// Lets a material beckon.
export function beckoning<M extends Material>(material: M): M {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vBeckonAt;",
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
vec4 beckonWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  beckonWorld = instanceMatrix * beckonWorld;
#endif
vBeckonAt = (modelMatrix * beckonWorld).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>${declarations}`)
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>${glow}`,
      );
  };
  return material;
}

export interface Beacon {
  readonly at: Vector3;
  readonly half: Vector3;
  readonly tint: Vector3;
}

// Says what beckons this frame (the first `beckonMost` of it).
export function setBeacons(beacons: readonly Beacon[], time: number): void {
  shared.beckonTime.value = time;
  for (let i = 0; i < beckonMost; i += 1) {
    const beacon = beacons[i];
    if (beacon === undefined) {
      tints[i]?.set(0, 0, 0);
      spots[i]?.set(0, -99, 0);
      continue;
    }
    spots[i]?.copy(beacon.at);
    halves[i]?.copy(beacon.half);
    tints[i]?.copy(beacon.tint);
  }
}
