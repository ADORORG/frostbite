import {
  type BufferGeometry,
  Color,
  MeshStandardMaterial,
  type Side,
  type Texture,
  Vector3,
} from "three";

// Old rock, for a cave nobody made: walls pushed in and out in lumps and ledges, and a surface worked out point by point close to: beds laid
// down one on another, cracks, damp that shines where water runs down, a little moss by it, soot over the torches; and on some of it what
// people painted by firelight long before anybody wrestled for a living.

const hash = (x: number, y: number, z: number): number => {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43_758.5453;
  return v - Math.floor(v);
};
const smooth = (t: number): number => t * t * (3 - 2 * t);
function soft(x: number, y: number, z: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [smooth(x - i), smooth(y - j), smooth(z - k)];
  const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
  const row = (dy: number, dz: number): number =>
    mix(hash(i, j + dy, k + dz), hash(i + 1, j + dy, k + dz), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}
// Lumps and ledges at a point, about -1 to 1.
export function lumps(x: number, y: number, z: number): number {
  const broad = soft(x * 0.11, y * 0.11, z * 0.11) - 0.5;
  const mid = soft(x * 0.31 + 9, y * 0.42, z * 0.31) - 0.5;
  const fine = soft(x * 0.9, y * 1.3 + 4, z * 0.9) - 0.5;
  const ledge = Math.abs(((((y * 0.45 + broad * 3) % 1) + 1) % 1) - 0.5) - 0.25;
  return broad * 1.3 + mid * 0.75 + fine * 0.22 + ledge * 0.35;
}

// Pushes a shape's corners along `way` by its lumps, `much` metres at most.
export function weather(
  shape: BufferGeometry,
  much: number,
  way: (at: Vector3) => Vector3,
): void {
  const place = shape.getAttribute("position");
  const at = new Vector3();
  for (let n = 0; n < place.count; n += 1) {
    at.fromBufferAttribute(place, n);
    const by = lumps(at.x, at.y, at.z) * much;
    at.addScaledVector(way(at), by);
    place.setXYZ(n, at.x, at.y, at.z);
  }
  shape.computeVertexNormals();
}

export interface RockLook {
  readonly bright?: string;
  readonly dark?: string;
  // Cut into courses of great blocks (0 none, or how high a course is).
  readonly courses?: number;
  readonly side?: Side;
  // A frieze to paint along the walls (`cave-art.ts`), and where: how high its foot is and how tall it stands.
  readonly frieze?: {
    // Along the wall's x rather than its z.
    readonly across?: boolean;
    readonly high: number;
    readonly low: number;
    readonly map: Texture;
  };
  // Where a tunnel comes in, left open: its middle's height, how far round it is, and from where on (z).
  readonly hole?: {
    readonly from: number;
    readonly r: number;
    readonly y: number;
  };
}

export function rockPaint(look: RockLook = {}): MeshStandardMaterial {
  const {
    bright = "#8a7a66",
    courses = 0,
    dark = "#3a3028",
    frieze,
    hole,
  } = look;
  const made = new MeshStandardMaterial({
    metalness: 0,
    roughness: 0.92,
    ...(look.side === undefined ? {} : { side: look.side }),
  });
  made.onBeforeCompile = (shader) => {
    shader.uniforms["uBright"] = { value: new Color(bright) };
    shader.uniforms["uDark"] = { value: new Color(dark) };
    shader.uniforms["uFrieze"] = { value: frieze?.map ?? null };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vRock; varying vec3 vRockOut;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvRock = position; vRockOut = normal;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec3 vRock; varying vec3 vRockOut; uniform vec3 uBright; uniform vec3 uDark; uniform sampler2D uFrieze;
         float rh(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
         float rn(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
           return mix(mix(mix(rh(i), rh(i + vec3(1, 0, 0)), f.x), mix(rh(i + vec3(0, 1, 0)), rh(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(rh(i + vec3(0, 0, 1)), rh(i + vec3(1, 0, 1)), f.x), mix(rh(i + vec3(0, 1, 1)), rh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
         float rf(vec3 p) { return rn(p) * 0.5 + rn(p * 2.1 + 3.1) * 0.27 + rn(p * 4.3 + 7.7) * 0.15 + rn(p * 9.1) * 0.08; }
         // How high the rock stands off its own surface.
         float standsAt(vec3 p) {
           float beds = rn(vec3(p.x * 0.5, p.y * 5.5 + rn(p * 0.7) * 3.0, p.z * 0.5));
           float crack = abs(rf(p * 0.42 + 11.0) - 0.5) + 0.02 * rn(p * 3.1);
           float near2 = 1.0 - smoothstep(9.0, 26.0, length(vViewPosition));
           float h = rf(p * 1.7) * 0.6 + beds * 0.34 + rn(p * 14.0) * 0.05 * near2 - 0.15 * (1.0 - smoothstep(0.004, 0.022, crack)) * smoothstep(0.42, 0.6, rn(p * 0.8 + 21.0));
           ${
             courses > 0
               ? `float row = floor(p.y / ${courses.toFixed(2)});
           vec2 q = vec2((abs(vRockOut.x) > 0.6 ? p.z : p.x) / ${(courses * 1.7).toFixed(2)} + mod(row, 2.0) * 0.5 + rh(vec3(row, 1.0, 2.0)) * 0.3, p.y / ${courses.toFixed(2)});
           vec2 e = abs(fract(q) - 0.5);
           float joint = max(smoothstep(0.462, 0.492, e.x), smoothstep(0.44, 0.485, e.y));
           h += rh(vec3(floor(q), 4.0)) * 0.12 - joint * 0.9;`
               : ""
           }
           return h;
         }`,
      )
      .replace(
        "void main() {",
        `void main() {
         ${hole === undefined ? "" : `if (vRock.z > ${hole.from.toFixed(1)} && length(vec2(vRock.x, vRock.y - ${hole.y.toFixed(1)})) < ${hole.r.toFixed(1)}) discard;`}`,
      )
      .replace(
        "#include <color_fragment>",
        `float rockHigh = standsAt(vRock);
         float bed = rn(vec3(vRock.x * 0.2, vRock.y * 1.7 + rn(vRock * 0.4) * 1.6, vRock.z * 0.2));
         vec3 rockTint = mix(uDark, uBright, clamp(rockHigh * 0.9 + bed * 0.35 - 0.1, 0.0, 1.0));
         rockTint = mix(rockTint, rockTint * vec3(1.25, 0.86, 0.6), smoothstep(0.55, 0.8, rf(vRock * 0.33 + 5.0)) * 0.7);
         // Water runs down in streaks, and moss keeps by it.
         float damp = smoothstep(0.56, 0.7, rn(vec3(vRock.x * 0.55, vRock.y * 0.07, vRock.z * 0.55)));
         rockTint *= 1.0 - damp * 0.45;
         rockTint = mix(rockTint, vec3(0.07, 0.12, 0.035), smoothstep(0.62, 0.8, rf(vRock * 1.3 + 2.0)) * smoothstep(0.2, 0.9, damp) * 0.55);
         ${
           frieze === undefined
             ? ""
             : `if (abs(vRockOut.y) < 0.75) {
           vec2 f = vec2(${frieze.across === true ? "vRock.x" : "(vRock.z + step(0.0, vRock.x) * 37.0)"} / 30.0, (vRock.y - ${frieze.low.toFixed(1)}) / ${frieze.high.toFixed(1)});
           if (f.y > 0.0 && f.y < 1.0) {
             vec4 daub = texture2D(uFrieze, f);
             float worn = smoothstep(0.25, 0.62, rf(vRock * 2.4) + 0.12);
             rockTint = mix(rockTint, daub.rgb, daub.a * worn * 0.88);
           }
         }`
         }
         diffuseColor.rgb = rockTint;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = mix(0.96, 0.42, damp * 0.8);",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
         {
           vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition);
           vec3 r1 = cross(b, normal), r2 = cross(normal, a);
           float d = dot(a, r1);
           float calm = 0.2 / (1.0 + length(vViewPosition) * 0.03);
           float gx = clamp(dFdx(rockHigh) * calm, -length(a), length(a)), gy = clamp(dFdy(rockHigh) * calm, -length(b), length(b));
           vec3 bent = abs(d) * normal - sign(d) * (gx * r1 + gy * r2);
           if (dot(bent, bent) > 1e-20) normal = normalize(bent);
         }`,
      );
  };
  made.customProgramCacheKey = () =>
    `rock ${JSON.stringify([courses, frieze?.across, frieze?.low, frieze?.high, hole])}`;
  return made;
}
