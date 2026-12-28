import {
  BufferGeometry,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Matrix4,
  MeshDepthMaterial,
  MeshStandardMaterial,
  RGBADepthPacking,
  type WebGLProgramParametersWithUniforms,
} from "three";

import type { PackedPerson } from "../pack.ts";
import { jointNames, type Steps, stepsOf, tallest } from "./steps.ts";

// A crowd, drawn at once: one call for each kind of figure in it, however many there are. Each takes the steps of what they are doing from
// the picture those are written in (`steps.ts`), and carries only which row they are in, which they are going to, how much of them shows,
// and the colours of their own skin, hair and clothes. They stand in the same light, fog and shadow as everything else.

export interface Kind {
  readonly figure: BufferGeometry;
  readonly packed: PackedPerson;
}
export interface Colours {
  readonly bottom: string;
  readonly hair: string;
  readonly skin: string;
  readonly top: string;
}
export interface Dancing {
  // Seconds into it.
  readonly at: number;
  readonly dance: string;
  readonly next?: {
    readonly at: number;
    readonly dance: string;
    readonly much: number;
  };
}
export interface Company {
  readonly group: Group;
  // Draws one of them this frame: where they stand, how much of them shows (0 to 1), and what they are doing. Whoever is not put is not
  // drawn, and costs nothing.
  put(
    index: number,
    colours: Colours,
    matrix: Matrix4,
    shown: number,
    doing: Dancing,
  ): void;
  settle(): void;
  // The steps of whoever is at `index`: how far a round of each carries them, and how long it lasts.
  stepsFor(index: number): Steps;
  dispose(): void;
}

const danced = /* glsl */ `
  uniform sampler2D uSteps;
  attribute vec4 bone;
  attribute vec4 much;
  // Which row of the steps they are in, which they are going to, how far between the two they are, and how much of them shows.
  attribute vec4 rows;
  mat4 jointAt(ivec2 row, int at) {
    vec4 a = texelFetch(uSteps, row + ivec2(at * 3, 0), 0);
    vec4 b = texelFetch(uSteps, row + ivec2(at * 3 + 1, 0), 0);
    vec4 c = texelFetch(uSteps, row + ivec2(at * 3 + 2, 0), 0);
    return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
  }
  mat4 bodyAt(float row) {
    int at = int(row + 0.5);
    ivec2 r = ivec2((at / ${String(tallest)}) * ${String(jointNames.length * 3)}, at % ${String(tallest)});
    return jointAt(r, int(bone.x)) * much.x + jointAt(r, int(bone.y)) * much.y
      + jointAt(r, int(bone.z)) * much.z + jointAt(r, int(bone.w)) * much.w;
  }
  mat4 dancing() {
    mat4 now = bodyAt(rows.x);
    if (rows.z > 0.001) now = now * (1.0 - rows.z) + bodyAt(rows.y) * rows.z;
    return now;
  }
  varying float vShown;
`;
const painted = /* glsl */ `
  attribute vec4 tint;
  attribute vec3 ownTop;
  attribute vec3 ownBottom;
  attribute vec3 ownSkin;
  attribute vec3 ownHair;
  varying vec3 vPaint;
`;
// Coming and going, they are drawn through a screen, so they need no sorting.
const screened = `
  if (vShown < 0.99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= vShown) discard;
`;

const taught = (
  shader: WebGLProgramParametersWithUniforms,
  steps: Steps,
): void => {
  shader.uniforms["uSteps"] = { value: steps.picture };
  shader.fragmentShader = shader.fragmentShader
    .replace("void main() {", "varying float vShown;\nvoid main() {" + screened)
    .replace("#include <common>", "#include <common>");
};

