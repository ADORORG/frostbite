import { Color, Group, IcosahedronGeometry, Mesh, Vector3 } from "three";

import { coresNeed } from "../../rules/constants.ts";
import { balcony, cores, lairFinds, rocket } from "../../rules/places.ts";
import { coreHeat, has } from "../../rules/state.ts";
import type { Lair, PlayState } from "../../rules/types.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Lamp } from "../lights.ts";
import { beamOf, metres, neonColours, setDown, tubeOf } from "./build.ts";
import { createFlask } from "../world/flask.ts";
import { createWell, wellColour } from "../world/well.ts";
import { nightSky } from "./night.ts";
import { sunBall } from "./sun.ts";

// The top floor: the three power cores and the lines of light that run from them to the shield round the rocket's nose, Defu's balcony, what
// lies about for a dragon in need, and, once the roof opens, the sun hanging huge over it all.
export interface TopFloor {
  readonly group: Group;
  // `roof` is how far open the roof is.
  update(
    state: PlayState,
    lair: Lair,
    time: number,
    // How far open the roof is, and how far the sun over it has gone down (0 to 1).
    roof: number,
    set: number,
    glows: Glows,
    from: number,
    lamps: Lamp[],
    fire: Particles,
  ): number;
}

const spot = new Vector3();
const push = new Vector3();
const pink = new Color(neonColours.pink);
const heatColour = new Color("#ff8a2a");
const coreLight = 1.25;
const [rx, rz] = [metres(rocket.x), metres(rocket.z)];

export function buildTopFloor(): TopFloor {
  const group = new Group();
  group.name = "top-floor";
  const sun = sunBall(46);
  sun.position.set(rx + 30, 138, rz - 78);
  const sky = nightSky("#24103c", "#8a3aff", new Vector3(-0.7, 0.75, -0.3));
  sky.position.set(rx, 0, rz);
  group.add(sky, sun, setDown("Balcony", balcony, 0.55));
  // The cores: a ball of caught light in its claws, and the line from it to the shield.
  const orbs = cores.map((at, k) => {
    group.add(setDown("Core", at, k * 2.1));
    const orb = new Mesh(
      new IcosahedronGeometry(0.3, 4),
      beamOf(neonColours.pink, 0.95),
    );
    orb.position.set(metres(at.x), coreLight, metres(at.z));
    const halo = new Mesh(
      new IcosahedronGeometry(0.46, 3),
      beamOf(neonColours.pink, 0.22),
    );
    orb.add(halo);
    const line = tubeOf(
      [
        new Vector3(metres(at.x), 1.9, metres(at.z)),
        new Vector3((metres(at.x) + rx) / 2, 5.6, (metres(at.z) + rz) / 2),
        new Vector3(rx, 6.4, rz),
      ],
      0.035,
      beamOf(neonColours.pink, 0.8),
    );
    group.add(orb, line);
    return {
      lamp: {
        at: orb.position.clone(),
        colour: pink,
        flicker: 0.4,
        power: 6,
        reach: 8,
      },
      line,
      orb,
    };
  });
  const finds = lairFinds.map((at, k) => {
    const well = k < 2 ? null : createWell();
    const find = well?.group ?? createFlask().group;
    if (well === null) find.scale.setScalar(1.7);
    find.position.set(metres(at.x), 0, metres(at.z));
    group.add(find);
    return { find, well };
  });
  const sunLamp = {
    at: new Vector3(rx + 6, 9, rz - 4),
    colour: new Color("#ffb070"),
    flicker: 0.05,
    power: 0,
    reach: 40,
  };
  return {
    group,
    update(state, lair, time, roof, set, glows, from, lamps, fire) {
      let glow = from;
      const heat = (index: number): number => state.heat[coreHeat + index] ?? 0;
      sky.visible = roof > 0.01;
      sun.visible = sky.visible && set < 1;
      sun.position.y = 138 - 172 * set;
      orbs.forEach(({ lamp, line, orb }, k) => {
        const out = has(lair.cores, k);
        const hot = Math.min(1, heat(k) / coresNeed);
        orb.visible = !out;
        line.visible = !out && Math.sin(time * 40 + k) > -0.86 + hot * 0.9;
        lamp.power = out ? 0 : 5 + 2 * Math.sin(time * 5 + k) + 8 * hot;
        orb.scale.setScalar(
          (1 + 0.08 * Math.sin(time * 6 + k)) * (1 - 0.3 * hot),
        );
        orb.rotation.set(time, time * 1.3, 0);
        if (out) {
          if (Math.sin(time * 5.3 + k * 2) > 0.9)
            fire.emit(
              lamp.at,
              push.set(Math.sin(time * 33) * 1.5, 2, Math.cos(time * 29) * 1.5),
              sprays.spark,
              0.1,
            );
          return;
        }
        lamps.push(lamp);
        glows.set(
          glow,
          lamp.at,
          1.5 + 0.9 * hot,
          hot > 0 ? heatColour : pink,
          0.5 + 0.4 * hot,
          0,
        );
        glow += 1;
      });
      finds.forEach(({ find, well }, k) => {
        const taken = has(lair.found, k);
        well?.update(time, taken);
        if (well === null) {
          find.visible = !taken;
          find.position.y = 0.4 + 0.06 * Math.sin(time * 2 + k);
          find.rotation.y = time * 0.9;
        }
        if (taken) return;
        glows.set(
          glow,
          spot.copy(find.position).setY(0.7),
          k < 2 ? 0.9 : 1.5,
          k < 2 ? heatColour : wellColour,
          k < 2 ? 0.3 : 0.12,
          0,
        );
        glow += 1;
      });
      sunLamp.power = 90 * roof * (1 - set);
      if (sunLamp.power > 1) lamps.push(sunLamp);
      return glow;
    },
  };
}
