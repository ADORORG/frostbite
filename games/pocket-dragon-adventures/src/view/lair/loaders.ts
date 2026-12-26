import {
  CatmullRomCurve3,
  Color,
  Group,
  Matrix4,
  type Mesh,
  Quaternion,
  Vector3,
} from "three";

import { pumpsNeed } from "../../rules/constants.ts";
import { pumps, shafts } from "../../rules/places.ts";
import { has, pumpHeat } from "../../rules/state.ts";
import type { Lair, PlayState } from "../../rules/types.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Lamp } from "../lights.ts";
import { beamOf, metres, neonColours, setDown, tubeOf } from "./build.ts";
import { eggPile } from "./rocket.ts";
import { bellyWide } from "./rocket-shape.ts";

// The loading floor: three machines, each with a hopper of stolen eggs, pushing them one after another up a glass pipe that climbs over the
// rail and into the rocket's side. Burnt, a pump glows, chokes and dies; its pipe goes dark and the eggs in it stop.
export interface Loaders {
  readonly group: Group;
  update(
    state: PlayState,
    lair: Lair,
    time: number,
    glows: Glows,
    from: number,
    lamps: Lamp[],
    fire: Particles,
    smoke: Particles,
  ): number;
}

const perPipe = 7;
const perHopper = 14;
const spot = new Vector3();
const push = new Vector3();
const axis = new Vector3();
const size = new Vector3();
const turn = new Quaternion();
const matrix = new Matrix4();
const lime = new Color(neonColours.lime);
const hotColour = new Color("#ff8a2a");
const middle = metres(shafts[1]?.z ?? 0);
const into = 7.4;

export function buildLoaders(): Loaders {
  const group = new Group();
  group.name = "loaders";
  const all = pumps.map((at, k) => {
    const [x, z] = [metres(at.x), metres(at.z)];
    group.add(setDown("Hopper", at, k * 2.1));
    const round = Math.atan2(z - middle, x);
    const [cx, cz] = [Math.cos(round), Math.sin(round)];
    // Up out of the machine, over the rail in an arch, and in at the rocket's side.
    const path = new CatmullRomCurve3([
      new Vector3(x, 1.9, z),
      new Vector3(x + 0.1, 4.4, z),
      new Vector3(cx * 8.6, 8.1, middle + cz * 8.6),
      new Vector3(cx * 5.2, 8.5, middle + cz * 5.2),
      new Vector3(
        cx * bellyWide(10 + into),
        into,
        middle + cz * bellyWide(10 + into),
      ),
    ]);
    const pipe = tubeOf(path.getPoints(36), 0.42, beamOf("#7fe8ff", 0.11));
    const hoopLight = beamOf(neonColours.lime, 0.9);
    const hoops = Array.from({ length: 7 }, (_, j) => {
      const t = (j + 0.4) / 7;
      const hoop = tubeOf(
        Array.from({ length: 16 }, (__, i) => {
          const a = (i / 16) * Math.PI * 2;
          return new Vector3(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0);
        }),
        0.03,
        hoopLight,
        true,
      );
      hoop.position.copy(path.getPointAt(t));
      hoop.lookAt(path.getPointAt(Math.min(1, t + 0.02)));
      return hoop;
    });
    const rolling = eggPile(perPipe);
    const waiting = eggPile(perHopper);
    for (let j = 0; j < perHopper; j += 1) {
      const a = j * 2.4;
      const r = 0.14 + 0.62 * Math.sqrt(j / perHopper);
      turn.setFromAxisAngle(
        axis.set(Math.sin(j), 0.3, Math.cos(j)).normalize(),
        0.8,
      );
      waiting.setMatrixAt(
        j,
        matrix.compose(
          spot.set(
            x + Math.cos(a) * r,
            1.72 + 0.12 * (j % 3),
            z + Math.sin(a) * r,
          ),
          turn,
          size.setScalar(0.5),
        ),
      );
    }
    const line: Mesh[] = [pipe, ...hoops];
    group.add(...line, rolling, waiting);
    return {
      hoopLight,
      hoops,
      lamp: {
        at: new Vector3(x + cx * -1.6, 2.4, z - cz * 1.6),
        colour: lime.clone(),
        flicker: 0.2,
        power: 0,
        reach: 9,
      },
      path,
      rolling,
    };
  });
  return {
    group,
    update(state, lair, time, glows, from, lamps, fire, smoke) {
      let glow = from;
      all.forEach(({ hoopLight, hoops, lamp, path, rolling }, k) => {
        const stopped = has(lair.pumps, k);
        const hot = Math.min(1, (state.heat[pumpHeat + k] ?? 0) / pumpsNeed);
        // It labours as it heats.
        const pace = stopped ? 0 : 0.13 * (1 - 0.7 * hot);
        hoopLight.color.set(stopped ? "#3a2030" : neonColours.lime);
        hoopLight.opacity = stopped
          ? 0.35
          : 0.55 + 0.4 * Math.sin(time * 6 + k);
        for (let j = 0; j < perPipe; j += 1) {
          const t = (time * pace + j / perPipe + k * 0.13) % 1;
          path.getPointAt(t, spot);
          turn.setFromAxisAngle(
            axis.set(0.6, 0.2, 0.7).normalize(),
            stopped ? j : time * 3 + j,
          );
          rolling.setMatrixAt(
            j,
            matrix.compose(spot.setY(spot.y - 0.2), turn, size.setScalar(0.6)),
          );
        }
        rolling.instanceMatrix.needsUpdate = true;
        hoops.forEach((hoop, j) => {
          hoop.scale.setScalar(
            stopped ? 1 : 1 + 0.16 * Math.max(0, Math.sin(time * 5 - j * 0.9)),
          );
        });
        const at = pumps[k];
        if (at === undefined) return;
        const [x, z] = [metres(at.x), metres(at.z)];
        lamp.colour.copy(lime).lerp(hotColour, hot);
        lamp.power = stopped ? 0 : 7 + 14 * hot;
        if (!stopped) lamps.push(lamp);
        glows.set(
          glow,
          spot.set(x, 1.3, z),
          2.4 + 1.6 * hot,
          hot > 0 ? hotColour : lime,
          stopped ? 0 : 0.2 + 0.4 * hot,
          0,
        );
        glow += 1;
        if (hot > 0.35 && !stopped && Math.sin(time * 37 + k) > 0.3)
          fire.emit(
            spot.set(x, 1.8, z),
            push.set(Math.sin(time * 31) * 2, 3, Math.cos(time * 27) * 2),
            sprays.cinder,
            0.7,
          );
        if (stopped && Math.sin(time * 19 + k * 2) > 0.55)
          smoke.emit(
            spot.set(x, 1.9, z),
            push.set(0, 1.1, 0),
            sprays.smoke,
            0.6,
          );
      });
      return glow;
    },
  };
}
