import {
  BufferGeometry,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LatheGeometry,
  type Matrix4,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import type { HeroId } from "../../rules/constants.ts";
import {
  bindingsOf,
  coarser,
  people,
  placeOf,
  shapeOf,
} from "../body/people.ts";
import { noise } from "../palette.ts";

// The ancestors as they are seen when they come home: people, whole, drawn in gold light (bright where a cheek, a fold or a hand turns
// away from the eye, clear through the middle). There are three of them to look at: a mother with a great crown of hair, a father in a
// long robe with his locs standing up, and a grandmother in a tall headwrap; a gathering is made of many of each.
const vertexShader = /* glsl */ `
  #ifdef ALL_SHOWN
    const float shown = 1.0;
  #else
    attribute float shown;
  #endif
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vShown;
  void main() {
    vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    vView = -seen.xyz;
    vShown = shown;
    gl_Position = projectionMatrix * seen;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uBody;
  uniform vec3 uGold;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vShown;
  void main() {
    float facing = abs(dot(normalize(vNormal), normalize(vView)));
    float rim = pow(1.0 - facing, 1.7);
    float alpha = (0.36 + rim * 0.64) * vShown;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(mix(uBody, uGold * 2.3, rim), alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// `all` is for a shape that does not say how much of each is shown: all of it is.
export const spiritPaint = (all = false): ShaderMaterial =>
  new ShaderMaterial({
    ...(all ? { defines: { ALL_SHOWN: "" } } : {}),
    depthWrite: false,
    fragmentShader,
    transparent: true,
    uniforms: {
      uBody: { value: new Color("#b8752a") },
      uGold: { value: new Color("#ffd27a") },
    },
    vertexShader,
  });

// Drawn first and unseen, so each hides what is behind it and only its nearest side shows.
const spiritDepth = (): ShaderMaterial =>
  new ShaderMaterial({
    colorWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 4,
    fragmentShader:
      "varying float vShown; void main() { if (vShown < 0.05) discard; gl_FragColor = vec4(1.0); }",
    vertexShader:
      "attribute float shown; varying float vShown; void main() { vShown = shown; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
  });

// Only where it is and which way it faces, so shapes of every make can be joined.
function plainOf(shape: BufferGeometry): BufferGeometry {
  const plain = new BufferGeometry();
  plain.setAttribute("position", shape.getAttribute("position"));
  plain.setAttribute("normal", shape.getAttribute("normal"));
  plain.setIndex(shape.index);
  return plain;
}

const headOf = (hero: HeroId): Vector3 => {
  const person = people[hero];
  const head = bindingsOf(person).get("head")?.invert();
  const centre = placeOf(person.hair.centre);
  return head === undefined ? centre : centre.applyMatrix4(head);
};

function bodyOf(
  hero: HeroId,
  wears: readonly string[],
  fine: boolean,
): BufferGeometry[] {
  return people[hero].parts
    .filter(({ name }) => wears.includes(name))
    .map((part) =>
      plainOf(
        coarser(
          shapeOf(part, () => 0),
          (part.name === "face" ? 0.008 : 0.016) * (fine ? 1 : 3.4),
        ),
      ),
    );
}

// A shape turned on a wheel and then gathered into folds, deeper toward its hem.
function folded(
  outline: readonly (readonly [number, number])[],
  folds: number,
  deep: number,
): BufferGeometry {
  const shape = new LatheGeometry(
    outline.map(([r, y]) => new Vector2(r, y)),
    folds * 6,
  );
  const at = shape.getAttribute("position");
  const top = Math.max(...outline.map(([, y]) => y));
  const foot = Math.min(...outline.map(([, y]) => y));
  for (let i = 0; i < at.count; i += 1) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const down = (top - y) / Math.max(0.001, top - foot);
    const much =
      1 + deep * down * Math.sin(Math.atan2(z, x) * folds + Math.sin(y * 3));
    at.setXYZ(i, x * much, y, z * much * 0.86);
  }
  shape.computeVertexNormals();
  return plainOf(shape);
}

// Hair of so many tufts round a head, each standing out from it: round ones for a cloud of curls, long ones for locs.
function tufts(
  fine: boolean,
  many: number,
  size: number,
  long: number,
  far: Vector3,
  seed: number,
): BufferGeometry[] {
  const random = noise(seed);
  const up = new Vector3(0, 1, 0);
  const count = fine ? many : Math.round(many / 4);
  return Array.from({ length: count }, (_, k) => {
    const high = 1 - ((k + 0.5) / count) * 1.35;
    const a = k * 2.39996;
    const flat = Math.sqrt(Math.max(0, 1 - high * high));
    const way = new Vector3(Math.cos(a) * flat, high, Math.sin(a) * flat);
    const one = new SphereGeometry(
      size * (0.8 + random() * 0.45) * (fine ? 1 : 1.8),
      fine ? 7 : 4,
      fine ? 5 : 3,
    );
    one.scale(1, long * (0.8 + random() * 0.4), 1);
    one.applyQuaternion(new Quaternion().setFromUnitVectors(up, way));
    one.translate(way.x * far.x, way.y * far.y, way.z * far.z);
    return plainOf(one);
  });
}

const placed = (
  shapes: readonly BufferGeometry[],
  at: Vector3,
): BufferGeometry[] => shapes.map((shape) => shape.translate(at.x, at.y, at.z));

const makes: readonly ((fine: boolean) => BufferGeometry[])[] = [
  // A mother: her hair a great cloud.
  (fine) => [
    ...bodyOf("heerah", ["face", "bare", "arms", "top", "bottom"], fine),
    ...placed(
      tufts(fine, 120, 0.052, 1, new Vector3(0.19, 0.17, 0.165), 3),
      headOf("heerah").add(new Vector3(0, 0.07, -0.035)),
    ),
  ],
  // A father: a long robe, and his locs standing up.
  (fine) => [
    ...bodyOf("ali", ["face", "bare", "top"], fine),
    folded(
      [
        [0.4, 0.02],
        [0.37, 0.3],
        [0.29, 0.75],
        [0.215, 1.1],
        [0.2, 1.24],
      ],
      9,
      0.1,
    ),
    ...placed(
      tufts(fine, 70, 0.014, 5.2, new Vector3(0.13, 0.17, 0.13), 5),
      headOf("ali").add(new Vector3(0, 0.03, -0.02)),
    ),
  ],
  // A grandmother: a tall wrap round her head, and a shawl.
  (fine) => [
    ...bodyOf("heerah", ["face", "bare", "arms", "top", "bottom"], fine),
    ...placed(
      [
        folded(
          [
            [0.088, -0.005],
            [0.108, 0.03],
            [0.112, 0.08],
            [0.135, 0.15],
            [0.13, 0.22],
            [0.07, 0.27],
            [0, 0.275],
          ],
          7,
          -0.05,
        ),
      ],
      headOf("heerah").add(new Vector3(0, 0.035, -0.02)),
    ),
    folded(
      [
        [0.27, 1.02],
        [0.25, 1.16],
        [0.2, 1.31],
        [0.1, 1.41],
      ],
      8,
      0.09,
    ),
  ],
];

// One shape for each of the three, made when a gathering first needs them; far simpler ones where the picture is drawn in software.
const known = new Map<boolean, readonly BufferGeometry[]>();
export function spiritShapes(fine: boolean): readonly BufferGeometry[] {
  const made =
    known.get(fine) ??
    makes.map((make) => {
      const parts = make(fine);
      return mergeGeometries(parts) ?? parts[0] ?? new SphereGeometry(0.3);
    });
  known.set(fine, made);
  return made;
}

// So many of them together: where each stands and how much of it shows (0 to 1) are set one at a time, then drawn at once.
export interface Gathering {
  readonly group: Group;
  put(index: number, matrix: Matrix4, shown: number): void;
  settle(): void;
}

export function gather(count: number, fine: boolean): Gathering {
  const group = new Group();
  group.visible = false;
  const kinds = spiritShapes(fine).map((shape, kind, all) => {
    const own = Math.max(1, Math.ceil((count - kind) / all.length));
    const shown = new InstancedBufferAttribute(new Float32Array(own), 1);
    const figure = plainOf(shape);
    figure.setAttribute("shown", shown);
    const drawn = new InstancedMesh(figure, spiritPaint(), own);
    const hidden = new InstancedMesh(figure, spiritDepth(), own);
    hidden.instanceMatrix = drawn.instanceMatrix;
    drawn.renderOrder = 2;
    hidden.renderOrder = 1;
    for (const mesh of [hidden, drawn]) {
      mesh.name = "spirits";
      mesh.frustumCulled = false;
      group.add(mesh);
    }
    return { drawn, shown };
  });
  return {
    group,
    put(index, matrix, shown) {
      const kind = kinds[index % kinds.length];
      const at = Math.floor(index / kinds.length);
      kind?.drawn.setMatrixAt(at, matrix);
      kind?.shown.setX(at, shown);
    },
    settle() {
      for (const { drawn, shown } of kinds) {
        drawn.instanceMatrix.needsUpdate = true;
        shown.needsUpdate = true;
      }
    },
  };
}
