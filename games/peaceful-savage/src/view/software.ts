import {
  InstancedMesh,
  Mesh,
  type Object3D,
  Quaternion,
  Sphere,
  Vector3,
} from "three";

// How many triangles of instances a picture drawn in software keeps.
export const softwareTriangles = 25_000;

// A picture drawn in software (no graphics card) pays for every triangle on the processor, frame after frame, so the many small things
// drawn as instances (coils of hair, blades of grass, flowers, books) are thinned to a budget of triangles: each kind keeps the same share
// of its own, so nothing goes missing, there is only less of it. Instances are laid down in no order that matters (coils and grass are
// scattered at random), so keeping the first of them keeps an even scatter.
export function thinInstances(root: Object3D, budget: number): number {
  const meshes: { mesh: InstancedMesh; each: number }[] = [];
  root.traverse((part) => {
    if (!(part instanceof InstancedMesh)) return;
    const geometry = part.geometry;
    const corners =
      geometry.index?.count ?? geometry.getAttribute("position").count;
    meshes.push({ each: corners / 3, mesh: part });
  });
  const total = meshes.reduce(
    (sum, { each, mesh }) => sum + each * mesh.count,
    0,
  );
  if (total <= budget) return total;
  const share = budget / total;
  let kept = 0;
  for (const { each, mesh } of meshes) {
    mesh.count = Math.max(
      Math.min(mesh.count, 1),
      Math.round(mesh.count * share),
    );
    kept += each * mesh.count;
  }
  return kept;
}

// The ink lines drawn round the family and the furniture: each is its shape drawn a second time, so in software they are left out (the
// picture loses its outlines and keeps its speed).
export function dropInk(root: Object3D): number {
  let dropped = 0;
  root.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const material: unknown = part.material;
    if (
      typeof material === "object" &&
      material !== null &&
      "customProgramCacheKey" in material &&
      typeof material.customProgramCacheKey === "function" &&
      String(material.customProgramCacheKey()).startsWith("savage-ink")
    ) {
      part.visible = false;
      dropped += 1;
    }
  });
  return dropped;
}

// How far the camera sees in software, in metres: what lies wholly further off is not drawn (the night's fog hides it).
export const softwareSight = 24;
// How many parts a frame in software brings into the picture while it warms up: each part's shape and pictures are handed to the
// graphics the first time it is drawn, which in software takes long enough that handing all of them over in one frame holds the page.
export const softwareWarming = 40;
// A part this wide (in metres) or wider is a landmark, drawn however far off.
const landmark = 6;

// Keeps the camera from drawing a small thing wholly further off than `sight` (each part is checked by the sphere round it, where it is now, so
// moving parts are seen where they go), and brings the parts in `warming` at a time over the first frames. Parts not drawn are put on a
// layer the camera does not look at, which nothing else in the game uses.
export function createSight(
  root: Object3D,
  sight: number,
  warming = Number.POSITIVE_INFINITY,
): (camera: Object3D) => number {
  const parts: { part: Mesh; sphere: Sphere }[] = [];
  root.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    if (part instanceof InstancedMesh) part.computeBoundingSphere();
    else part.geometry.computeBoundingSphere();
    const sphere =
      part instanceof InstancedMesh
        ? part.boundingSphere
        : part.geometry.boundingSphere;
    parts.push({ part, sphere: sphere ?? new Sphere() });
  });
  const centre = new Vector3();
  const eye = new Vector3();
  const at = new Vector3();
  const turn = new Quaternion();
  const scale = new Vector3();
  let warm = 0;
  return (camera) => {
    camera.getWorldPosition(eye);
    warm += warming;
    let hidden = 0;
    parts.forEach(({ part, sphere }, index) => {
      centre.copy(sphere.center).applyMatrix4(part.matrixWorld);
      part.matrixWorld.decompose(at, turn, scale);
      const reach = sphere.radius * Math.max(scale.x, scale.y, scale.z);
      // Big things (the house, the tree, the hill, the meadow) are always drawn: they are few, and the picture is lost without them.
      const out =
        index >= warm ||
        (reach < landmark && centre.distanceTo(eye) - reach > sight);
      part.layers.set(out ? 1 : 0);
      if (out) hidden += 1;
    });
    return hidden;
  };
}
