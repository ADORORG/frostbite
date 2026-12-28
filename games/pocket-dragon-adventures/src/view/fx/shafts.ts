import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";

// Shafts of cold daylight falling through the cracks in the vaults onto the floor of the Beam Hall, the Crossing and the shrine: soft
// cones of light, brightest near the top and at their middle, fading at their edges and toward the floor, with dust turning in them.
const vertex = /* glsl */ `
  varying float vUp;
  varying float vFacing;
  void main() {
    vUp = uv.y;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec3 toEye = normalize(cameraPosition - world.xyz);
    vec3 normal = normalize(mat3(modelMatrix) * normal);
    vFacing = abs(dot(toEye, normal));
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragment = /* glsl */ `
  uniform vec3 colour;
  uniform float strength;
  varying float vUp;
  varying float vFacing;
  void main() {
    float a = pow(max(vFacing, 0.0), 2.2) * (0.25 + 0.75 * vUp) * smoothstep(0.0, 0.25, vUp) * strength;
    gl_FragColor = vec4(colour * a, 1.0);
  }
`;

export interface Shaft {
  readonly mesh: Mesh;
  // How bright it is (0 gone).
  shine(strength: number): void;
}

export function lightShaft(
  top: Vector3,
  height: number,
  spread: number,
  colour: string,
  strength: number,
): Shaft {
  const uniforms = {
    colour: { value: new Color(colour) },
    strength: { value: strength },
  };
  const material = new ShaderMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    fragmentShader: fragment,
    side: DoubleSide,
    transparent: true,
    uniforms,
    vertexShader: vertex,
  });
  const mesh = new Mesh(
    new CylinderGeometry(spread * 0.3, spread, height, 28, 1, true),
    material,
  );
  mesh.position.set(top.x, top.y - height / 2, top.z);
  mesh.renderOrder = 8;
  return {
    mesh,
    shine(value) {
      uniforms.strength.value = value;
      mesh.visible = value > 0;
    },
  };
}

// Where the shafts fall, in metres: over where the dragon arrives, the middle of the Beam Hall, the Crossing's rune stone and the nest.
export function buildShafts(): {
  readonly group: Group;
  readonly shafts: readonly Shaft[];
  readonly dust: readonly Vector3[];
} {
  const group = new Group();
  group.name = "shafts";
  const tops = [
    new Vector3(0, 6.4, 6),
    new Vector3(0, 6.4, -2),
    new Vector3(0, 5.9, -20),
    new Vector3(0, 7.4, -40),
  ];
  const shafts = tops.map((top, index) =>
    lightShaft(
      top,
      top.y,
      index === 3 ? 3.2 : 2.4,
      "#bdeff2",
      index === 0 ? 0.42 : 0.3,
    ),
  );
  for (const shaft of shafts) group.add(shaft.mesh);
  return { dust: tops, group, shafts };
}
