import { type Material, Vector4 } from "three";

import { pits } from "../../rules/level.ts";

// The holes in the floor, for whatever is drawn on it: the floor's material leaves out the ground that has gone, along an edge as ragged as
// broken rock, cracking right across just before it goes; and nothing small is ever laid down where a hole will be.
const metres = (mm: number): number => mm / 1000;

// Whether a place (metres) is somewhere the floor will go.
export const willGo = (x: number, z: number): boolean =>
  pits.some(
    (pit) =>
      x > metres(pit.x0) - 0.25 &&
      x < metres(pit.x1) + 0.25 &&
      z > metres(pit.z0) - 0.25 &&
      z < metres(pit.z1) + 0.25,
  );

export const holes = {
  pitAt: {
    value: pits.map(
      (pit) =>
        new Vector4(
          metres(pit.x0),
          metres(pit.x1),
          metres(pit.z0),
          metres(pit.z1),
        ),
    ),
  },
  // How far each has opened: 0 whole, 1 gone.
  pitOpen: { value: pits.map(() => 0) },
};

// How far the ragged edge stands in from the straight one (metres), the same sum the shader does.
const ragged = `
float pitEdge(vec2 p, float seed) {
  return 0.10 * sin(p.y * 4.7 + seed) + 0.055 * sin(p.y * 11.3 + seed * 2.0 + p.x) + 0.10 * sin(p.x * 4.1 + seed * 3.0) * 0.5;
}`;

export function holed<M extends Material>(material: M): M {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, holes);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPitAt;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvPitAt = (modelMatrix * vec4(position, 1.0)).xz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec2 vPitAt;
uniform vec4 pitAt[${String(pits.length)}];
uniform float pitOpen[${String(pits.length)}];
${ragged}
float pitNear;`,
      )
      .replace(
        "#include <map_fragment>",
        `pitNear = 9.0;
for (int i = 0; i < ${String(pits.length)}; i += 1) {
  if (pitOpen[i] <= 0.0) continue;
  float away = max(max(pitAt[i].x - vPitAt.x, vPitAt.x - pitAt[i].y), max(pitAt[i].z - vPitAt.y, vPitAt.y - pitAt[i].w)) + pitEdge(vPitAt, float(i) * 1.7);
  // It cracks through first, then is gone.
  float crack = abs(fract((vPitAt.x + 0.35 * sin(vPitAt.y * 1.9 + float(i))) * 1.25 + 0.17 * sin(vPitAt.y * 5.1)) - 0.5);
  float across = abs(fract((vPitAt.y + 0.3 * sin(vPitAt.x * 2.3)) * 0.95) - 0.5);
  if (away < 0.0 && (pitOpen[i] > 0.5 || min(crack, across) > 0.5 - 0.09 * pitOpen[i])) discard;
  pitNear = min(pitNear, max(away, 0.0));
}
#include <map_fragment>
diffuseColor.rgb *= 0.35 + 0.65 * smoothstep(0.0, 0.16, pitNear);`,
      );
  };
  return material;
}
