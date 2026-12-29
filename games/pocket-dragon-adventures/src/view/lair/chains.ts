import {
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  TorusGeometry,
  Vector3,
} from "three";

// Heavy chain: links each through the next, laid along a line from one place to another, sagging as much as there is to spare of it.
export interface Chain {
  readonly links: InstancedMesh;
  // Hangs it between two places; `slack` is how far its middle sags (metres).
  hang(from: Vector3, to: Vector3, slack: number): void;
}

const gold = new MeshStandardMaterial({
  color: "#d9a53e",
  metalness: 1,
  roughness: 0.34,
});
const iron = new MeshStandardMaterial({
  color: "#4a4650",
  metalness: 0.9,
  roughness: 0.5,
});
const at = new Vector3();
const next = new Vector3();
const way = new Vector3();
const long = new Vector3(1, 0, 0);
const turn = new Quaternion();
const lean = new Quaternion();
const one = new Vector3(1, 1, 1);
const matrix = new Matrix4();

// `big` is how long one link is, `most` how many there may be.
export function createChain(big: number, most: number, golden = true): Chain {
  const link = new TorusGeometry(big * 0.3, big * 0.085, 7, 14).scale(
    1.35,
    1,
    1,
  );
  const links = new InstancedMesh(link, golden ? gold : iron, most);
  links.castShadow = true;
  links.frustumCulled = false;
  links.name = "chain";
  const step = big * 0.66;
  return {
    hang(from, to, slack) {
      const place = (t: number, into: Vector3): Vector3 => {
        into.lerpVectors(from, to, t);
        into.y -= slack * 4 * t * (1 - t);
        return into;
      };
      const count = Math.min(
        most,
        Math.max(2, Math.ceil(from.distanceTo(to) / step)),
      );
      links.count = count;
      for (let k = 0; k < count; k += 1) {
        const t = (k + 0.5) / count;
        place(t, at);
        place(Math.min(1, t + 0.5 / count), next);
        way.subVectors(next, at).normalize();
        turn.setFromUnitVectors(long, way);
        turn.multiply(
          lean.setFromAxisAngle(long, k % 2 === 0 ? 0.3 : 0.3 + Math.PI / 2),
        );
        links.setMatrixAt(k, matrix.compose(at, turn, one));
      }
      links.instanceMatrix.needsUpdate = true;
    },
    links,
  };
}
