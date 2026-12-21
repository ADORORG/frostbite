import {
  AdditiveBlending,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  TorusKnotGeometry,
  Vector2,
} from "three";

import { relicSpots } from "../../rules/relics.ts";
import { has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import { heightAt } from "./relief.ts";

// The thirteen relics where they lie, each floating over the floor in a halo of its own colour and turning slowly: the flute's four
// pieces in old gold (a mouthpiece, a ringed body, a body with finger-stops, a flared bell); the Glyph Lens (a gold ring round cyan
// glass); the Star Chart (a night-blue disc set with stars); the Echo Shell (a pearly spiral); the Feather Charm; the three keys (ember,
// root and tide, each its own colour); the Scale Charm (a jade scale); the Heart Charm. Picked up, a relic springs up, spins faster and
// shrinks away into the dragon.
export interface Relics {
  readonly group: Group;
  update(state: PlayState, time: number): void;
}

const metal = (colour: string, glow: string, strength = 0.5) =>
  new MeshStandardMaterial({
    color: colour,
    emissive: glow,
    emissiveIntensity: strength,
    metalness: 0.75,
    roughness: 0.32,
  });

// A soft round glow, white at the middle and clear at the edge, tinted by each halo's material.
const glowSize = 32;
const glowPixels = new Uint8Array(glowSize * glowSize * 4);
for (let y = 0; y < glowSize; y += 1)
  for (let x = 0; x < glowSize; x += 1) {
    const far = Math.hypot(x + 0.5 - glowSize / 2, y + 0.5 - glowSize / 2);
    const fade = Math.max(0, 1 - far / (glowSize / 2));
    const at = (y * glowSize + x) * 4;
    glowPixels.fill(255, at, at + 3);
    glowPixels[at + 3] = Math.round(255 * fade * fade);
  }
const glowMap = new DataTexture(glowPixels, glowSize, glowSize);
glowMap.needsUpdate = true;

export const halo = (colour: string): Sprite => {
  const sprite = new Sprite(
    new SpriteMaterial({
      blending: AdditiveBlending,
      color: colour,
      depthWrite: false,
      map: glowMap,
      opacity: 0.55,
      transparent: true,
    }),
  );
  sprite.scale.setScalar(0.9);
  return sprite;
};

const part = (geometry: Mesh["geometry"], material: MeshStandardMaterial) =>
  new Mesh(geometry, material);

export function flutePiece(index: number): Object3D {
  const gold = metal("#d6a74a", "#7a4a10", 0.35);
  const dark = metal("#2a1a0c", "#000000", 0);
  const piece = new Group();
  if (index === 3) {
    const flare = [0.035, 0.04, 0.05, 0.07, 0.1, 0.13].map(
      (radius, step) => new Vector2(radius, step * 0.05),
    );
    piece.add(part(new LatheGeometry(flare, 18), gold));
  } else {
    const tube = part(new CylinderGeometry(0.04, 0.045, 0.28, 14), gold);
    piece.add(tube);
    if (index === 0) {
      const lip = part(new CylinderGeometry(0.05, 0.035, 0.06, 14), gold);
      lip.position.y = 0.16;
      piece.add(lip);
    }
    for (let k = 0; k < (index === 1 ? 3 : 4); k += 1) {
      const mark =
        index === 1
          ? part(new TorusGeometry(0.047, 0.008, 6, 16), gold)
          : part(new SphereGeometry(0.014, 6, 6), dark);
      if (index === 1) mark.rotation.x = Math.PI / 2;
      else mark.position.z = 0.04;
      mark.position.y = -0.09 + k * 0.06;
      piece.add(mark);
    }
  }
  piece.rotation.z = 0.9;
  return piece;
}

function key(colour: string): Object3D {
  const material = metal(colour, colour, 0.8);
  const piece = new Group();
  const bow = part(new TorusGeometry(0.05, 0.013, 8, 18), material);
  bow.position.y = 0.12;
  const shaft = part(new CylinderGeometry(0.012, 0.012, 0.2, 8), material);
  piece.add(bow, shaft);
  for (const y of [-0.08, -0.04]) {
    const tooth = part(new CylinderGeometry(0.012, 0.012, 0.05, 6), material);
    tooth.rotation.z = Math.PI / 2;
    tooth.position.set(0.025, y, 0);
    piece.add(tooth);
  }
  return piece;
}

// Each relic's shape and its halo's colour, in the rules' order.
function relicModel(index: number): { model: Object3D; glow: string } {
  if (index < 4) return { glow: "#ffcf6a", model: flutePiece(index) };
  if (index === 4) {
    const lens = new Group();
    lens.add(
      part(
        new TorusGeometry(0.1, 0.016, 10, 28),
        metal("#d6a74a", "#7a4a10", 0.3),
      ),
    );
    const glass = part(
      new CylinderGeometry(0.095, 0.095, 0.01, 24),
      new MeshStandardMaterial({
        color: "#8ff6ff",
        emissive: "#3fd8ff",
        emissiveIntensity: 1.2,
        opacity: 0.7,
        transparent: true,
      }),
    );
    glass.rotation.x = Math.PI / 2;
    lens.add(glass);
    return { glow: "#5fe8ff", model: lens };
  }
  if (index === 5) {
    const chart = new Group();
    chart.add(
      part(
        new CylinderGeometry(0.13, 0.13, 0.016, 28),
        metal("#1a2a6a", "#0a1440", 0.4),
      ),
    );
    for (let k = 0; k < 7; k += 1) {
      const star = part(
        new SphereGeometry(0.012, 5, 4),
        metal("#ffffff", "#e8f0ff", 2),
      );
      star.position.set(
        Math.cos(k * 2.4) * 0.08 * ((k % 3) / 2 + 0.4),
        0.012,
        Math.sin(k * 2.4) * 0.08 * ((k % 3) / 2 + 0.4),
      );
      chart.add(star);
    }
    chart.rotation.x = 1.1;
    return { glow: "#8fa8ff", model: chart };
  }
  if (index === 6) {
    const shell = part(
      new TorusKnotGeometry(0.06, 0.022, 48, 8, 2, 3),
      metal("#f6d8e0", "#ff9ac0", 0.45),
    );
    return { glow: "#ffb0d0", model: shell };
  }
  if (index === 7) {
    const feather = new Group();
    const vane = part(
      new SphereGeometry(1, 14, 10),
      metal("#e8fbff", "#7ff4ff", 0.6),
    );
    vane.scale.set(0.045, 0.17, 0.012);
    const quill = part(
      new CylinderGeometry(0.006, 0.004, 0.36, 6),
      metal("#ffffff", "#ffffff", 0.3),
    );
    feather.add(vane, quill);
    feather.rotation.z = 0.5;
    return { glow: "#a8fbff", model: feather };
  }
  if (index === 8) return { glow: "#ff8a3a", model: key("#ff7a2a") };
  if (index === 9) return { glow: "#7aff5a", model: key("#5fd04a") };
  if (index === 10) return { glow: "#4ac8ff", model: key("#3ab8ff") };
  if (index === 11) {
    const scale = part(
      new CylinderGeometry(0.1, 0.1, 0.022, 6),
      metal("#3fbf8a", "#1a7a50", 0.6),
    );
    scale.rotation.x = 1.2;
    return { glow: "#5fffb0", model: scale };
  }
  const heart = new Group();
  const red = metal("#ff3a5a", "#ff1a40", 0.9);
  for (const side of [-1, 1]) {
    const lobe = part(new SphereGeometry(0.06, 14, 10), red);
    lobe.position.set(side * 0.045, 0.03, 0);
    heart.add(lobe);
  }
  const tip = part(new ConeGeometry(0.098, 0.13, 16), red);
  tip.rotation.z = Math.PI;
  tip.position.y = -0.055;
  heart.add(tip);
  return { glow: "#ff6a8a", model: heart };
}

// How long a picked-up relic takes to spring up and vanish.
const goneSeconds = 0.8;

export function buildRelics(): Relics {
  const group = new Group();
  group.name = "relics";
  const relics = relicSpots.map((spot, index) => {
    const { model, glow } = relicModel(index);
    const holder = new Group();
    model.scale.setScalar(1.5);
    holder.add(model, halo(glow));
    const x = spot.x / 1000;
    const z = spot.z / 1000;
    holder.position.set(x, heightAt(x, z) + 0.6, z);
    group.add(holder);
    return { base: holder.position.y, holder, model, takenAt: -1 };
  });
  let lastTick = -1;
  return {
    group,
    update(state, time) {
      const restarted = state.tick < lastTick;
      lastTick = state.tick;
      relics.forEach((relic, index) => {
        const taken = has(state.relics, index);
        if (!taken || restarted)
          relic.takenAt = taken ? time - goneSeconds : -1;
        else if (relic.takenAt < 0) relic.takenAt = time;
        const since =
          relic.takenAt < 0 ? 0 : (time - relic.takenAt) / goneSeconds;
        relic.holder.visible = since < 1;
        if (!relic.holder.visible) return;
        relic.model.rotation.y = time * (1.2 + since * 14) + index;
        relic.holder.position.y =
          relic.base + Math.sin(time * 2 + index) * 0.06 + since * 0.9;
        relic.holder.scale.setScalar(1 - since * since);
      });
    },
  };
}
