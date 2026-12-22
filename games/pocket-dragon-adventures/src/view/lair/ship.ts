import { Color, Group, Vector3 } from "three";

import { ticksPerSecond, shipAfter, shipTicks } from "../../rules/constants.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Lamp } from "../lights.ts";
import { neonColours, setDown } from "./build.ts";

// Defu's ship, all curves and neon, gliding like a ray: how it comes over the savanna (low out of the east, banking over the dragon's head,
// its light sweeping the ground, and away to the west where the trail leads), and how it hangs when a film needs it.
export interface Ship {
  readonly group: Group;
  // Puts it somewhere, facing a heading (0 toward +z), banked, and draws its lights; returns the glows after.
  fly(
    at: Vector3,
    heading: number,
    bank: number,
    pitch: number,
    time: number,
    glows: Glows,
    from: number,
    lamps: Lamp[],
  ): number;
}

const teal = new Color(neonColours.teal);
const lime = new Color(neonColours.lime);
const spot = new Vector3();

export function createShip(): Ship {
  const group = new Group();
  // It was modelled with its nose toward +z here.
  group.add(setDown("Ship", null));
  group.visible = false;
  const lamp = {
    at: new Vector3(),
    colour: lime,
    flicker: 0,
    power: 26,
    reach: 16,
  };
  return {
    fly(at, heading, bank, pitch, time, glows, from, lamps) {
      group.visible = true;
      group.position.copy(at);
      group.position.y += 0.12 * Math.sin(time * 1.6);
      group.rotation.set(
        pitch,
        heading,
        bank + 0.03 * Math.sin(time * 1.1),
        "YXZ",
      );
      group.updateMatrixWorld();
      let glow = from;
      for (const side of [-1, 1]) {
        glows.set(
          glow,
          group.localToWorld(spot.set(side * 0.95, -0.12, -2.85)),
          1.5 + 0.2 * Math.sin(time * 40),
          teal,
          0.85,
          0,
        );
        glows.set(
          glow + 1,
          group.localToWorld(spot.set(side * 0.95, -0.12, -3.8)),
          1,
          teal,
          0.45,
          0,
        );
        glow += 2;
      }
      glows.set(
        glow,
        group.localToWorld(spot.set(0, -0.7, -1.2)),
        2.6,
        lime,
        0.35 + 0.1 * Math.sin(time * 9),
        0,
      );
      lamp.at.copy(group.position);
      lamp.at.y = Math.max(1.4, lamp.at.y - 5);
      lamps.push(lamp);
      return glow + 1;
    },
    group,
  };
}

const at = new Vector3();
// Flies it over the savanna when it is time; returns the glows after, and how hard the ground trembles.
export function flyOver(
  ship: Ship,
  state: PlayState,
  alpha: number,
  time: number,
  glows: Glows,
  from: number,
  lamps: Lamp[],
  dust: Particles,
  over: Vector3,
): { readonly glows: number; readonly shake: number } {
  const since = state.tick + alpha - state.bornTick - shipAfter;
  if (state.bornTick < 0 || since < 0 || since > shipTicks + 60) {
    ship.group.visible = false;
    return { glows: from, shake: 0 };
  }
  const t = since / ticksPerSecond;
  // In from the east, slowing over the dragon to have a look, then off west and up.
  const k = since / shipTicks;
  const x =
    -34 -
    62 * (0.5 + 0.5 * Math.sin((Math.min(1.25, k) - 0.5) * Math.PI)) -
    Math.max(0, k - 0.62) * 70;
  const near = Math.exp(-(((x - over.x) / 9) ** 2));
  at.set(
    x,
    // Over the top of the cliff, and down.
    9.5 -
      3.6 * near +
      Math.max(0, k - 0.7) * 16 +
      13 * Math.max(0, Math.min(1, (x + 72) / 14)),
    over.z * 0.25 - 30.6 - 5 * Math.sin(k * 2.6),
  );
  const glow = ship.fly(
    at,
    -Math.PI / 2 - 0.12 * Math.cos(k * 5),
    0.3 * Math.sin(k * 6.5),
    -0.06 + 0.12 * near,
    time,
    glows,
    from,
    lamps,
  );
  if (near > 0.3)
    dust.emit(
      new Vector3(x + Math.sin(t * 23) * 3, 0.2, over.z + Math.cos(t * 17) * 3),
      new Vector3(Math.sin(t * 9) * 4, 0.6, Math.cos(t * 13) * 4),
      sprays.dust,
      0.4,
    );
  return { glows: glow, shake: 0.03 * near };
}