function paintOf(steps: Steps): MeshStandardMaterial {
  const made = new MeshStandardMaterial({ metalness: 0, roughness: 0.82 });
  made.onBeforeCompile = (shader) => {
    taught(shader, steps);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${danced}${painted}`)
      .replace(
        "#include <beginnormal_vertex>",
        `mat4 body = dancing();
         vShown = rows.w;
         vPaint = tint.a < 0.5 ? tint.rgb : tint.a < 1.5 ? ownTop : tint.a < 2.5 ? ownBottom : tint.a < 3.5 ? ownSkin : ownHair;
         vec3 objectNormal = mat3(body) * normal;`,
      )
      .replace(
        "#include <begin_vertex>",
        "vec3 transformed = (body * vec4(position, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPaint;")
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb *= vPaint;",
      );
  };
  made.customProgramCacheKey = () => "company";
  return made;
}

function shadowOf(steps: Steps): MeshDepthMaterial {
  const made = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  made.onBeforeCompile = (shader) => {
    taught(shader, steps);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${danced}`)
      .replace(
        "#include <begin_vertex>",
        "vShown = rows.w; vec3 transformed = (dancing() * vec4(position, 1.0)).xyz;",
      );
  };
  made.customProgramCacheKey = () => "company-shadow";
  return made;
}

// Each colour, read once.
const dyed = new Map<string, Color>();
const dyeOf = (colour: string): Color => {
  const known = dyed.get(colour) ?? new Color(colour);
  dyed.set(colour, known);
  return known;
};

type Own = "ownBottom" | "ownHair" | "ownSkin" | "ownTop" | "rows";

export function createCompany(
  count: number,
  kinds: readonly Kind[],
  shadows = true,
): Company {
  const group = new Group();
  group.name = "company";
  const drawn = kinds.map(({ figure, packed }, kind) => {
    const many = Math.max(1, Math.ceil((count - kind) / kinds.length));
    const steps = stepsOf(packed);
    // The shape is shared; how each of this company stands is its own.
    const shape = new BufferGeometry();
    for (const [name, attribute] of Object.entries(figure.attributes))
      shape.setAttribute(name, attribute);
    shape.setIndex(figure.index);
    const given = (size: number): InstancedBufferAttribute =>
      new InstancedBufferAttribute(new Float32Array(many * size), size);
    const theirs: Readonly<Record<Own, InstancedBufferAttribute>> = {
      ownBottom: given(3),
      ownHair: given(3),
      ownSkin: given(3),
      ownTop: given(3),
      rows: given(4),
    };
    for (const [name, attribute] of Object.entries(theirs))
      shape.setAttribute(name, attribute);
    const mesh = new InstancedMesh(shape, paintOf(steps), many);
    mesh.customDepthMaterial = shadowOf(steps);
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return { many: 0, mesh, steps, theirs };
  });
  const kindOf = (index: number) => drawn[index % drawn.length];
  return {
    dispose() {
      for (const { mesh } of drawn) mesh.dispose();
    },
    group,
    put(index, colours, matrix, shown, { at: seconds, dance, next }) {
      const kind = kindOf(index);
      if (kind === undefined || shown <= 0.01) return;
      const { mesh, steps, theirs } = kind;
      const row = steps.row(dance, seconds);
      if (row < 0 || kind.many >= mesh.instanceMatrix.count) return;
      const at = kind.many;
      kind.many += 1;
      mesh.setMatrixAt(at, matrix);
      const to = next === undefined ? -1 : steps.row(next.dance, next.at);
      theirs.rows.setXYZW(
        at,
        row,
        Math.max(0, to),
        to < 0 ? 0 : (next?.much ?? 0),
        shown,
      );
      const set = (name: Own, colour: string): void => {
        const { b, g, r } = dyeOf(colour);
        theirs[name].setXYZ(at, r, g, b);
      };
      set("ownTop", colours.top);
      set("ownBottom", colours.bottom);
      set("ownSkin", colours.skin);
      set("ownHair", colours.hair);
    },
    settle() {
      for (const kind of drawn) {
        kind.mesh.count = kind.many;
        kind.mesh.visible = kind.many > 0;
        kind.many = 0;
        kind.mesh.instanceMatrix.needsUpdate = true;
        for (const one of Object.values(kind.theirs)) one.needsUpdate = true;
      }
    },
    stepsFor: (index) => {
      const kind = kindOf(index);
      if (kind === undefined) throw new RangeError("no such person");
      return kind.steps;
    },
  };
}
