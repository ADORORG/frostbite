import { momentOf } from "../rules/moments.ts";
import type { PlayState } from "../rules/types.ts";
import { Color, DirectionalLight, Group, PointLight, Vector3 } from "three";

// The light of the Depths. Every torch, lit brazier, glowing egg, jet of fire and the dragon's own breath could light the stone, but only a
// few lights can be afforded at once, so a small pool of real lights is handed each frame to the nearest of them (the rest still glow,
// they just do not light their surroundings). A cool key light from the shafts above follows the dragon and gives it its shadow; outside
// it becomes the low evening sun.
export interface Lamp {
  readonly at: Vector3;
  readonly colour: Color;
  // How bright (candela) and how far it reaches (metres).
  readonly power: number;
  readonly reach: number;
  // How much it flickers (0 steady, 1 a torch).
  readonly flicker: number;
}

export interface Lighting {
  readonly group: Group;
  readonly key: DirectionalLight;
  update(
    lamps: readonly Lamp[],
    focus: Vector3,
    time: number,
    outside: number,
    // The key light of another place altogether (the road, the Lair, the sky garden).
    elsewhere?: KeyLight,
  ): void;
}
export interface KeyLight {
  readonly colour: Color;
  readonly power: number;
  // Which way it comes from (metres from what it lights).
  readonly from: Vector3;
}

const keyCool = new Color("#bfe6ee");
const keyWarm = new Color("#ffc98f");

export function createLighting(count: number, shadows: number): Lighting {
  const group = new Group();
  const pool: PointLight[] = [];
  for (let i = 0; i < count; i += 1) {
    const light = new PointLight("#ffb46a", 0, 9, 2);
    group.add(light);
    pool.push(light);
  }
  const key = new DirectionalLight(keyCool, 1.1);
  key.castShadow = shadows > 0;
  key.shadow.mapSize.set(Math.max(1, shadows), Math.max(1, shadows));
  key.shadow.camera.left = -5;
  key.shadow.camera.right = 5;
  key.shadow.camera.top = 5;
  key.shadow.camera.bottom = -5;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 30;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  group.add(key, key.target);
  const order: { lamp: Lamp; far: number }[] = [];
  return {
    group,
    key,
    update(lamps, focus, time, outside, elsewhere) {
      order.length = 0;
      for (const lamp of lamps)
        if (lamp.power > 0)
          order.push({ far: lamp.at.distanceToSquared(focus), lamp });
      order.sort((a, b) => a.far - b.far);
      pool.forEach((light, index) => {
        const chosen = order[index];
        if (chosen === undefined) {
          light.intensity = 0;
          return;
        }
        const { lamp } = chosen;
        const wobble =
          1 +
          lamp.flicker *
            (Math.sin(time * 13 + index * 2.1) * 0.08 +
              Math.sin(time * 31 + index) * 0.05);
        light.position.copy(lamp.at);
        light.color.copy(lamp.colour);
        light.intensity = lamp.power * wobble;
        light.distance = lamp.reach;
      });
      key.target.position.copy(focus);
      if (elsewhere !== undefined) {
        key.color.copy(elsewhere.colour);
        key.intensity = elsewhere.power;
        key.position.copy(focus).add(elsewhere.from);
        return;
      }
      key.color.copy(keyCool).lerp(keyWarm, outside);
      key.intensity = 0.9 + outside * 1.6;
      key.position
        .copy(focus)
        .add(new Vector3(-6 * outside + 1.5, 9 - outside * 4, 3 + outside * 2));
    },
  };
}

// Adds the lamps of what the dragon does and of the relic core: the beam it came in by after the rest, the others before them.
export function gatherLamps(
  lamps: Lamp[],
  beam: Lamp,
  ...first: readonly Lamp[]
): void {
  if (beam.power > 0.01) lamps.push(beam);
  for (const lamp of first) if (lamp.power > 0.01) lamps.unshift(lamp);
}

// Where the light gathers: round the dragon, or, while a ring of the relic core is shown turning far from it, there.
export const litFrom = (
  state: PlayState,
  core: Lamp,
  hero: Vector3,
): Vector3 => (momentOf(state) === "ring" ? core.at : hero);
