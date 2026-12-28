import {
  AdditiveBlending,
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
  type Vector3,
} from "three";

// A shimmer in the air over a thing worth finding: thin veils of light that drift and fold into one another like mist with the moon in it, its
// colour turning slowly from the foot up, and gold dust winding up through it, each mote winking as it goes. Never a hard edge, never bright
// enough to hide what it stands over. Those that are to show through the walls do.
export interface Beacons {
  readonly mesh: InstancedMesh;
  // Beacon `index` over `at`, this bright (0: none).
  set(index: number, at: Vector3, colour: Color, bright: number): void;
  // Once all are set; `through` for all of them to be seen through the walls.
  done(time: number, through: boolean): void;
}

const [wide, tall] = [1.9, 3];
const matrix = new Matrix4();

const vertex = `
attribute float power;
varying vec2 vUv; varying vec3 vHue; varying float vPower; varying float vSeed;
void main() {
  vUv = uv; vHue = instanceColor; vPower = power;
  // Whoever looks at it, it faces, but it always stands upright.
  vec4 foot = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vSeed = fract(foot.x * 0.371 + foot.z * 0.713) * 17.0;
  vec3 side = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
  float big = length(instanceMatrix[0].xyz);
  gl_Position = projectionMatrix * viewMatrix * vec4(foot.xyz + (side * position.x + vec3(0.0, position.y, 0.0)) * big, 1.0);
}`;

const fragment = `
varying vec2 vUv; varying vec3 vHue; varying float vPower; varying float vSeed; uniform float time;
float bit(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
float mist(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bit(i), bit(i + vec2(1.0, 0.0)), f.x), mix(bit(i + vec2(0.0, 1.0)), bit(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float up = vUv.y;
  float x = vUv.x * 2.0 - 1.0;
  // It leans this way and that as it goes up, as smoke does in a still room.
  float bend = (mist(vec2(up * 1.7 - time * 0.13, vSeed)) - 0.5) * 0.9 * up;
  float off = x - bend;
  float drift = time * 0.16;
  float veil = mist(vec2(off * 2.6 + mist(vec2(up * 3.0, vSeed + drift)) * 1.6, up * 2.1 - drift * 2.2 + vSeed));
  float fold = mist(vec2(off * 6.0 - drift, up * 3.4 - drift * 3.0 + vSeed * 2.0));
  float body = exp(-off * off * (3.4 + 5.0 * up)) * (1.0 - smoothstep(0.96, 1.0, abs(x)));
  float ends = smoothstep(0.0, 0.16, up) * pow(clamp(1.0 - up, 0.0, 1.0), 1.5);
  float light = body * ends * (0.10 + 0.55 * veil * veil + 0.30 * veil * fold);
  vec3 turned = mix(vHue, vHue.brg, 0.55 * smoothstep(0.15, 0.9, up + (veil - 0.5) * 0.5));
  vec3 colour = mix(turned, vec3(1.0, 0.94, 0.86), 0.22) * light * 1.15;
  // Dust, winding up through it.
  for (int k = 0; k < 14; k += 1) {
    float own = bit(vec2(float(k), vSeed));
    float two = bit(vec2(vSeed, float(k) + 7.0));
    float climb = fract(own + time * (0.035 + 0.05 * two));
    float swing = sin(climb * 7.0 + own * 40.0 + time * 0.5) * (0.16 + 0.34 * two) * (1.0 - 0.45 * climb);
    vec2 to = vec2((x - swing) * 0.95, (up - climb) * 3.0);
    float wink = 0.35 + 0.65 * pow(max(0.5 + 0.5 * sin(time * (1.6 + 2.6 * two) + own * 60.0), 0.0), 3.0);
    float mote = exp(-dot(to, to) * (2600.0 + 5200.0 * own)) + 0.16 * exp(-dot(to, to) * 380.0);
    colour += mix(vec3(1.0, 0.82, 0.48), turned + 0.25, two * 0.7) * mote * wink * smoothstep(0.0, 0.08, climb) * (1.0 - smoothstep(0.7, 1.0, climb));
  }
  gl_FragColor = vec4(colour * vPower, 1.0);
}`;

export function buildBeacons(count: number): Beacons {
  const plane = new PlaneGeometry(wide, tall).translate(0, tall / 2 - 0.6, 0);
  const power = new InstancedBufferAttribute(new Float32Array(count), 1);
  plane.setAttribute("power", power);
  const look = new ShaderMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
    fragmentShader: fragment,
    transparent: true,
    uniforms: { time: { value: 0 } },
    vertexShader: vertex,
  });
  const mesh = new InstancedMesh(plane, look, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  const white = new Color("#ffffff");
  for (let index = 0; index < count; index += 1) mesh.setColorAt(index, white);
  return {
    done(time, through) {
      const clock = look.uniforms.time;
      if (clock !== undefined) clock.value = time;
      look.depthTest = !through;
      power.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
    },
    mesh,
    set(index, at, colour, bright) {
      const size = bright > 0.001 ? 1 : 0;
      mesh.setMatrixAt(
        index,
        matrix.makeScale(size, size, size).setPosition(at.x, at.y, at.z),
      );
      mesh.setColorAt(index, colour);
      power.setX(index, bright);
    },
  };
}
