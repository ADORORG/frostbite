import {
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

// A glass tube of something green and glowing, boiling away: the liquid churns, bubbles start small at the bottom, wobble up swelling, and
// burst at the top, where a froth of them jostles. The harder it is driven (`vigour`), the faster it boils.
export interface Tube {
  readonly group: Group;
  update(time: number, vigour: number): void;
}

const seen = `
varying vec3 vAt;
varying vec3 vFacing;
varying vec3 vEye;`;
const placed = `
void main() {
  vAt = position;
  #ifdef USE_INSTANCING
    vec4 at = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vFacing = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  #else
    vec4 at = modelViewMatrix * vec4(position, 1.0);
    vFacing = normalize(normalMatrix * normal);
  #endif
  vEye = normalize(-at.xyz);
  gl_Position = projectionMatrix * at;
}`;
const finished = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const swirl = `
float dot_(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float churn(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dot_(i), dot_(i + vec3(1, 0, 0)), f.x), mix(dot_(i + vec3(0, 1, 0)), dot_(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(dot_(i + vec3(0, 0, 1)), dot_(i + vec3(1, 0, 1)), f.x), mix(dot_(i + vec3(0, 1, 1)), dot_(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

function shader(
  body: string,
  uniforms: Record<string, { value: unknown }>,
): ShaderMaterial {
  return new ShaderMaterial({
    depthWrite: false,
    fragmentShader: `${seen}\n${Object.entries(uniforms)
      .map(
        ([name, { value }]) =>
          `uniform ${value instanceof Color ? "vec3" : "float"} ${name};`,
      )
      .join(
        "\n",
      )}\n${swirl}\nvoid main() {\n  float face = abs(dot(normalize(vFacing), normalize(vEye)));\n${body}${finished}`,
    transparent: true,
    uniforms,
    vertexShader: `${seen}\n${placed}`,
  });
}

const chance = (k: number): number => {
  const v = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const froth = 18;

export function createTube(
  radius: number,
  tall: number,
  count: number,
  seed = 0,
  colour = "#2cff5a",
): Tube {
  const group = new Group();
  const clock = { value: 0 };
  const tint = { value: new Color(colour) };
  const height = { value: tall };
  const level = tall * 0.88;
  const liquid = new Mesh(
    new CylinderGeometry(radius * 0.93, radius * 0.93, level, 28, 6),
    shader(
      `
  float up = vAt.y / tall_ + 0.45;
  float round_ = atan(vAt.z, vAt.x);
  float mix_ = churn(vec3(cos(round_) * 2.2, vAt.y * 14.0 - clock * 0.8, sin(round_) * 2.2)) * 0.6
    + churn(vec3(cos(round_) * 5.0, vAt.y * 30.0 - clock * 1.7, sin(round_) * 5.0)) * 0.4;
  float heart = pow(max(face, 0.0), 1.4);
  vec3 colour = tint * tint * (0.03 + 0.62 * heart * (0.12 + 1.1 * mix_ * mix_));
  colour += mix(tint, vec3(1.0, 1.0, 0.7), 0.35) * 0.55 * exp(-up * 6.0) * heart;
  colour += tint * smoothstep(0.86, 0.90, up) * 0.35;
  gl_FragColor = vec4(colour, 0.93);`,
      { clock, tall_: height, tint },
    ),
  );
  liquid.position.y = level / 2;
  liquid.renderOrder = 3;
  const bubble = shader(
    `
  float rim = pow(max(1.0 - face, 0.0), 1.7);
  vec3 to = normalize(vec3(0.45, 0.75, 0.5));
  float spark = pow(max(0.0, dot(normalize(vFacing), to)), 26.0);
  vec3 colour = mix(tint * 0.35, vec3(0.86, 1.0, 0.86), rim) + spark * 1.6;
  gl_FragColor = vec4(colour, 0.16 + 0.8 * rim + spark);`,
    { tint },
  );
  const bubbles = new InstancedMesh(
    new IcosahedronGeometry(1, 2),
    bubble,
    count + froth,
  );
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 4;
  const glass = new Mesh(
    new CylinderGeometry(radius, radius, tall, 32, 1, true),
    shader(
      `
  float rim = pow(max(1.0 - face, 0.0), 2.2);
  float streak = smoothstep(0.93, 0.975, dot(normalize(vFacing), normalize(vec3(-0.55, 0.1, 0.8))));
  float grime = churn(vAt * 26.0) * churn(vAt * 9.0 + 4.0);
  gl_FragColor = vec4(mix(vec3(0.75, 0.95, 0.85), vec3(0.16, 0.14, 0.09), grime), 0.03 + 0.34 * rim + 0.42 * streak + 0.24 * grime);`,
      { tint },
    ),
  );
  glass.position.y = tall / 2;
  glass.renderOrder = 5;
  group.add(liquid, bubbles, glass);
  const at = new Vector3();
  const size = new Vector3();
  const turn = new Quaternion();
  const matrix = new Matrix4();
  let boiled = 0;
  let last = Number.NaN;
  return {
    group,
    update(time, vigour) {
      const dt = Number.isNaN(last)
        ? 0
        : Math.max(0, Math.min(0.1, time - last));
      last = time;
      boiled += dt * (0.55 + 1.6 * vigour);
      clock.value = boiled;
      for (let k = 0; k < count; k += 1) {
        const a = chance(k + seed);
        const b = chance(k * 3.7 + seed + 9);
        const life = (boiled * (0.34 + 0.4 * a) + b) % 1;
        const turnNow = b * 6.28 + boiled * (1.4 + a);
        const own = radius * (0.09 + 0.17 * b * b) * (0.45 + 0.75 * life);
        // It swells and is gone as it breaks the surface.
        const burst = Math.max(0, (life - 0.94) / 0.06);
        const out = (radius * 0.86 - own) * Math.sqrt(a);
        at.set(
          Math.cos(turnNow * 0.4 + a * 9) * out +
            Math.sin(boiled * 7 + k) * radius * 0.05,
          own + life * (level - own),
          Math.sin(turnNow * 0.4 + a * 9) * out,
        );
        const wobble = 0.12 * Math.sin(boiled * 13 + k * 2);
        size
          .set(1 + wobble, 1 - wobble, 1 + wobble)
          .multiplyScalar(own * (1 + 0.6 * burst) * (burst > 0.8 ? 0 : 1));
        bubbles.setMatrixAt(k, matrix.compose(at, turn, size));
      }
      for (let k = 0; k < froth; k += 1) {
        const a = chance(k + seed + 40);
        const age = (boiled * (0.5 + 0.8 * a) + chance(k + 60)) % 1;
        const round = k * 2.4;
        const out = radius * 0.8 * Math.sqrt((k + 0.5) / froth);
        at.set(
          Math.cos(round) * out,
          level + radius * (0.02 + 0.14 * age),
          Math.sin(round) * out,
        );
        const grown = radius * (0.1 + 0.14 * a) * Math.sin(age * Math.PI);
        bubbles.setMatrixAt(
          count + k,
          matrix.compose(at, turn, size.setScalar(Math.max(1e-4, grown))),
        );
      }
      bubbles.instanceMatrix.needsUpdate = true;
    },
  };
}
