import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from "three";

// The light round the secret spot as it beats: over the rock of the ceiling, all the colours of the shards that went into it, with a ring that runs
// out at every knock; and rays of it falling to the floor.
export interface OmenGlow {
  readonly group: Group;
  // How strong (0 for nothing), the beat (0 to 1), and how long since the last knock began (seconds).
  show(strong: number, beat: number, since: number, time: number): void;
}
const wide = 8.4;

export function omenGlow(top: number): OmenGlow {
  const group = new Group();
  const uniforms = {
    beat: { value: 0 },
    since: { value: 9 },
    strong: { value: 0 },
    time: { value: 0 },
  };
  const light = {
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    transparent: true,
    uniforms,
  } as const;
  const colours = `
uniform float beat; uniform float since; uniform float strong; uniform float time;
float bit(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }
float soft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bit(i), bit(i + vec2(1.0, 0.0)), f.x), mix(bit(i + vec2(0.0, 1.0)), bit(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 hues(float t) { return 0.55 + 0.45 * cos(6.2832 * (t + vec3(0.0, 0.33, 0.67))); }`;
  const face = new Mesh(
    new PlaneGeometry(wide, wide).rotateX(Math.PI / 2),
    new ShaderMaterial({
      ...light,
      fragmentShader: `
varying vec2 vAt;${colours}
void main() {
  float far = length(vAt);
  float round_ = atan(vAt.y, vAt.x);
  // The rock's own grain takes it, so it lies on the ceiling and does not hang before it.
  float grain = 0.35 + 0.9 * soft(vAt * 7.0) * soft(vAt * 19.0 + 3.0) + 0.5 * soft(vAt * 2.3);
  float heart = exp(-far * far * (1.5 - 0.7 * beat));
  float halo = exp(-far * far * 0.42);
  float ring = exp(-pow(abs((far - 0.3 - since * 3.6) * 3.2), 2.0)) * exp(-since * 1.5);
  float veins = pow(max(0.5 + 0.5 * sin(round_ * 9.0 + 3.0 * soft(vAt * 1.6 + time * 0.2)), 0.0), 5.0) * exp(-far * 0.75);
  vec3 many = hues(round_ * 0.159 + far * 0.16 - time * 0.07);
  vec3 light_ = vec3(1.0, 0.72, 0.36) * heart * (0.26 + 0.62 * beat) + many * (halo * (0.08 + 0.36 * beat) + 0.55 * ring + veins * (0.10 + 0.50 * beat));
  gl_FragColor = vec4(light_ * grain * strong * smoothstep(4.2, 2.4, far), 1.0);
  #include <colorspace_fragment>
}`,
      vertexShader: `
varying vec2 vAt;
void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    }),
  );
  face.position.y = top - 0.02;
  const rays = new Mesh(
    new CylinderGeometry(1.5, 2.7, top, 56, 1, true).translate(0, top / 2, 0),
    new ShaderMaterial({
      ...light,
      fragmentShader: `
varying vec2 vAlong;${colours}
void main() {
  float turn = vAlong.x * 6.2832;
  float ray = pow(max(0.5 + 0.5 * sin(turn * 11.0 + time * 0.5 + 2.0 * sin(turn * 3.0)), 0.0), 4.0) + 0.7 * pow(max(0.5 + 0.5 * sin(turn * 17.0 - time * 0.4), 0.0), 6.0);
  vec3 many = mix(vec3(1.0, 0.78, 0.45), hues(vAlong.x * 2.0 - time * 0.05), 0.55);
  gl_FragColor = vec4(many * ray * pow(max(vAlong.y, 0.0), 1.7) * (0.04 + 0.20 * beat) * strong, 1.0);
  #include <colorspace_fragment>
}`,
      vertexShader: `
varying vec2 vAlong;
void main() { vAlong = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    }),
  );
  group.add(face, rays);
  group.visible = false;
  return {
    group,
    show(strong, beat, since, time) {
      group.visible = strong > 0.005;
      uniforms.strong.value = strong;
      uniforms.beat.value = Math.min(1, beat);
      uniforms.since.value = since;
      uniforms.time.value = time;
    },
  };
}
