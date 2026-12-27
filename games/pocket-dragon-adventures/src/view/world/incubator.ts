import {
  Color,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";

import { createTube } from "./bubbling.ts";
import { loadLab } from "./lab.ts";

// The old incubator the eggs are hatched in, falling apart and still going (modelled in Blender): a dented, rusty drum on a red base with
// its paint flaking, patched with tin and tape, one foot gone and propped on bricks. Two glass tubes of green stuff bubble on its sides,
// a third thing bubbles behind its porthole, its screen hangs by the wires and flickers, its coils glow under the grate, a hose drips, and
// a few bubbles get out through the split in the other and wander off. While the eggs hatch it boils, rattles and shakes.
export interface Incubator {
  readonly group: Group;
  readonly dome: Mesh;
  // `hatching` is how hard it is working (0 to 1).
  update(time: number, hatching: number): void;
}

const facing = `
varying vec2 vAt;
void main() {
  vAt = color.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const ending = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// The screen: an egg and its heartbeat, in green lines that roll and drop out; one corner of it is dead.
const screenGlow = `
varying vec2 vAt;
uniform float clock;
uniform float hatching;
float bit(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
void main() {
  vec2 p = vAt;
  float tick = floor(clock * 12.0);
  float slip = step(0.93, bit(vec2(tick, floor(p.y * 9.0)))) * 0.12;
  p.x = fract(p.x + slip);
  float lines = 0.72 + 0.28 * sin(p.y * 180.0);
  vec2 q = (p - vec2(0.24, 0.5)) * vec2(1.74, 1.0) * (1.0 + 0.04 * sin(clock * 8.0));
  float egg = length(vec2(q.x * (1.25 + q.y * 0.5), q.y)) - 0.30;
  float shell = 1.0 - smoothstep(0.02, 0.045, abs(egg));
  float inside = (1.0 - smoothstep(0.0, 0.02, egg)) * 0.22;
  float beat = fract(p.x * 1.9 - clock * (0.45 + hatching));
  float pulse = exp(-pow(abs((beat - 0.42) * 34.0), 2.0)) * 0.30 - exp(-pow(abs((beat - 0.49) * 40.0), 2.0)) * 0.20 + exp(-pow(abs((beat - 0.66) * 16.0), 2.0)) * 0.07;
  float trace = p.x > 0.47 ? 1.0 - smoothstep(0.012, 0.045, abs(p.y - 0.5 - pulse)) : 0.0;
  float on = 0.35 + 0.65 * step(0.06, bit(vec2(tick * 0.5, 3.0)));
  float dead = smoothstep(0.0, 0.03, p.x + p.y * 0.8 - 0.22 + 0.04 * bit(floor(p * 40.0)));
  vec3 colour = vec3(0.16, 1.0, 0.36) * (shell + inside + trace + 0.09) * lines * on * dead * 1.5;
  gl_FragColor = vec4(colour, 1.0);${ending}`;
// The porthole: green, with bubbles going up past the glass and a crack across it.
const portholeGlow = `
varying vec2 vAt;
uniform float clock;
uniform float hatching;
float bit(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
void main() {
  vec2 p = vAt * 2.0 - 1.0;
  float away = length(p);
  vec3 colour = mix(vec3(0.05, 0.55, 0.14), vec3(0.004, 0.05, 0.014), smoothstep(0.1, 1.0, away));
  for (int k = 0; k < 11; k += 1) {
    float n = float(k);
    float a = bit(vec2(n, 1.0));
    float life = fract(clock * (0.22 + 0.3 * a) + bit(vec2(n, 7.0)));
    vec2 at = vec2((a * 2.0 - 1.0) * 0.78 + 0.06 * sin(clock * 5.0 + n), life * 2.3 - 1.15);
    float r = (0.05 + 0.11 * bit(vec2(n, 4.0))) * (0.5 + 0.7 * life);
    float d = length(p - at) / r;
    float ring_ = smoothstep(0.62, 0.92, d) * (1.0 - smoothstep(0.92, 1.02, d));
    float spark = 1.0 - smoothstep(0.10, 0.28, length((p - at) / r - vec2(-0.35, 0.4)));
    colour += vec3(0.55, 1.0, 0.6) * (ring_ * 0.8 + spark);
  }
  float crack = abs(p.y - 0.35 * p.x - 0.18 + 0.09 * sin(p.x * 9.0) + 0.05 * sin(p.x * 23.0));
  colour += vec3(0.7, 0.9, 0.8) * (1.0 - smoothstep(0.0, 0.02, crack)) * 0.55;
  colour += vec3(0.6, 0.8, 0.7) * smoothstep(0.86, 0.9, dot(normalize(vec3(p, 1.2)), normalize(vec3(-0.5, 0.6, 1.0)))) * 0.16;
  gl_FragColor = vec4(colour, 1.0);${ending}`;

const strays = 7;
const dripEvery = 1.9;

export function buildIncubator(): Incubator {
  const group = new Group();
  const body = new Group();
  group.add(body);
  const clock = { value: 0 };
  const working = { value: 0 };
  const lit = (fragmentShader: string): ShaderMaterial =>
    new ShaderMaterial({
      fragmentShader,
      uniforms: { clock, hatching: working },
      vertexColors: true,
      vertexShader: facing,
    });
  // Where its caps and brackets hold them.
  const left = createTube(0.112, 0.68, 34, 0);
  left.group.position.set(-0.8, 0.3, 0.08);
  const right = createTube(0.072, 0.54, 20, 90);
  right.group.position.set(0.8, 0.36, 0.1);
  right.group.quaternion.setFromUnitVectors(
    new Vector3(0, 1, 0),
    new Vector3(0.1292, 0.9884, 0.0799).normalize(),
  );
  // One coil still glows as it should; the other is on its way out.
  const coil = (radius: number): Mesh<TorusGeometry, MeshStandardMaterial> => {
    const made = new Mesh(
      new TorusGeometry(radius, 0.017, 6, 36).rotateX(Math.PI / 2),
      new MeshStandardMaterial({ color: "#2a0d06", emissive: "#ff5a1c" }),
    );
    made.position.y = 0.862;
    return made;
  };
  const inner = coil(0.2);
  const outer = coil(0.36);
  const dome = new Mesh(
    new SphereGeometry(0.58, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(
      1,
      1.25,
      1,
    ),
    new MeshStandardMaterial({
      color: "#cfe6e0",
      depthWrite: false,
      metalness: 0.1,
      opacity: 0.2,
      roughness: 0.08,
      transparent: true,
    }),
  );
  dome.position.y = 0.86;
  const green = new MeshBasicMaterial({
    color: new Color("#2fd45a"),
    opacity: 0.5,
    transparent: true,
  });
  const loose = new InstancedMesh(
    new IcosahedronGeometry(1, 1),
    green,
    strays + 1,
  );
  loose.frustumCulled = false;
  const puddle = new Mesh(
    new SphereGeometry(0.1, 18, 8).scale(1.3, 0.05, 0.8),
    green,
  );
  puddle.position.set(0.56, 0.012, 0.42);
  body.add(left.group, right.group, inner, outer);
  group.add(dome, loose, puddle);
  void loadLab().then((models) => {
    const put = (name: string, into: Group | Mesh): void => {
      const model = models.get(name)?.clone(true);
      if (model === undefined) return;
      model.traverse((part) => {
        part.castShadow = part instanceof Mesh;
        part.receiveShadow = part instanceof Mesh;
        if (!(part instanceof Mesh)) return;
        if (name === "Screen") part.material = lit(screenGlow);
        if (name === "Porthole") part.material = lit(portholeGlow);
      });
      into.add(model);
    };
    put("Incubator", body);
    put("Screen", body);
    put("Porthole", body);
    put("DomeBits", dome);
  });
  const at = new Vector3();
  const size = new Vector3();
  const matrix = new Matrix4();
  const still = new Quaternion();
  return {
    dome,
    group,
    update(time, hatching) {
      clock.value = time;
      working.value = hatching;
      left.update(time, hatching);
      right.update(time, hatching * 0.8);
      // It never quite sits still; and hatching, it all but walks away.
      const shake = 0.0012 + 0.011 * hatching;
      body.position.set(
        Math.sin(time * 47) * shake,
        Math.abs(Math.sin(time * 31)) * shake,
        Math.cos(time * 41) * shake,
      );
      body.rotation.z = 0.022 + Math.sin(time * 37) * shake * 0.7;
      const warm = 1.4 + 0.3 * Math.sin(time * 2.1) + 2 * hatching;
      inner.material.emissiveIntensity = warm;
      outer.material.emissiveIntensity =
        warm * (Math.sin(time * 9) * Math.sin(time * 23.7) > 0.35 ? 0.15 : 0.7);
      // Bubbles from the split hose, wandering up and off on the air.
      for (let k = 0; k < strays; k += 1) {
        const life = (time * (0.16 + 0.12 * hatching) + k / strays) % 1;
        const wide = 0.022 + 0.03 * ((k * 0.618) % 1);
        at.set(
          -0.72 + Math.sin(life * 7 + k * 2.4) * 0.16 * life - 0.25 * life,
          1.34 + life * 1.5,
          0.1 + Math.cos(life * 6 + k * 1.7) * 0.2 * life,
        );
        const grown = Math.min(1, life * 9) * (life > 0.96 ? 0 : 1);
        loose.setMatrixAt(
          k,
          matrix.compose(at, still, size.setScalar(wide * grown + 1e-4)),
        );
      }
      // The drip from the thin hose: it swells, lets go, and falls into its puddle.
      const drip = (time % dripEvery) / dripEvery;
      const fall = Math.max(0, drip - 0.7) / 0.3;
      at.set(0.555, 0.88 - 0.86 * fall * fall, 0.07 + 0.35 * fall);
      loose.setMatrixAt(
        strays,
        matrix.compose(at, still, size.setScalar(0.006 + 0.018 * drip)),
      );
      loose.instanceMatrix.needsUpdate = true;
      puddle.scale.setScalar(1 + 0.07 * Math.exp(-drip * 8));
    },
  };
}
