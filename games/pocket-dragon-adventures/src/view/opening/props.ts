import {
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";

import { ease } from "../beast/stance.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import {
  crashAt,
  rubbleBurstAt,
  rubbleZ,
  vinesBurstAt,
  vinesZ,
} from "./plan.ts";

// The opening's set pieces: the burning tree that crashes down behind the sleepers, the curtain of burning vines and the heap of rubble
// across the path that the flyers blast through (the vines flare and fall away, the rubble flies apart).
export interface IntroProps {
  readonly group: Group;
  // Moves them to `t`; returns how hard the camera should shake.
  update(t: number, fire: Particles, dust: Particles): number;
  dispose(): void;
}

const strands = 56;
const chunks = 14;
const spot = new Vector3();
const push = new Vector3();
const place = new Matrix4();
const turn = new Quaternion();
const size = new Vector3();

export function buildIntroProps(): IntroProps {
  const group = new Group();
  const bark = new MeshStandardMaterial({
    color: "#2a1a10",
    emissive: "#ff5a14",
    emissiveIntensity: 0.6,
    roughness: 0.95,
  });
  const vine = new MeshStandardMaterial({
    color: "#24361a",
    emissive: "#ff5a14",
    emissiveIntensity: 0.15,
    roughness: 0.95,
  });
  const rock = new MeshStandardMaterial({ color: "#4a4744", roughness: 0.95 });
  // The tree: a trunk hinged at its foot, standing until the crash.
  const tree = new Group();
  tree.position.set(1.7, 0, -10.7);
  const trunk = new Mesh(
    new CylinderGeometry(0.16, 0.26, 5, 8).translate(0, 2.5, 0),
    bark,
  );
  tree.add(trunk);
  // The vines: strands hung from a bar between two trees across the path.
  const vines = new InstancedMesh(
    new CylinderGeometry(0.011, 0.016, 1, 5).translate(0, -0.5, 0),
    vine,
    strands,
  );
  const bar = new Mesh(
    new CylinderGeometry(0.08, 0.08, 3.6, 6).rotateZ(Math.PI / 2),
    bark,
  );
  bar.position.set(0, 2.3, vinesZ);
  // The rubble: chunks heaped across the path.
  const rubble = new InstancedMesh(
    new DodecahedronGeometry(0.3, 0),
    rock,
    chunks,
  );
  const heap = Array.from({ length: chunks }, (_, k) => ({
    at: new Vector3(
      ((k % 5) - 2) * 0.55,
      0.2 + Math.floor(k / 5) * 0.35,
      rubbleZ + (k % 2) * 0.2,
    ),
    away: new Vector3(((k % 5) - 2) * 1.6, 2.2 + (k % 3), 1.5 + (k % 4) * 0.6),
    size: 0.7 + (k % 3) * 0.25,
  }));
  group.add(tree, vines, bar, rubble);
  let burstVines = false;
  let burstRubble = false;
  return {
    dispose() {
      group.traverse((part) => {
        if (part instanceof Mesh) part.geometry.dispose();
      });
      for (const material of [bark, vine, rock]) material.dispose();
    },
    group,
    update(t, fire, dust) {
      let shake = 0;
      // The tree tips over and lands behind the sleepers, scattering sparks.
      const fall = ease((t - crashAt + 0.45) / 0.45);
      tree.rotation.z = (Math.PI / 2 - 0.12) * fall;
      bark.emissiveIntensity = 0.5 + 0.3 * Math.sin(t * 9);
      if (t > crashAt && t < crashAt + 0.12) {
        for (let k = 0; k < 10; k += 1) {
          push.set(Math.sin(k * 2.1) * 3, 2.5 + (k % 3), Math.cos(k * 1.7) * 2);
          fire.emit(
            spot.set(0.2 - k * 0.25, 0.2, -10.6),
            push,
            sprays.ember,
            0.4,
          );
        }
        dust.emit(
          spot.set(0, 0.3, -10.4),
          push.set(0, 1, 1),
          sprays.smoke,
          0.6,
        );
      }
      if (t > crashAt && t < crashAt + 0.6) shake = 0.05;
      // The vines hang and flicker with fire, then flare and fall away.
      const gone = ease((t - vinesBurstAt) / 0.4);
      for (let s = 0; s < strands; s += 1) {
        const x = -1.6 + (s / (strands - 1)) * 3.2;
        const long = 1.4 + 0.6 * Math.abs(Math.sin(s * 3.7));
        const sway = 0.08 * Math.sin(t * 3 + s);
        size.set(1, long * (1 - gone), 1);
        place.compose(
          spot.set(x, 2.3 - gone * 1.2, vinesZ),
          turn.setFromAxisAngle(push.set(0, 0, 1), sway),
          size,
        );
        vines.setMatrixAt(s, place);
      }
      vines.instanceMatrix.needsUpdate = true;
      vine.emissiveIntensity =
        0.12 + 0.25 * Math.max(0, Math.sin(t * 7)) + 2 * gone;
      if (t >= vinesBurstAt && !burstVines) {
        burstVines = true;
        for (let k = 0; k < 30; k += 1) {
          push.set((k - 15) * 0.25, 1.5 + (k % 4), 0.8);
          fire.emit(
            spot.set((k - 15) * 0.11, 1.6, vinesZ),
            push,
            k % 2 === 0 ? sprays.breath : sprays.cinder,
            0.4,
          );
        }
        shake = 0.04;
      }
      // The rubble sits until blasted, then flies apart and falls.
      const flown = Math.max(0, t - rubbleBurstAt);
      heap.forEach((chunk, k) => {
        spot.copy(chunk.at).addScaledVector(chunk.away, flown);
        spot.y = Math.max(-1, spot.y - 4.9 * flown * flown);
        place.compose(
          spot,
          turn.setFromAxisAngle(
            push.set(1, 0.4, 0.2).normalize(),
            flown * 6 + k,
          ),
          size.setScalar(chunk.size),
        );
        rubble.setMatrixAt(k, place);
      });
      rubble.instanceMatrix.needsUpdate = true;
      if (t >= rubbleBurstAt && !burstRubble) {
        burstRubble = true;
        for (let k = 0; k < 24; k += 1)
          fire.emit(
            spot.set((k - 12) * 0.15, 0.6, rubbleZ),
            push.set((k - 12) * 0.3, 2 + (k % 3), 1),
            sprays.breath,
            0.4,
          );
        for (let k = 0; k < 6; k += 1)
          dust.emit(
            spot.set((k - 3) * 0.4, 0.5, rubbleZ),
            push.set(0, 1, 0.5),
            sprays.smoke,
            0.6,
          );
        shake = 0.06;
      }
      if (t < vinesBurstAt) burstVines = false;
      if (t < rubbleBurstAt) burstRubble = false;
      return shake;
    },
  };
}
