import {
  CatmullRomCurve3,
  InstancedMesh,
  Matrix4,
  MeshPhysicalMaterial,
  type Object3D,
  Quaternion,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";

import { sewn } from "../body/cloths.ts";
import { matter } from "../matter.ts";
import type { Tone } from "../palette.ts";
import { growing, type Root, type Scalp } from "./roots.ts";
import { chance } from "./strands.ts";
import type { Plenty, Spring } from "./clouds.ts";

// Daddy's freeform locs, standing up like a flame: each a thick twisted rope of hair that swells and narrows, curling its own way at the
// tip, dark at the root and bronze where the light reaches; a few carry a ring of gold.
const bends = 5;

function rope(seed: number, sides: number, steps: number): TubeGeometry {
  const lean = (k: number) => (chance(seed * 5 + k) - 0.5) * 2;
  const curve = new CatmullRomCurve3(
    Array.from({ length: 7 }, (_, k) => {
      const t = k / 6;
      return new Vector3(
        (Math.sin(t * 4.4 + seed) - Math.sin(seed)) * 0.075 * t +
          lean(k) * 0.03 * t,
        t * (1 - 0.12 * t * Math.abs(lean(2))),
        t * t * (0.26 + 0.3 * chance(seed + 3)) + lean(k + 9) * 0.03 * t,
      );
    }),
  );
  const shape = new TubeGeometry(curve, steps, 1, sides);
  // A tube of one width given a loc's own: lumpy, twisted, closed at the tip. Its radius is kept apart (in metres), as it is not stretched.
  const at = shape.getAttribute("position");
  const middle = new Vector3();
  const place = new Vector3();
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    curve.getPointAt(t, middle);
    for (let k = 0; k <= sides; k += 1) {
      const n = i * (sides + 1) + k;
      const round = (k / sides) * Math.PI * 2;
      const wide =
        0.052 *
        (0.82 + 0.18 * Math.sin(t * 17 + seed * 3) + 0.08 * Math.sin(t * 41)) *
        (1 + 0.1 * Math.cos(round * 2 + t * 26)) *
        Math.min(1, 0.75 + t * 2) *
        Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.8) / 0.2) ** 2.2));
      place.fromBufferAttribute(at, n).sub(middle).multiplyScalar(wide);
      at.setXYZ(n, middle.x + place.x, middle.y + place.y, middle.z + place.z);
    }
  }
  return shape;
}

// Roots far enough apart for a loc each.
function spaced(roots: readonly Root[], apart: number): readonly Root[] {
  const kept: Root[] = [];
  for (const root of roots)
    if (
      root.deep > 0.12 &&
      kept.every((other) => other.at.distanceTo(root.at) > apart)
    )
      kept.push(root);
  return kept;
}

export function locs(
  head: Object3D,
  scalp: Scalp,
  tone: Tone,
  plenty: Plenty,
): readonly Spring[] {
  const e = scalp.unit;
  const grown = spaced(scalp.roots, plenty.amount < 0.3 ? e * 0.72 : e * 0.5);
  const spring = { joint: head.clone(false), rest: new Vector3() };
  spring.joint.position.set(0, 0, 0);
  const look = matter(
    new MeshPhysicalMaterial({
      roughness: 0.78,
      sheen: 0.7,
      sheenColor: "#7a4a26",
      sheenRoughness: 0.5,
    }),
    tone,
    {
      colour: `
  float t_ = vUv.x; float wind = vUv.y * 6.2832 + t_ * 46.0;
  float cord = 0.5 + 0.5 * sin(wind * 2.0 + 2.0 * soft_(vRest * 30.0));
  float hair_ = soft_(vec3(vUv.y * 60.0 + t_ * 90.0, t_ * 24.0, 1.0));
  float high_ = cord * 0.7 + hair_ * 0.3;
  vec3 root_ = vec3(0.012, 0.006, 0.004);
  diffuseColor.rgb = mix(root_, mix(vec3(0.052, 0.022, 0.012), vec3(0.17, 0.075, 0.032), smoothstep(0.45, 1.0, t_)), smoothstep(0.02, 0.5, t_)) * (0.45 + 0.85 * high_);`,
      glow: "totalEmissiveRadiance += diffuseColor.rgb * 0.18;",
      key: "locs",
      laid: true,
      move: `
  transformed += (pull * transpose(mat3(instanceMatrix)) / 0.03) * uv.x * uv.x;
  transformed.x += sin(savageClock * 1.3 + instanceMatrix[3].x * 90.0) * 0.012 * uv.x * uv.x;`,
      surface: "normal = bent_(normal, high_ * 0.0016, 1.0);",
      uniforms: { pull: { value: spring.joint.position } },
      vertexHead: "uniform vec3 pull;",
    },
  );
  const cuffs: Matrix4[] = [];
  const matrices: Matrix4[][] = Array.from({ length: bends }, () => []);
  const ropes = matrices.map((_, k) =>
    rope(k * 3 + 1, plenty.detail < 1 ? 5 : 9, plenty.detail < 1 ? 9 : 26),
  );
  grown.forEach((root, i) => {
    const crown = Math.max(
      0,
      Math.min(1, (root.at.y - scalp.centre.y - e * 0.2) / (e * 2.4)),
    );
    const brow = Math.max(0, root.out.z) * crown;
    const along = root.out
      .clone()
      .multiplyScalar(0.85)
      .add(
        new Vector3(
          (chance(i + 1) - 0.5) * 0.5,
          0.75 + 0.5 * crown,
          -0.12 + (chance(i + 2) - 0.5) * 0.45,
        ),
      )
      .normalize();
    const long =
      e *
      (2.1 + 3.1 * crown + 1.5 * chance(i + 3) * (0.4 + crown) - 0.7 * brow);
    const matrix = growing(
      root.at.clone().addScaledVector(root.out, -0.004),
      along,
      new Vector3(root.out.x, -0.2 + chance(i + 5) * 0.8, root.out.z + 0.2),
      (chance(i + 4) - 0.5) * 2.4,
      new Vector3(e * 3.9, long, e * 3.9).multiplyScalar(
        0.9 + 0.25 * chance(i + 6),
      ),
    );
    matrices[i % bends]?.push(matrix);
    if (i % 11 === 4 && crown > 0.25) {
      const spot = new Vector3(0, 0.5, 0.05).applyMatrix4(matrix);
      cuffs.push(
        new Matrix4().compose(
          spot,
          new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), along),
          new Vector3(1, 1, 1),
        ),
      );
    }
  });
  ropes.forEach((shape, k) => {
    const mine = matrices[k] ?? [];
    const mesh = new InstancedMesh(shape, look, Math.max(1, mine.length));
    mine.forEach((matrix, i) => {
      mesh.setMatrixAt(i, matrix);
    });
    mesh.castShadow = plenty.detail > 0;
    mesh.frustumCulled = false;
    mesh.name = "locs";
    head.add(mesh);
  });
  const metal = sewn(tone).metal;
  if (metal !== undefined && cuffs.length > 0) {
    const rings = new InstancedMesh(
      new TorusGeometry(e * 0.235, e * 0.05, 8, 18).scale(1, 1, 2.6),
      metal,
      cuffs.length,
    );
    rings.geometry.setAttribute(
      "color",
      rings.geometry.getAttribute("normal").clone(),
    );
    const tint = rings.geometry.getAttribute("color");
    for (let i = 0; i < tint.count; i += 1) tint.setXYZ(i, 0.7, 0.37, 0.05);
    cuffs.forEach((matrix, i) => {
      rings.setMatrixAt(i, matrix);
    });
    head.add(rings);
  }
  return [spring];
}
