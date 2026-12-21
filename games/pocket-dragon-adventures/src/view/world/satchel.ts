import {
  CylinderGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from "three";

import { satchelSpot } from "../../rules/satchel.ts";
import type { PlayState } from "../../rules/types.ts";
import { halo } from "./relics.ts";
import { heightAt } from "./relief.ts";

// The satchel of $DUN in the shrine's corner: a fat leather bag tied at the neck with rope, a gold coin badge on its front, its flap
// bursting open and coins spilling out round it in a heap, all in a warm gold glow. Picked up, it hops up, spins and shrinks away into
// the dragon (and the page flies its coins to the backpack).
export interface Satchel {
  readonly group: Group;
  update(state: PlayState, time: number): void;
}

const gone = 0.7;

export function buildSatchel(): Satchel {
  const group = new Group();
  group.name = "satchel";
  const leather = new MeshStandardMaterial({
    color: "#7a4a24",
    roughness: 0.78,
  });
  const gold = new MeshStandardMaterial({
    color: "#ffd25a",
    emissive: "#a8661a",
    emissiveIntensity: 0.55,
    metalness: 0.85,
    roughness: 0.28,
  });
  const bag = new Group();
  const body = new Mesh(new SphereGeometry(1, 24, 16), leather);
  body.scale.set(0.36, 0.32, 0.3);
  body.position.y = 0.3;
  const neck = new Mesh(new CylinderGeometry(0.1, 0.16, 0.16, 16), leather);
  neck.position.y = 0.62;
  const rope = new Mesh(
    new TorusGeometry(0.11, 0.022, 8, 20),
    new MeshStandardMaterial({ color: "#c8a46a", roughness: 0.9 }),
  );
  rope.rotation.x = Math.PI / 2;
  rope.position.y = 0.6;
  const mouth = new Mesh(
    new SphereGeometry(0.13, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    gold,
  );
  mouth.position.y = 0.68;
  const badge = new Mesh(new CylinderGeometry(0.09, 0.09, 0.02, 24), gold);
  badge.rotation.x = Math.PI / 2;
  badge.position.set(0, 0.32, 0.29);
  bag.add(body, neck, rope, mouth, badge);
  // The coins spilled round it.
  const coins = new InstancedMesh(
    new CylinderGeometry(0.05, 0.05, 0.012, 16),
    gold,
    22,
  );
  const place = new Matrix4();
  const tilt = new Euler();
  for (let k = 0; k < 22; k += 1) {
    const a = k * 2.39;
    const r = 0.28 + (k % 5) * 0.07;
    place.makeRotationFromEuler(
      tilt.set(0.2 * Math.sin(k), a, 0.3 * Math.cos(k * 1.7)),
    );
    place.setPosition(
      Math.cos(a) * r,
      0.01 + (k % 3) * 0.012,
      Math.sin(a) * r + 0.12,
    );
    coins.setMatrixAt(k, place);
  }
  const glow = halo("#ffcf5a");
  glow.scale.setScalar(1.6);
  glow.position.y = 0.45;
  bag.add(coins, glow);
  group.add(bag);
  const x = satchelSpot.x / 1000;
  const z = satchelSpot.z / 1000;
  group.position.set(x, heightAt(x, z), z);
  group.rotation.y = -0.7;
  let takenAt = -1;
  let lastTick = -1;
  return {
    group,
    update(state, time) {
      if (state.tick < lastTick || !state.satchel) takenAt = -1;
      lastTick = state.tick;
      if (state.satchel && takenAt < 0) takenAt = time;
      const t = takenAt < 0 ? 0 : (time - takenAt) / gone;
      group.visible = t < 1;
      bag.position.y = t * 1.2;
      bag.rotation.y = t * 9;
      bag.scale.setScalar(1 - t * t);
      gold.emissiveIntensity = 0.55 + 0.25 * Math.sin(time * 3);
    },
  };
}
