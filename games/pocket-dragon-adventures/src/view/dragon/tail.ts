import {
  Bone,
  type BufferGeometry,
  Float32BufferAttribute,
  type Group,
  LineCurve3,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import type { DragonLook } from "./look.ts";
import type { Materials } from "./materials.ts";
import { mix, noise, paintByUv, shade, smooth } from "./paint.ts";
import { clump, taper } from "./shapes.ts";

// The tail: one smooth, skinned tube from the hips back to a dark tip, bending along a chain of bones, ringed with stripes, with a ridge
// of small dark spikes along its top that ride the same bones.
export const tailBones = 10;

const tailLength = (look: DragonLook): number =>
  look.kind === "tiger" ? 0.72 : 0.5;
const tailRoot = (look: DragonLook): number =>
  look.kind === "tiger" ? 0.07 : 0.062;

function tailPicture(
  look: DragonLook,
  size: number,
): ReturnType<typeof paintByUv> {
  return paintByUv(size, size, (u, v) => {
    let colour = shade(
      mix(look.fur, look.furDark, Math.abs(Math.cos(u * Math.PI)) * 0.3),
      0.93 + noise(u * 12, v * 40, 2) * 0.12,
    );
    // Rings, each a wedge: thick across the top of the tail (u near 0.5) and thinning round its underside.
    let ink = 0;
    for (let ring = 0; ring < 7; ring += 1) {
      const at = 0.1 + ring * 0.115 + 0.012 * Math.sin(u * Math.PI * 2 + ring);
      const reach = 0.03 * (0.45 + 0.55 * Math.sin(u * Math.PI));
      ink = Math.max(ink, 1 - smooth(reach * 0.6, reach, Math.abs(v - at)));
    }
    colour = mix(colour, look.stripe, ink * 0.95);
    return mix(colour, look.stripe, smooth(0.9, 0.96, v));
  });
}

// Gives each corner of the tail the two bones nearest along its length, weighted by how near.
function skin(geometry: BufferGeometry, length: number): void {
  const position = geometry.getAttribute("position");
  const indices: number[] = [];
  const weights: number[] = [];
  const step = length / tailBones;
  for (let i = 0; i < position.count; i += 1) {
    const along = Math.max(0, Math.min(length - 1e-6, -position.getZ(i)));
    const at = along / step;
    const bone = Math.min(tailBones - 1, Math.floor(at));
    const share = at - bone;
    const next = Math.min(tailBones - 1, bone + 1);
    indices.push(bone, next, 0, 0);
    weights.push(1 - share, share, 0, 0);
  }
  geometry.setAttribute("skinIndex", new Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new Float32BufferAttribute(weights, 4));
}

export function buildTail(
  look: DragonLook,
  kit: Materials,
  parent: Group,
  at: Vector3,
  detail: number,
): readonly Bone[] {
  const length = tailLength(look);
  const root = tailRoot(look);
  const tube = taper(
    new LineCurve3(new Vector3(0, 0, 0.02), new Vector3(0, 0, -length)),
    (t) => root * (1 - 0.84 * Math.pow(t, 0.9)),
    detail >= 1 ? 48 : 24,
    detail >= 1 ? 16 : 10,
  );
  // The spikes sit on the tail's top (+y) and take the dark of the tip from the tail's picture.
  const spikes: BufferGeometry[] = [];
  const count = look.kind === "tiger" ? 8 : 5;
  for (let i = 0; i < count; i += 1) {
    const t = 0.16 + (i / count) * 0.72;
    const radius = root * (1 - 0.84 * Math.pow(t, 0.9));
    const base = new Vector3(0, radius * 0.75, -t * length);
    const tall = 0.028 * (1 - t * 0.6) * (look.kind === "tiger" ? 1 : 0.7);
    spikes.push(
      clump(
        base,
        base.clone().add(new Vector3(0, tall, -tall * 0.6)),
        new Vector3(0, 0, -0.004),
        tall * 0.55,
        [1, 1, 1],
        [1, 1, 1],
        3,
      ),
    );
  }
  for (const spike of spikes) {
    const uv = spike.getAttribute("uv");
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5, 0.985);
  }
  const geometry = mergeGeometries([tube, ...spikes], false);
  if (geometry === null) throw new Error("The tail could not be put together.");
  skin(geometry, length);
  const bones: Bone[] = [];
  for (let i = 0; i < tailBones; i += 1) {
    const bone = new Bone();
    bone.position.set(0, 0, i === 0 ? 0 : -length / tailBones);
    bones[i - 1]?.add(bone);
    bones.push(bone);
  }
  const mesh = new SkinnedMesh(
    geometry,
    kit.painted(tailPicture(look, detail >= 1 ? 256 : 128)),
  );
  mesh.name = "tail";
  mesh.position.copy(at);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const first = bones[0];
  if (first !== undefined) mesh.add(first);
  mesh.bind(new Skeleton(bones));
  parent.add(mesh);
  return bones;
}
