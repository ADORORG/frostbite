import {
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Crystals as they grow: clusters of six-sided prisms with pointed tips, a tall one in the middle and smaller ones leaning out round it,
// all from one root. A field of them is one instanced mesh, each cluster set on a surface (its root there, growing along the surface's
// way out), turned and sized its own way.

// A steady scatter (the same every time): 0 to 1.
export const scatter = (n: number): number => {
  const v = Math.sin(n * 12.9898) * 43_758.5453;
  return v - Math.floor(v);
};

function prism(radius: number, height: number): BufferGeometry {
  const body = new CylinderGeometry(radius, radius * 1.1, height, 6);
  body.translate(0, height / 2, 0);
  const tip = new ConeGeometry(radius, radius * 2.2, 6);
  tip.translate(0, height + radius * 1.1, 0);
  return mergeGeometries([body.toNonIndexed(), tip.toNonIndexed()]) ?? body;
}

// One cluster, about a metre across, growing up the y axis from the origin.
export function clusterShape(): BufferGeometry {
  const parts: BufferGeometry[] = [prism(0.16, 1.1)];
  const lean = new Matrix4();
  for (let n = 0; n < 6; n += 1) {
    const part = prism(
      0.07 + scatter(n + 2) * 0.07,
      0.35 + scatter(n + 9) * 0.5,
    );
    const turn = (n / 6) * Math.PI * 2 + scatter(n) * 0.6;
    lean.makeRotationFromQuaternion(
      new Quaternion().setFromAxisAngle(
        new Vector3(Math.cos(turn), 0, Math.sin(turn)),
        0.45 + scatter(n + 5) * 0.4,
      ),
    );
    part.applyMatrix4(lean);
    part.translate(Math.sin(turn) * 0.12, 0, -Math.cos(turn) * 0.12);
    parts.push(part);
  }
  return mergeGeometries(parts) ?? parts[0] ?? prism(0.16, 1.1);
}

export interface CrystalSpot {
  readonly at: Vector3;
  // The way out of the surface the cluster grows from.
  readonly out: Vector3;
  readonly size: number;
}

export function crystalField(
  spots: readonly CrystalSpot[],
  colour: string,
  strength = 0.45,
): InstancedMesh {
  // Lit from inside but still faceted: each face catches the light its own way, and the glow comes through.
  const paint = new MeshStandardMaterial({
    color: new Color(colour).multiplyScalar(0.55),
    emissive: new Color(colour),
    emissiveIntensity: strength,
    flatShading: true,
    metalness: 0.25,
    roughness: 0.12,
  });
  // Deeper in the middle of a face than at its edge, and no two faces alike, as light is in a real one.
  paint.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `float lean_ = 1.0 - abs(dot(normal, normalize(vViewPosition)));
       float face_ = fract(sin(dot(floor(normal * 6.0), vec3(12.9, 78.2, 37.7))) * 437.5);
       totalEmissiveRadiance *= 0.12 + 2.6 * lean_ * lean_ + 0.9 * face_ * face_;`,
    );
  };
  paint.customProgramCacheKey = () => "crystal";
  const field = new InstancedMesh(clusterShape(), paint, spots.length);
  const place = new Object3D();
  const up = new Vector3(0, 1, 0);
  spots.forEach((spot, n) => {
    place.position.copy(spot.at);
    place.quaternion.setFromUnitVectors(up, spot.out.clone().normalize());
    place.rotateY(scatter(n * 3.1) * Math.PI * 2);
    place.scale.setScalar(spot.size);
    place.updateMatrix();
    field.setMatrixAt(n, place.matrix);
  });
  return field;
}
