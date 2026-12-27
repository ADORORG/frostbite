import {
  BufferGeometry,
  CustomBlending,
  CylinderGeometry,
  DoubleSide,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// The dragon's fire as it leaves its mouth: a jet rooted between its lips, white-hot there, opening out into rolling yellow, orange and red
// that tears itself apart at its far end. Three skins of flame, one inside the other, so it has a heart and an edge from every side. It
// shoots out when the dragon starts to breathe and is swallowed back when it stops.
export interface Flame {
  readonly mesh: Mesh;
  // Blows it this frame, from a mouth, a way.
  blow(mouth: Vector3, way: Vector3, time: number): void;
  // Moves it on, once everything that might have blown it has had its turn.
  rest(dt: number): void;
}

const skins = [1, 0.66, 0.36] as const;
const along = new Vector3(0, 0, 1);

function jet(): BufferGeometry {
  return (
    mergeGeometries(
      skins.map((skin) => {
        // From z = 0 at the mouth to z = 1 at its end; its width is made in the shader. The skin it is goes in its colour's place.
        const tube = new CylinderGeometry(1, 1, 1, 22, 26, true)
          .rotateX(Math.PI / 2)
          .translate(0, 0, 0.5);
        const uv = tube.getAttribute("uv");
        for (let k = 0; k < uv.count; k += 1) uv.setY(k, skin);
        return tube;
      }),
    ) ?? new BufferGeometry()
  );
}

export function createFlame(): Flame {
  const uniforms = {
    clock: { value: 0 },
    power: { value: 0 },
    reach: { value: 0 },
  };
  const mesh = new Mesh(
    jet(),
    new ShaderMaterial({
      // Each skin half hides what is behind it, so the jet has body, and never adds up to a mere bright light.
      blendDst: OneMinusSrcAlphaFactor,
      blendSrc: OneFactor,
      blending: CustomBlending,
      depthWrite: false,
      fragmentShader: `
varying vec3 vAt; varying float vSkin; varying float vAlong; varying vec3 vNormal; varying vec3 vEye;
uniform float clock; uniform float power;
float fBit(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float fSoft(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(fBit(i), fBit(i + vec3(1, 0, 0)), f.x), mix(fBit(i + vec3(0, 1, 0)), fBit(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(fBit(i + vec3(0, 0, 1)), fBit(i + vec3(1, 0, 1)), f.x), mix(fBit(i + vec3(0, 1, 1)), fBit(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() {
  float t = vAlong;
  vec3 p = vec3(vAt.xy * (2.6 / (0.30 + t)), t * 4.2 - clock * 8.5);
  float roll_ = fSoft(p) * 0.52 + fSoft(p * 2.2 + 7.0) * 0.30 + fSoft(p * 4.9 + 3.0) * 0.18;
  // Solid at the lips, torn into tongues further out.
  float torn = smoothstep(0.22 + 0.42 * t, 0.36 + 0.50 * t, roll_ + 0.30 * (1.0 - t) * (1.0 - t));
  float edge = smoothstep(0.05, 0.75, abs(dot(normalize(vNormal), normalize(vEye))));
  float a = torn * edge * (1.0 - smoothstep(0.55, 1.0, t + (roll_ - 0.5) * 0.5));
  float heat = clamp(0.98 - t * 0.95 - vSkin * 0.42 + (roll_ - 0.5) * 1.5, 0.0, 1.0);
  vec3 tint = mix(vec3(0.16, 0.012, 0.004), vec3(0.72, 0.10, 0.012), smoothstep(0.0, 0.28, heat));
  tint = mix(tint, vec3(0.98, 0.34, 0.03), smoothstep(0.22, 0.52, heat));
  tint = mix(tint, vec3(1.02, 0.66, 0.16), smoothstep(0.50, 0.82, heat));
  tint = mix(tint, vec3(1.0, 0.90, 0.66), smoothstep(0.80, 1.0, heat) * (1.0 - smoothstep(0.0, 0.30, t)));
  // What of it is about to go past the lens thins away.
  a *= power * mix(0.62, 0.9, 1.0 - vSkin) * smoothstep(0.3, 0.95, length(vEye));
  gl_FragColor = vec4(tint * a, a * 0.85);
}`,
      side: DoubleSide,
      transparent: true,
      uniforms,
      vertexShader: `
varying vec3 vAt; varying float vSkin; varying float vAlong; varying vec3 vNormal; varying vec3 vEye;
uniform float clock; uniform float reach;
void main() {
  float t = position.z;
  vSkin = uv.y; vAlong = t;
  // Narrow in the mouth, opening out, its sides swelling and shrinking as gouts of it go by.
  float wide = (0.050 + 0.50 * pow(max(t, 0.0), 0.85) * (1.0 - 0.30 * t)) * vSkin * (1.0 + 0.16 * sin(t * 15.0 - clock * 34.0) * t);
  vec3 here = vec3(position.xy * wide, t * reach);
  here.x += 0.07 * t * sin(clock * 9.0 + t * 5.0);
  here.y += 0.07 * t * cos(clock * 7.3 + t * 4.0);
  vAt = vec3(position.xy * wide, t);
  vec4 world = modelMatrix * vec4(here, 1.0);
  // It licks upward as it slows.
  world.y += 0.42 * t * t * reach * 0.4;
  vNormal = mat3(modelMatrix) * vec3(position.xy, 0.0);
  vEye = cameraPosition - world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
    }),
  );
  mesh.name = "flame";
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 4;
  const turn = new Quaternion();
  let blown = false;
  return {
    blow(mouth, way, time) {
      blown = true;
      mesh.position.copy(mouth).addScaledVector(way, -0.05);
      mesh.quaternion.copy(turn.setFromUnitVectors(along, way));
      uniforms.clock.value = time;
    },
    mesh,
    rest(dt) {
      const to = blown ? 1 : 0;
      uniforms.power.value +=
        (to - uniforms.power.value) * (1 - Math.exp(-(blown ? 22 : 13) * dt));
      uniforms.reach.value +=
        ((blown ? 2.75 : 0.5) - uniforms.reach.value) *
        (1 - Math.exp(-(blown ? 13 : 8) * dt));
      mesh.visible = uniforms.power.value > 0.02;
      if (!mesh.visible) uniforms.reach.value = 0.2;
      blown = false;
    },
  };
}
