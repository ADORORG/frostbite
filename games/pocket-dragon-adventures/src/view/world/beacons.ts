import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
  type Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// A tall light standing over a thing worth finding: soft at its edges, brightest low down, thinning away as it goes up, with a little of it
// always climbing. Those that are to show through the walls do.
export interface Beacons {
  readonly mesh: InstancedMesh;
  // Beacon `index` over `at`, this bright (0: none).
  set(index: number, at: Vector3, colour: Color, bright: number): void;
  // Once all are set; `through` for all of them to be seen through the walls.
  done(time: number, through: boolean): void;
}

const tall = 4.4;
const matrix = new Matrix4();

export function buildBeacons(count: number): Beacons {
  const plane = new PlaneGeometry(0.72, tall).translate(0, tall / 2 - 0.35, 0);
  const cross: BufferGeometry = mergeGeometries([
    plane,
    plane.clone().rotateY(Math.PI / 3),
    plane.clone().rotateY((Math.PI * 2) / 3),
  ]);
  const power = new InstancedBufferAttribute(new Float32Array(count), 1);
  cross.setAttribute("power", power);
  const look = new ShaderMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
    fragmentShader: `
varying vec2 vUv; varying vec3 vHue; varying float vPower; uniform float time;
void main() {
  float side = clamp(1.0 - abs(vUv.x * 2.0 - 1.0), 0.0, 1.0);
  float core = pow(side, 5.0);
  float up = clamp(vUv.y, 0.0, 1.0);
  float rise = 0.75 + 0.25 * sin(up * 26.0 - time * 5.0);
  float light = (pow(side, 2.0) * 0.34 + core * 0.9) * pow(1.0 - up, 1.6) * smoothstep(0.0, 0.05, up) * rise;
  gl_FragColor = vec4(mix(vHue, vec3(1.0), core * 0.55) * light * vPower, 1.0);
}`,
    side: DoubleSide,
    transparent: true,
    uniforms: { time: { value: 0 } },
    vertexShader: `
attribute float power;
varying vec2 vUv; varying vec3 vHue; varying float vPower;
void main() {
  vUv = uv; vHue = instanceColor; vPower = power;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`,
  });
  const mesh = new InstancedMesh(cross, look, count);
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
