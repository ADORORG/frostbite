import {
  CircleGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  type BufferGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { heightAt } from "../world/relief.ts";

// Wet paw prints: for a few steps after the dragon has walked through water it leaves dark wet prints, left and right, each a pad and
// three toes, drying away over a few seconds.
export interface Prints {
  readonly group: Group;
  // A foot comes down at `at` (metres) facing `facing` (radians): wet if it is in water, printing if it is still wet.
  step(at: Vector3, facing: number, inWater: boolean): void;
  update(dt: number): void;
}

const count = 24;
const dryingSeconds = 6;
const wetSteps = 8;

function paw(): BufferGeometry {
  const parts = [
    new CircleGeometry(0.05, 10).scale(1, 0.85, 1),
    new CircleGeometry(0.02, 8).translate(-0.045, 0.06, 0),
    new CircleGeometry(0.022, 8).translate(0, 0.075, 0),
    new CircleGeometry(0.02, 8).translate(0.045, 0.06, 0),
  ].map((part) => part.toNonIndexed());
  return (
    mergeGeometries(parts) ??
    parts[0] ??
    new CircleGeometry(0.05)
  ).rotateX(-Math.PI / 2);
}

export function createPrints(): Prints {
  const group = new Group();
  group.name = "prints";
  const shape = paw();
  const prints = Array.from({ length: count }, () => {
    const material = new MeshBasicMaterial({
      color: "#06090b",
      depthWrite: false,
      opacity: 0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      transparent: true,
    });
    const mesh = new Mesh(shape, material);
    mesh.visible = false;
    group.add(mesh);
    return { age: 99, material, mesh };
  });
  let wet = 0;
  let next = 0;
  let side = 1;
  return {
    group,
    step(at, facing, inWater) {
      if (inWater) {
        wet = wetSteps;
        return;
      }
      if (wet <= 0) return;
      wet -= 1;
      side = -side;
      const print = prints[next % count];
      next += 1;
      if (print === undefined) return;
      print.age = 0;
      print.mesh.visible = true;
      print.mesh.position.set(
        at.x + Math.cos(facing) * 0.09 * side,
        heightAt(at.x, at.z) + 0.006,
        at.z + Math.sin(facing) * 0.09 * side,
      );
      print.mesh.rotation.set(0, -facing, 0);
      print.mesh.scale.setScalar(1.6 + 0.1 * side);
      print.material.opacity = 0.2 + 0.06 * wet;
    },
    update(dt) {
      for (const print of prints) {
        if (!print.mesh.visible) continue;
        print.age += dt;
        const left = 1 - print.age / dryingSeconds;
        if (left <= 0) print.mesh.visible = false;
        else
          print.material.opacity = Math.min(print.material.opacity, 0.7 * left);
      }
    },
  };
}
