import {
  Color,
  DoubleSide,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Texture,
} from "three";

// The skin of the man's hands, with the light going a little way into it; and the suit: six-sided plates a few millimetres across, dark as a
// beetle's back, that come down his arms a cell at a time, each rising, flashing and settling, light running along the seams between them.
export function skinLook(
  colour: Texture | null,
  normal: Texture | null,
  orm: Texture | null,
): MeshPhysicalMaterial {
  const look = new MeshPhysicalMaterial({
    aoMap: orm,
    aoMapIntensity: 0.8,
    clearcoat: 0.16,
    clearcoatRoughness: 0.5,
    color: "#c3aaa0",
    map: colour,
    metalness: 0,
    normalMap: normal,
    roughness: 1,
    roughnessMap: orm,
    sheen: 0.25,
    sheenColor: new Color("#ff9a6a"),
    sheenRoughness: 0.55,
  });
  look.normalScale.set(1.1, 1.1);
  look.onBeforeCompile = (shader) => {
    // Light from behind and the side goes into it and comes out warm.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "outgoingLight += diffuseColor.rgb * vec3(1.0, 0.34, 0.18) * 0.2 * pow(max(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0), 2.2);\n#include <opaque_fragment>",
    );
  };
  return look;
}

export function suitLook(uniforms: {
  readonly front: { value: number };
  readonly time: { value: number };
}): MeshStandardMaterial {
  const look = new MeshStandardMaterial({
    color: "#ffffff",
    metalness: 0.85,
    roughness: 0.34,
    side: DoubleSide,
  });
  const plates = `
varying vec3 vPlate; varying vec3 vOut; varying float vDown; uniform float time; uniform float front;
float plateBit(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// The plate a place is in (its middle), and how far in from its edge it is.
vec3 plateOf(vec2 p) {
  const vec2 s = vec2(1.0, 1.7320508);
  vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
  vec4 h = vec4(p - c.xy * s, p - (c.zw + 0.5) * s);
  vec2 q = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw;
  vec2 id = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? c.xy : c.zw + 0.5;
  q = abs(q);
  return vec3(id, 0.5 - max(q.x, dot(q, vec2(0.5, 0.8660254))));
}
// How far each plate has come: 0 not there, 1 settled.
float plateCome(vec2 id, float down) { return clamp((front * 1.25 - down - 0.10 * plateBit(id + 5.0)) * 9.0, 0.0, 1.0); }`;
  look.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vPlate; varying vec3 vOut; varying float vDown;",
      )
      .replace(
        "#include <begin_vertex>",
        // It is worn on the outside of his hand; his palm and his fingertips are bare.
        `#include <begin_vertex>
vPlate = position; vOut = normal;
vDown = uv.y + 0.34 * smoothstep(-0.35, 0.55, normal.y) * smoothstep(0.36, 0.50, uv.y);
transformed += normal * 0.0016;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>${plates}`)
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
vec2 flatAt = vPlate.xz * 235.0 + vec2(0.0, vPlate.y * 90.0);
vec3 plate = plateOf(flatAt);
float come = plateCome(plate.xy, vDown);
float inside = plate.z;
if (come <= 0.0 || inside < 0.5 * (1.0 - smoothstep(0.0, 0.45, come))) discard;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float tone = plateBit(plate.xy);
diffuseColor.rgb = mix(vec3(0.030, 0.036, 0.050), vec3(0.085, 0.080, 0.105), tone);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.30, 0.13), step(0.93, plateBit(plate.xy + 2.0)));`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
// Each plate is domed, and stands up as it comes.
float domed = smoothstep(0.0, 0.16, inside);
vec3 lean = vec3(dFdx(domed), dFdy(domed), 0.0);
normal = normalize(normal - lean * (1.2 + 2.0 * (1.0 - come)) + 0.10 * (vec3(plateBit(plate.xy + 1.0), plateBit(plate.xy + 3.0), 0.5) - 0.5));`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `
float seam = 1.0 - smoothstep(0.02, 0.075, inside);
float runs = pow(max(0.5 + 0.5 * sin(vPlate.z * 60.0 + 2.0 * sin(vPlate.x * 70.0) - time * 3.2), 0.0), 6.0);
float arrive = 1.0 - smoothstep(0.35, 1.0, come);
vec3 glowOf = mix(vec3(0.10, 0.85, 0.95), vec3(1.0, 0.66, 0.24), 0.5 + 0.5 * sin(vPlate.z * 22.0 - time * 0.7));
totalEmissiveRadiance += glowOf * seam * (0.10 + 1.1 * runs) + glowOf * arrive * (0.5 + 1.4 * seam);
totalEmissiveRadiance += glowOf * 0.5 * step(0.985, plateBit(plate.xy + floor(time * 5.0))) * domed;`,
      );
  };
  return look;
}
