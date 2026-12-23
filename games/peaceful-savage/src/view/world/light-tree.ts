import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { taperedTube } from "../body/tube.ts";
import { clock } from "../matter.ts";
import { noise } from "../palette.ts";

// The tree of light behind the great oval window: a sculpture as wide as the window, dark bronze boughs and leaves of lit amber glass, so
// that whoever comes home across the meadow sees the ancestor tree burning in the front of the house. Its glow is only for those outside:
// from the kitchen you see the leaves and, through them, the night.
export function buildLightTree(window: {
  readonly at: number;
  readonly high: number;
  readonly up: number;
  readonly wide: number;
}): Group {
  const group = new Group();
  group.name = "tree of light";
  const random = noise(417);
  const boughs: BufferGeometry[] = [];
  const twigs: Vector3[] = [];
  const foot = window.up - window.high + 0.06;
  const inside = (x: number, y: number, share: number): boolean =>
    ((x - window.at) / window.wide) ** 2 +
      ((y - window.up) / window.high) ** 2 <
    share * share;
  const grow = (
    from: Vector3,
    angle: number,
    long: number,
    thick: number,
    left: number,
  ): void => {
    const points = [from];
    let at = from.clone();
    let way = angle;
    for (let step = 0; step < 5; step += 1) {
      way += (random() - 0.5) * 0.34 - Math.sign(way) * 0.02;
      at = at
        .clone()
        .add(
          new Vector3(
            (Math.sin(way) * long) / 5,
            (Math.cos(way) * long) / 5,
            (random() - 0.5) * 0.035,
          ),
        );
      points.push(at);
      if (left <= 2) twigs.push(at);
    }
    boughs.push(
      taperedTube(points, {
        radius: (t) =>
          thick * (1 - t * 0.42) +
          (left === 6 ? thick * 1.1 * Math.max(0, 0.22 - t) * 4 : 0),
        sides: left > 3 ? 10 : 5,
      }),
    );
    if (left === 0) return;
    const forks = left > 4 ? 3 : 2;
    for (let k = 0; k < forks; k += 1) {
      const lean = forks === 3 ? (k - 1) * 0.78 : k === 0 ? -0.42 : 0.42;
      const next = Math.max(
        -1.75,
        Math.min(1.75, way + lean + (random() - 0.5) * 0.3),
      );
      const start = k === 1 && forks === 3 ? at : (points[4 - (k % 2)] ?? at);
      if (inside(start.x, start.y, 0.93))
        grow(
          start,
          next,
          long * (0.7 + random() * 0.14),
          thick * 0.62,
          left - 1,
        );
    }
  };
  grow(new Vector3(window.at + 0.12, foot, 0.34), 0.06, 0.92, 0.15, 6);
  for (const lean of [-1.35, -0.9, 1, 1.4])
    boughs.push(
      taperedTube(
        [0, 0.33, 0.66, 1].map(
          (t) =>
            new Vector3(
              window.at + 0.12 + lean * 0.62 * t,
              foot + 0.12 * (1 - t) ** 2 + 0.01,
              0.34 + t * 0.06,
            ),
        ),
        { radius: (t) => 0.07 * (1 - t * 0.8), sides: 7 },
      ),
    );
  const bronze = new MeshStandardMaterial({
    color: "#3a1c0b",
    emissive: "#7a2f08",
    emissiveIntensity: 0.35,
    metalness: 0.6,
    roughness: 0.45,
  });
  group.add(new Mesh(mergeGeometries(boughs) ?? new BufferGeometry(), bronze));
  // Leaves of glass.
  const leaf = new BufferGeometry();
  leaf.setAttribute(
    "position",
    new Float32BufferAttribute(
      [0, -0.5, 0, 0.26, 0.02, 0.05, 0, 0.55, 0, -0.26, 0.02, 0.05],
      3,
    ),
  );
  leaf.setIndex([0, 1, 2, 0, 2, 3]);
  leaf.computeVertexNormals();
  const glass = new MeshStandardMaterial({
    color: "#ff9d2e",
    emissive: "#ff8a1c",
    emissiveIntensity: 1.25,
    roughness: 0.3,
    side: 2,
  });
  const count = 1500;
  const leaves = new InstancedMesh(leaf, glass, count);
  const tint = new Color();
  for (let k = 0; k < count; k += 1) {
    const twig = twigs[Math.floor(random() * twigs.length)] ?? new Vector3();
    const at = twig
      .clone()
      .add(
        new Vector3(
          (random() - 0.5) * 0.3,
          (random() - 0.42) * 0.26,
          (random() - 0.5) * 0.12,
        ),
      );
    const size = inside(at.x, at.y, 0.97) ? 0.055 + random() * 0.05 : 0;
    leaves.setMatrixAt(
      k,
      new Matrix4().compose(
        at,
        new Quaternion().setFromAxisAngle(
          new Vector3(random() * 0.4, random() * 0.4, 1).normalize(),
          random() * 6.28,
        ),
        new Vector3(size, size, size),
      ),
    );
    leaves.setColorAt(
      k,
      tint.setHSL(0.075 + random() * 0.05, 1, 0.42 + random() * 0.25),
    );
  }
  group.add(leaves);
  group.add(homeGlow(window, 0.86));
  return group;
}

// The glow of home in a window, seen only from outside: from within, the glass is clear.
export function homeGlow(
  window: {
    readonly at: number;
    readonly high: number;
    readonly up: number;
    readonly wide: number;
  },
  share: number,
): Mesh {
  const glow = new Mesh(
    new PlaneGeometry(window.wide * 2, window.high * 2)
      .rotateY(Math.PI)
      .translate(window.at, window.up, 0.42),
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader: `varying vec2 vAt; uniform float savageClock; uniform float share;
void main() {
  float d = length(vAt); if (d > 1.0) discard;
  float heart = exp(-dot(vAt - vec2(0.0, 0.12), vAt - vec2(0.0, 0.12)) * 2.2);
  vec3 light = mix(vec3(0.34, 0.06, 0.008), vec3(1.0, 0.44, 0.08), heart) * (0.5 + 1.0 * heart) * (0.94 + 0.06 * sin(savageClock * 0.8));
  gl_FragColor = vec4(light, share);
  #include <colorspace_fragment>
}`,
      transparent: true,
      uniforms: { savageClock: clock, share: { value: share } },
      vertexShader: `varying vec2 vAt;
void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    }),
  );
  glow.name = "glow of home";
  return glow;
}
