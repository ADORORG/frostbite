import {
  AdditiveBlending,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
} from "three";

import { createAir } from "../air.ts";
import { lettering, paintedTexture } from "../canvas.ts";
import { createFlames, flicker } from "../flames.ts";
import { createCave } from "./gate-cave.ts";
import { createDevice, type DeviceMoment, stoneAbove } from "./gate-device.ts";
import { createDoors } from "./gate-doors.ts";
import { beamHigh, doorHigh, gateAt, span } from "./gate-size.ts";
import { holoAt } from "./gate-path.ts";
import { createSymbols } from "./gate-symbols.ts";
import { createHologram } from "./hologram.ts";
import { createSpark, type SparkMoment } from "./spark.ts";

// The Fate Gate at the end of its cave (`gate-cave.ts`): the colossal doors between their towers (`gate-doors.ts`), fires roaring on top and
// at their feet, the twenty-one symbols cut in the stone round them (`gate-symbols.ts`), so big a person walking up to it comes no higher
// than its lowest hinge. When fate is asked the doors groan open on a flood of light, dust pouring off them, and the wrestler fate has
// picked walks out of it.

export interface GateMoment {
  // The symbol picked out (-1 for none), and how far open the doors are (0 to 1).
  readonly hover: number;
  readonly open: number;
  // How far the hologram over the player has opened out (0 to 1), and where the spark is (null when it is gone).
  readonly holo: number;
  readonly spark: SparkMoment | null;
  // How far the symbols have come to life (0 to 1), and seconds since fate was asked (below 0 before).
  readonly wake: number;
  readonly picked: number;
  // Where the camera is down the way (z), for the torches by it to light it.
  readonly eye?: number;
  // How far the way's torches are kept down, for the opening's titles (0 to 1).
  readonly dark?: number;
  // How far the doors' power has climbed (0 to 1), and the device held up to them (null while it is out of sight).
  readonly power: number;
  readonly device: DeviceMoment | null;
}

export interface Gate {
  readonly group: Group;
  update(time: number, now: GateMoment): void;
}

const top = doorHigh + beamHigh + 3.6;
const fires = [-1, 1].flatMap((side) => [
  { high: 8.4, wide: 5, x: side * (span + 0.4), y: top, z: gateAt },
  { high: 3.6, wide: 2.1, x: side * 9.4, y: 1.7, z: gateAt + 9.5 },
]);

export function createGate(): Gate {
  const group = new Group();
  const cave = createCave();
  const doors = createDoors();
  const hologram = createHologram();
  const spark = createSpark();
  const device = createDevice();
  const flames = createFlames(fires);
  const embers = createAir(320, true);
  const dust = createAir(260, false);
  const heat = new PointLight("#ff5a1a", 0, 16, 1.4);
  const symbols = createSymbols(group, heat);
  // The fires' light on the stone and the wood, and the light behind the doors.
  const lamps = [-1, 1].map((side) => {
    const lamp = new PointLight("#ffa05a", 0, 60, 1.35);
    lamp.position.set(side * 9.2, 5.5, gateAt + 10.5);
    group.add(lamp);
    return lamp;
  });
  const low = new PointLight("#ff9a4a", 0, 30, 1.4);
  // (Between the doors and whoever stands before them, so they stand out dark with an edge of fire.)
  low.position.set(0, 9.5, gateAt + 5);
  const beyond = new PointLight("#ffe2a8", 0, 80, 1);
  beyond.position.set(0, 9, gateAt - 3);
  const light = new Mesh(
    new PlaneGeometry(span * 2 - 4, doorHigh + 1),
    new MeshBasicMaterial({
      blending: AdditiveBlending,
      color: "#ffe9b0",
      depthWrite: false,
      fog: false,
      transparent: true,
    }),
  );
  light.position.set(0, doorHigh / 2, gateAt - 2.4);
  // The show's mark, cut into the block over the beam.
  const markPaint = new MeshBasicMaterial({
    fog: false,
    map: paintedTexture(512, 176, (ink, w, h) => {
      ink.clearRect(0, 0, w, h);
      lettering(
        ink,
        "WW3",
        w / 2,
        h / 2 + 4,
        158,
        "#ffb45a",
        "Impact, 'Arial Black', sans-serif",
      );
    }),
    transparent: true,
  });
  const mark = new Mesh(new PlaneGeometry(10.6, 3.6), markPaint);
  mark.position.set(0, doorHigh + beamHigh + 2.05, gateAt + 2.95);
  group.add(
    cave.group,
    doors.group,
    hologram.group,
    hologram.light,
    spark.group,
    spark.light,
    device.group,
    device.light,
    flames.mesh,
    embers.points,
    dust.points,
    heat,
    low,
    beyond,
    light,
    mark,
  );
  let then = -1;
  let owed = 0;
  let was = -1;
  return {
    group,
    update(time, now) {
      const { holo, hover, open, picked, wake } = now;
      const dt = then < 0 ? 0 : Math.max(0, Math.min(0.1, time - then));
      then = time;
      cave.update(time, now.eye ?? 20, now.dark ?? 0);
      flames.update(time, 1.1);
      lamps.forEach((lamp, n) => {
        // (The doors fall back into the dark as the hologram comes up before them.)
        lamp.intensity =
          64 * flicker(time, n * 3) * (1 - 0.74 * holo * (1 - open));
      });
      // (Lit once the title over the doors has gone.)
      markPaint.opacity = 0.1 + 0.9 * holo;
      low.intensity = 52 * flicker(time, 7) * (1 - 0.8 * holo);
      spark.update(now.spark, time);
      device.update(time, now.device);
      hologram.update(
        time,
        {
          burst: open,
          shown: holo,
          swell: Math.max(0, Math.min(1, picked / 0.5)),
          symbol: Math.max(0, hover),
        },
        holoAt,
        now.device === null ? 0.1 : now.device.at.y + stoneAbove,
      );
      doors.open(open, time, now.power);
      light.material.opacity = 0.06 + 0.7 * open ** 1.4;
      beyond.intensity = open * 240;
      mark.material.color.setScalar(
        0.5 + wake * 1.2 + 0.12 * Math.sin(time * 9),
      );
      symbols.update(time, { hover, picked, wake });
      // Embers off the fires; fire spat from the symbol the player moves to; dust off the doors as they go.
      owed += dt * 26;
      while (owed > 1) {
        owed -= 1;
        const fire = fires[Math.floor(time * 31 + owed * 7) % fires.length];
        if (fire !== undefined)
          embers.puff(
            "ember",
            [fire.x, fire.y + fire.high * 0.4, fire.z],
            [0.4, 2.2, 0.8],
            1,
            fire.wide * 0.7,
          );
      }
      if (hover !== was && wake >= 1 && hover >= 0) {
        const [x, y, z] = symbols.at(hover);
        embers.puff("spark", [x, y, z + 0.6], [0, 1.4, 4], 36, 4.2, "#ff9a3a");
        embers.puff("ember", [x, y, z + 0.6], [0, 0.8, 2.4], 16, 2);
        dust.puff("dust", [x, y - 0.8, z], [0, -1.2, 1.6], 8, 1.2);
      }
      was = hover;
      if (open > 0 && open < 0.95) {
        dust.puff("dust", [0, 0.4, gateAt + 2.5], [0, 0.6, 5], 2, 9);
        dust.puff("dust", [0, doorHigh, gateAt + 1.5], [0, -2.4, 1.4], 1, 11);
      }
      embers.update(dt);
      dust.update(dt);
    },
  };
}
