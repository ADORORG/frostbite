import {
  BufferGeometry,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Matrix4,
  ShaderMaterial,
  type Texture,
} from "three";

import { type Dance, stepsOf } from "./spirit-steps.ts";
import { bodies, spiritShapes } from "./spirits.ts";

// A company of ancestors, drawn at once in gold light: bright where a cheek, a fold or a hand turns away from the eye, clear through the
// middle. Each takes the steps of their dance from the picture they are written in (spirit-steps.ts).
const danced = /* glsl */ `
  uniform sampler2D uSteps;
  attribute vec4 bone;
  attribute vec4 much;
  // Which row of the steps they are in, which they are going to, and how far between the two they are.
  attribute vec3 rows;
  attribute float shown;
  mat4 jointAt(int row, int at) {
    vec4 a = texelFetch(uSteps, ivec2(at * 3, row), 0);
    vec4 b = texelFetch(uSteps, ivec2(at * 3 + 1, row), 0);
    vec4 c = texelFetch(uSteps, ivec2(at * 3 + 2, row), 0);
    return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
  }
  mat4 bodyAt(float row) {
    int r = int(row + 0.5);
    return jointAt(r, int(bone.x)) * much.x + jointAt(r, int(bone.y)) * much.y
      + jointAt(r, int(bone.z)) * much.z + jointAt(r, int(bone.w)) * much.w;
  }
  mat4 dancing() {
    mat4 now = bodyAt(rows.x);
    if (rows.z > 0.001) now = now * (1.0 - rows.z) + bodyAt(rows.y) * rows.z;
    return instanceMatrix * now;
  }
`;
const vertexShader = /* glsl */ `
  ${danced}
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vShown;
  void main() {
    mat4 body = dancing();
    vec4 seen = modelViewMatrix * body * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * mat3(body) * normal);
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

const spiritPaint = (steps: Texture): ShaderMaterial =>
  new ShaderMaterial({
    depthWrite: false,
    fragmentShader,
    transparent: true,
    uniforms: {
      uBody: { value: new Color("#b8752a") },
      uGold: { value: new Color("#ffd27a") },
      uSteps: { value: steps },
    },
    vertexShader,
  });

// Drawn first and unseen, so each hides what is behind it and only its nearest side shows.
const spiritDepth = (steps: Texture): ShaderMaterial =>
  new ShaderMaterial({
    colorWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 4,
    fragmentShader:
      "varying float vShown; void main() { if (vShown < 0.05) discard; gl_FragColor = vec4(1.0); }",
    uniforms: { uSteps: { value: steps } },
    vertexShader: `${danced} varying float vShown; void main() { vShown = shown; gl_Position = projectionMatrix * modelViewMatrix * dancing() * vec4(position, 1.0); }`,
  });

// What one of them is doing: in a dance, so far into it, and perhaps on the way to another.
export interface Doing {
  readonly at: number;
  readonly dance: Dance;
  readonly next?: {
    readonly at: number;
    readonly dance: Dance;
    readonly much: number;
  };
}

// So many of them together: where each stands and how much of it shows (0 to 1) are set one at a time, then drawn at once.
export interface Gathering {
  readonly group: Group;
  // `doing` is the dance they are in and how many seconds into it, and `next` the one they are going to, so much of the way.
  put(index: number, matrix: Matrix4, shown: number, doing: Doing): void;
  settle(): void;
}

export function gather(count: number, fine: boolean): Gathering {
  const group = new Group();
  group.visible = false;
  const kinds = spiritShapes(fine).map((shape, kind, all) => {
    const own = Math.max(1, Math.ceil((count - kind) / all.length));
    const shown = new InstancedBufferAttribute(new Float32Array(own), 1);
    const rows = new InstancedBufferAttribute(new Float32Array(own * 3), 3);
    const steps = stepsOf(bodies[kind] ?? "heerah");
    // The shape is shared; how each of this gathering stands is its own.
    const figure = new BufferGeometry();
    for (const [name, attribute] of Object.entries(shape.attributes))
      figure.setAttribute(name, attribute);
    figure.setIndex(shape.index);
    figure.setAttribute("shown", shown);
    figure.setAttribute("rows", rows);
    const drawn = new InstancedMesh(figure, spiritPaint(steps.picture), own);
    const hidden = new InstancedMesh(figure, spiritDepth(steps.picture), own);
    hidden.instanceMatrix = drawn.instanceMatrix;
    drawn.renderOrder = 2;
    hidden.renderOrder = 1;
    for (const mesh of [hidden, drawn]) {
      mesh.name = "spirits";
      mesh.frustumCulled = false;
      group.add(mesh);
    }
    return { drawn, rows, shown, steps };
  });
  return {
    group,
    put(index, matrix, shown, { at: seconds, dance, next }) {
      const kind = kinds[index % kinds.length];
      if (kind === undefined) return;
      const at = Math.floor(index / kinds.length);
      kind.drawn.setMatrixAt(at, matrix);
      kind.shown.setX(at, shown);
      kind.rows.setXYZ(
        at,
        kind.steps.row(dance, seconds),
        next === undefined ? 0 : kind.steps.row(next.dance, next.at),
        next?.much ?? 0,
      );
    },
    settle() {
      for (const { drawn, rows, shown } of kinds) {
        rows.needsUpdate = true;
        drawn.instanceMatrix.needsUpdate = true;
        shown.needsUpdate = true;
      }
    },
  };
}
