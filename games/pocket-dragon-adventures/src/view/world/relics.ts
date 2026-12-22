import {
  AdditiveBlending,
  DataTexture,
  Group,
  LinearFilter,
  Sprite,
  SpriteMaterial,
  type Vector3,
} from "three";

import { relicSpots } from "../../rules/relics.ts";
import { has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import {
  fluteMiddles,
  loadTreasures,
  type TreasureName,
} from "../treasures/load.ts";
import { heightAt } from "./relief.ts";

// The thirteen relics where they lie, modelled in Blender, each floating over the floor in a halo of its own colour and turning slowly:
// the four pieces of the Dragon Flute (old bone bound in gold, a bronze dragon wound round it, its open jaws the bell); the Glyph Lens (a
// globe with a living eye in it, slung in gimbals); the Star Chart (a dragon of stars over a dial of night); the Echo Shell; the Feather
// Charm; the three keys (ember, root and tide); the Scale Charm; the Heart Charm, a ruby caged in thorns. Picked up, a relic springs up,
// spins faster and shrinks away into the dragon.
export interface Relics {
  readonly group: Group;
  update(state: PlayState, time: number, hero?: Vector3): void;
}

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
glowMap.magFilter = LinearFilter;
glowMap.minFilter = LinearFilter;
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

// Each relic's model and its halo's colour, in the rules' order.
const looks: readonly {
  readonly glow: string;
  readonly name: TreasureName;
  readonly tilt?: number;
}[] = [
  { glow: "#ffcf6a", name: "Flute0", tilt: 0.5 },
  { glow: "#ffcf6a", name: "Flute1", tilt: 0.5 },
  { glow: "#ffcf6a", name: "Flute2", tilt: 0.5 },
  { glow: "#ffcf6a", name: "Flute3", tilt: 0.35 },
  { glow: "#5fe8ff", name: "Lens" },
  { glow: "#8fa8ff", name: "Chart", tilt: 0.42 },
  { glow: "#ffb0d0", name: "Shell", tilt: 0.3 },
  { glow: "#a8fbff", name: "Feather", tilt: 0.3 },
  { glow: "#ff8a3a", name: "KeyEmber", tilt: 0.25 },
  { glow: "#7aff5a", name: "KeyRoot", tilt: 0.25 },
  { glow: "#4ac8ff", name: "KeyTide", tilt: 0.25 },
  { glow: "#5fffb0", name: "Scale" },
  { glow: "#ff6a8a", name: "Heart" },
];

// How long a picked-up relic takes to spring up and vanish.
const goneSeconds = 0.8;
const lens = 4;

export function buildRelics(): Relics {
  const group = new Group();
  group.name = "relics";
  const relics = relicSpots.map((spot, index) => {
    const look = looks[index];
    const holder = new Group();
    const model = new Group();
    model.scale.setScalar(1.5);
    holder.add(model, halo(look?.glow ?? "#ffffff"));
    if (look !== undefined)
      void loadTreasures().then((treasures) => {
        const shape = treasures.copy(look.name);
        // A piece of the flute lies along the whole: brought to its own middle.
        if (index < fluteMiddles.length)
          shape.position.y -= fluteMiddles[index] ?? 0;
        const leaning = new Group();
        leaning.rotation.z = look.tilt ?? 0;
        leaning.add(shape);
        model.add(leaning);
      });
    const x = spot.x / 1000;
    const z = spot.z / 1000;
    holder.position.set(x, heightAt(x, z) + 0.6, z);
    group.add(holder);
    return { base: holder.position.y, holder, model, takenAt: -1 };
  });
  let lastTick = -1;
  return {
    group,
    update(state, time, hero) {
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
        // The eye in the Glyph Lens follows the dragon; the rest turn.
        relic.model.rotation.y =
          index === lens && hero !== undefined && since === 0
            ? Math.atan2(
                hero.x - relic.holder.position.x,
                hero.z - relic.holder.position.z,
              )
            : time * (0.8 + since * 14) + index;
        relic.holder.position.y =
          relic.base + Math.sin(time * 2 + index) * 0.06 + since * 0.9;
        relic.holder.scale.setScalar(1 - since * since);
      });
    },
  };
}
