import {
  BufferGeometry,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Matrix4,
  ShaderMaterial,
} from "three";

import { type Dance, jointNames, type Steps, stepsOf } from "./spirit-steps.ts";
import { bodies, spiritShapes } from "./spirits.ts";

// A company of ancestors, drawn at once in gold light: bright where a cheek, a fold or a hand turns away from the eye, clear through the
// middle. Each takes the steps of their dance from the picture they are written in (spirit-steps.ts).
const danced = /* glsl */ `
  uniform sampler2D uSteps;
  // Where each joint is on the body as it was made.
  uniform vec3 uPivots[${jointNames.length}];
  attribute vec4 bone;
  attribute vec4 much;
  // Which row of the steps they are in, which they are going to, how far between the two they are, and how far round the one faces from the other.
  attribute vec4 rows;
  attribute float shown;
  mat4 jointAt(int row, int at) {
    vec4 a = texelFetch(uSteps, ivec2(at * 3, row), 0);
    vec4 b = texelFetch(uSteps, ivec2(at * 3 + 1, row), 0);
    vec4 c = texelFetch(uSteps, ivec2(at * 3 + 2, row), 0);
    return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
  }
  // A turn as four numbers, and back: two of them can be gone between without anything shrinking on the way.
  vec4 turnOf(mat4 m) {
    vec4 q = vec4(m[1][2] - m[2][1], m[2][0] - m[0][2], m[0][1] - m[1][0], 1.0 + m[0][0] + m[1][1] + m[2][2]);
    if (q.w < 0.4) {
      if (m[0][0] > m[1][1] && m[0][0] > m[2][2])
        q = vec4(1.0 + m[0][0] - m[1][1] - m[2][2], m[0][1] + m[1][0], m[0][2] + m[2][0], m[1][2] - m[2][1]);
      else if (m[1][1] > m[2][2])
        q = vec4(m[0][1] + m[1][0], 1.0 + m[1][1] - m[0][0] - m[2][2], m[1][2] + m[2][1], m[2][0] - m[0][2]);
      else
        q = vec4(m[0][2] + m[2][0], m[1][2] + m[2][1], 1.0 + m[2][2] - m[0][0] - m[1][1], m[0][1] - m[1][0]);
    }
    return normalize(q);
  }
  mat3 turning(vec4 q) {
    vec3 d = q.xyz * 2.0;
    vec3 w = d * q.w;
    vec3 s = d * q.xyz;
    float xy = d.x * q.y;
    float xz = d.x * q.z;
    float yz = d.y * q.z;
    return mat3(
      1.0 - s.y - s.z, xy + w.z, xz - w.y,
      xy - w.z, 1.0 - s.x - s.z, yz + w.x,
      xz + w.y, yz - w.x, 1.0 - s.x - s.y);
  }
  mat4 about(float by) {
    float c = cos(by);
    float s = sin(by);
    return mat4(c, 0.0, -s, 0.0, 0.0, 1.0, 0.0, 0.0, s, 0.0, c, 0.0, 0.0, 0.0, 0.0, 1.0);
  }
  // Between two dances both are brought to face the same way, and then each joint goes from its place in the one to its place in the other,
  // turning as it goes: halfway between somebody and themselves turned round is nobody at all, as flat as paper.
  mat4 poseAt(float bone) {
    int at = int(bone);
    mat4 now = jointAt(int(rows.x + 0.5), at);
    if (rows.z <= 0.001) return now;
    now = about(rows.w * rows.z) * now;
    mat4 then = about(rows.w * (rows.z - 1.0)) * jointAt(int(rows.y + 0.5), at);
    vec4 from = turnOf(now);
    vec4 to = turnOf(then);
    if (dot(from, to) < 0.0) to = -to;
    mat3 turned = turning(normalize(mix(from, to, rows.z)));
    vec4 pivot = vec4(uPivots[at], 1.0);
    vec3 place = mix((now * pivot).xyz, (then * pivot).xyz, rows.z) - turned * pivot.xyz;
    return mat4(vec4(turned[0], 0.0), vec4(turned[1], 0.0), vec4(turned[2], 0.0), vec4(place, 1.0));
  }
  mat4 dancing() {
    mat4 body = poseAt(bone.x) * much.x;
    if (much.y > 0.0) body += poseAt(bone.y) * much.y;
    if (much.z > 0.0) body += poseAt(bone.z) * much.z;
    if (much.w > 0.0) body += poseAt(bone.w) * much.w;
    return instanceMatrix * body;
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

const spiritPaint = ({ picture, pivots }: Steps): ShaderMaterial =>
  new ShaderMaterial({
    depthWrite: false,
    fragmentShader,
    transparent: true,
    uniforms: {
      uBody: { value: new Color("#b8752a") },
      uGold: { value: new Color("#ffd27a") },
      uPivots: { value: pivots },
      uSteps: { value: picture },
    },
    vertexShader,
  });

// Drawn first and unseen, so each hides what is behind it and only its nearest side shows.
const spiritDepth = ({ picture, pivots }: Steps): ShaderMaterial =>
  new ShaderMaterial({
    colorWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 4,
    fragmentShader:
      "varying float vShown; void main() { if (vShown < 0.05) discard; gl_FragColor = vec4(1.0); }",
    uniforms: { uPivots: { value: pivots }, uSteps: { value: picture } },
    vertexShader: `${danced} varying float vShown; void main() { vShown = shown; gl_Position = projectionMatrix * modelViewMatrix * dancing() * vec4(position, 1.0); }`,
  });

// What one of them is doing: in a dance, so far into it, and perhaps on the way to another.
export interface Doing {
  readonly at: number;
  readonly dance: Dance;
  readonly next?: {
    readonly at: number;
    readonly dance: Dance;
    // How far into the dance they are leaving they were when they began to leave it: which way round they turn is settled then.
    readonly left: number;
    readonly much: number;
  };
}

// How far round they turn from the dance they are in to the one they are going to, the short way from where they were as they began to.
export function turnOver(steps: Steps, { at, dance, next }: Doing): number {
  if (next === undefined) return 0;
  const whole = Math.PI * 2;
  const over = steps.facing(next.dance, 0) - steps.facing(dance, next.left);
  return (
    steps.facing(next.dance, next.at) -
    steps.facing(dance, at) -
    Math.round(over / whole) * whole
  );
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
    const rows = new InstancedBufferAttribute(new Float32Array(own * 4), 4);
    const steps = stepsOf(bodies[kind] ?? "heerah");
    // The shape is shared; how each of this gathering stands is its own.
    const figure = new BufferGeometry();
    for (const [name, attribute] of Object.entries(shape.attributes))
      figure.setAttribute(name, attribute);
    figure.setIndex(shape.index);
    figure.setAttribute("shown", shown);
    figure.setAttribute("rows", rows);
    const drawn = new InstancedMesh(figure, spiritPaint(steps), own);
    const hidden = new InstancedMesh(figure, spiritDepth(steps), own);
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
    put(index, matrix, shown, doing) {
      const { at: seconds, dance, next } = doing;
      const kind = kinds[index % kinds.length];
      if (kind === undefined) return;
      const at = Math.floor(index / kinds.length);
      kind.drawn.setMatrixAt(at, matrix);
      kind.shown.setX(at, shown);
      kind.rows.setXYZW(
        at,
        kind.steps.row(dance, seconds),
        next === undefined ? 0 : kind.steps.row(next.dance, next.at),
        next?.much ?? 0,
        turnOver(kind.steps, doing),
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
