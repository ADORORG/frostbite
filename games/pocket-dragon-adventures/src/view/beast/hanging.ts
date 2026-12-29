import { Matrix4, type Object3D, Quaternion, Vector3 } from "three";

// Something heavy hanging from a dragon's neck. Its top stays where it is fastened; the rest of it always hangs down, whatever way the dragon
// is turned, lags behind as it runs, swings when it stops, and rests on its chest rather than going into it.
export interface Hanging {
  update(dt: number): void;
}

const top = new Vector3();
const out = new Vector3();
const way = new Vector3();
const gone = new Vector3();
const side = new Vector3();
const size = new Vector3();
const turn = new Quaternion();
const basis = new Matrix4();
const pull = 6;

// `faces` is the way its front faces at rest in its parent's frame, and `long` how far below its top its weight is.
export function hangLoose(
  object: Object3D,
  faces: Vector3,
  long: number,
  clear = 0.12,
): Hanging {
  const at = new Vector3();
  const was = new Vector3();
  const before = new Vector3();
  let started = false;
  return {
    update(dt) {
      const { parent } = object;
      if (parent === null) return;
      parent.updateWorldMatrix(true, false);
      top.copy(object.position).applyMatrix4(parent.matrixWorld);
      parent.getWorldQuaternion(turn);
      out.copy(faces).applyQuaternion(turn).normalize();
      const reach = long * parent.getWorldScale(size).x;
      if (!started || at.distanceTo(top) > reach * 6) {
        started = true;
        at.copy(top).y -= reach;
        was.copy(at);
        before.copy(top);
      }
      // It goes with the dragon, all but a little of the way: that little is what sets it swinging.
      gone.subVectors(top, before).multiplyScalar(0.86);
      before.copy(top);
      at.add(gone);
      was.add(gone);
      const steps = 3;
      const h = Math.min(0.05, Math.max(0, dt)) / steps;
      for (let k = 0; k < steps; k += 1) {
        gone.subVectors(at, was).multiplyScalar(0.94);
        was.copy(at);
        at.add(gone);
        at.y -= pull * h * h;
        way.subVectors(at, top);
        // Its chest is in the way.
        const into = clear * reach - way.dot(out);
        if (into > 0) way.addScaledVector(out, into);
        at.copy(top).add(way.normalize().multiplyScalar(reach));
      }
      way.negate().normalize();
      out.addScaledVector(way, -out.dot(way));
      if (out.lengthSq() < 1e-6) return;
      out.normalize();
      side.crossVectors(way, out);
      object.quaternion
        .setFromRotationMatrix(basis.makeBasis(side, way, out))
        .premultiply(turn.invert());
    },
  };
}
