import {
  InstancedMesh,
  type Object3D,
  Matrix4,
  Mesh,
  type PerspectiveCamera,
  Vector3,
} from "three";

// Only what the camera could see is drawn. Trees, lamps and benches stand all over the island in great numbers: of each kind, the ones in
// the picture now are packed to the front and only those are asked for, along with any close behind the camera, whose shadows fall into
// it. And the small parts of far-off buildings are left out while they would be a speck.

// Smaller than this (metres across, for each metre away) is a speck.
const speck = 0.007;
const behind = 16;

export interface Eye {
  readonly at: Vector3;
  readonly way: Vector3;
  // How far to the side the picture reaches at its corners, for each metre ahead.
  readonly spread: number;
}

// Where the camera is and what it takes in, with the scene it looks at moved by `shift`.
export function eyeOf(
  camera: PerspectiveCamera,
  shift: Vector3,
  eye: Eye,
): Eye {
  const [wide = 1, , , , , high = 1] = camera.projectionMatrix.elements;
  camera.getWorldDirection(eye.way);
  eye.at.copy(camera.position).sub(shift);
  return { ...eye, spread: Math.hypot(1 / wide, 1 / high) };
}

const off = new Vector3();
export function sees(eye: Eye, middle: Vector3, round: number): boolean {
  const far = off.subVectors(middle, eye.at).length();
  if (far < behind + round) return true;
  if (round < far * speck) return false;
  const ahead = off.dot(eye.way);
  if (ahead < -round) return false;
  const aside = Math.sqrt(Math.max(0, far * far - ahead * ahead));
  return aside < ahead * eye.spread + round * (1 + eye.spread);
}

export interface Herd {
  look(eye: Eye): void;
}

// A mesh of many, each already in its place: from now on only as many as are seen.
export function herdOf(mesh: InstancedMesh): Herd {
  const matrix = new Matrix4();
  mesh.geometry.computeBoundingSphere();
  const ball = mesh.geometry.boundingSphere;
  const all = Array.from({ length: mesh.count }, (_, at) => {
    mesh.getMatrixAt(at, matrix);
    const middle = (ball?.center.clone() ?? new Vector3()).applyMatrix4(matrix);
    return {
      colour: mesh.instanceColor?.array.slice(at * 3, at * 3 + 3),
      matrix: matrix.clone(),
      middle,
      round: (ball?.radius ?? 1) * matrix.getMaxScaleOnAxis(),
    };
  });
  return {
    look(eye) {
      let many = 0;
      for (const one of all) {
        if (!sees(eye, one.middle, one.round)) continue;
        mesh.setMatrixAt(many, one.matrix);
        if (one.colour !== undefined)
          mesh.instanceColor?.set(one.colour, many * 3);
        many += 1;
      }
      mesh.count = many;
      mesh.visible = many > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
    },
  };
}

// The parts of the pieces given, each left out while it is a speck or out of the picture. (By its layer, so what the piece itself shows
// and hides is its own affair.)
export function partsOf(pieces: readonly Object3D[]): Herd {
  const parts: {
    readonly mesh: Mesh;
    readonly middle: Vector3;
    readonly round: number;
  }[] = [];
  for (const piece of pieces) {
    piece.updateMatrixWorld(true);
    piece.traverse((one) => {
      if (!(one instanceof Mesh)) return;
      const many = one instanceof InstancedMesh;
      if (many) one.computeBoundingSphere();
      else one.geometry.computeBoundingSphere();
      const ball = many ? one.boundingSphere : one.geometry.boundingSphere;
      if (ball === null) return;
      const middle = ball.center.clone().applyMatrix4(one.matrixWorld);
      const round = ball.radius * one.matrixWorld.getMaxScaleOnAxis();
      parts.push({ mesh: one, middle, round });
    });
  }
  return {
    look(eye) {
      // (With a little over, for what turns and bobs about its place.)
      for (const { mesh, middle, round } of parts)
        if (sees(eye, middle, round * 1.3 + 0.3)) mesh.layers.enable(0);
        else mesh.layers.disable(0);
    },
  };
}

// Asks each herd again only once the camera has moved or turned enough to matter.
export function createWatch(herds: readonly Herd[]): Herd {
  const at = new Vector3(Infinity, 0, 0);
  const way = new Vector3();
  let spread = 0;
  return {
    look(eye) {
      if (
        at.distanceToSquared(eye.at) < 0.6 &&
        way.dot(eye.way) > 0.9985 &&
        spread === eye.spread
      )
        return;
      at.copy(eye.at);
      way.copy(eye.way);
      ({ spread } = eye);
      const wider = { ...eye, spread: eye.spread + 0.12 };
      for (const herd of herds) herd.look(wider);
    },
  };
}
