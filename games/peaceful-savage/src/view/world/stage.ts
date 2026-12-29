import {
  AdditiveBlending,
  ConeGeometry,
  DoubleSide,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  RingGeometry,
  Vector3,
} from "three";

import { taperedTube } from "../body/tube.ts";
import { farewell, stageShown } from "../farewell.ts";
import { glowing, painted, type Tone } from "../palette.ts";
import { micAt, stage } from "../show.ts";
import { buildInstruments } from "./band.ts";
import { ball, block, prism, roundPlan, turned } from "./shapes.ts";
import { microphone, speaker } from "./stage-gear.ts";

// The stage for the show at the end (see show.ts), curved all over as the house is: a platform like a great pebble on the lawn with light
// under its lip, a microphone for each of the family, an egg of a speaker either side, the band's instruments, and an arch of coloured
// lamps whose beams sweep the stage to the beat.
// It all fades in as the family dances to it and out once the show is over. A gold ring lies under the one the player moves.
export interface Stage {
  readonly group: Group;
  // The seconds since the tree was lit (null before), the time, and where the one the player moves stands (or null).
  update(since: number | null, time: number, marked: Vector3 | null): void;
}

// The show's tempo, in beats a second (a hundred a minute).
export const beatsPerSecond = 100 / 60;

const lampColours = [
  "#ffcf6a",
  "#4fe0d2",
  "#ff6fb8",
  "#9d7bff",
  "#ffcf6a",
  "#4fe0d2",
];

// The arch over the stage, as a line through the air: up from the lawn on one side, over, and down to the other.
const archAt = (t: number, lift = 0): Vector3 => {
  const angle = Math.PI * (1 - t);
  return new Vector3(
    Math.cos(angle) * (stage.left + 0.55 + lift),
    Math.sin(angle) ** 0.62 * (stage.top + 4 + lift) - 0.3,
    stage.back - 0.15 + lift * 0.4,
  );
};

export function buildStage(tone: Tone): Stage {
  const group = new Group();
  group.name = "stage";
  const set = new Object3D();
  group.add(set);
  const plum = painted(tone, { color: "#4a2c63", stuff: "lacquer" });
  const boards = painted(tone, { color: "#6d3f2c", stuff: "boards" });
  const gold = painted(tone, {
    color: "#d9973f",
    emissive: "#3a2204",
    stuff: "brass",
  });
  const bronze = painted(tone, { color: "#a8622e", stuff: "bronze" });
  const dark = painted(tone, { color: "#2a1a44", stuff: "lacquer" });
  const metal = painted(tone, { color: "#b0abc4", stuff: "metal" });
  const cone = painted(tone, { color: "#0f0b16", emissive: "#1d5a5a" });
  const light = glowing("#ffc56a", 1.6);
  const solid: Material[] = [
    plum,
    boards,
    gold,
    bronze,
    dark,
    metal,
    cone,
    light,
  ];
  // The platform: a pebble of lacquer sunk a little into the lawn so no gap shows under it, floored with boards, a line of light run round
  // under its lip as there is under the porch's steps, and two round steps up at the back.
  const slab = (
    grow: number,
    low: number,
    high: number,
    material: Material,
  ): void => {
    const mesh = new Mesh(
      prism(
        roundPlan(
          stage.right - grow,
          stage.front - grow,
          stage.left + grow,
          stage.back + grow,
          1.1 + grow,
        ),
        high - low,
      ),
      material,
    );
    mesh.position.y = low;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    set.add(mesh);
  };
  slab(0.16, -0.4, stage.top - 0.17, plum);
  slab(0.18, stage.top - 0.17, stage.top - 0.12, light);
  slab(0.28, stage.top - 0.12, stage.top - 0.004, bronze);
  slab(0.2, stage.top - 0.05, stage.top, boards);
  for (const [rise, out] of [
    [0.24, 0.62],
    [0.48, 0.36],
  ] as const)
    set.add(
      block(
        plum,
        [2.4, rise + 0.3, 0.42],
        [0, (rise - 0.3) / 2, stage.back + out],
      ),
    );
  for (const line of [0, 1, 2, 3])
    set.add(...microphone(metal, gold, dark, micAt(line)));
  for (const side of [1, -1])
    set.add(
      speaker(dark, gold, cone, side * (stage.left + 1.15), stage.front + 0.5),
    );
  // The arch: two bronze tubes side by side with rungs between, and six lamps hung from it whose beams sweep down over the stage.
  for (const lift of [0, 0.34])
    set.add(
      new Mesh(
        taperedTube(
          Array.from({ length: 41 }, (_, k) => archAt(k / 40, lift)),
          { radius: () => 0.055, sides: 10 },
        ),
        bronze,
      ),
    );
  for (let k = 1; k < 24; k += 1)
    set.add(
      new Mesh(
        taperedTube([archAt(k / 24), archAt((k + 0.5) / 24, 0.34)], {
          radius: () => 0.02,
          sides: 6,
        }),
        bronze,
      ),
    );
  const beams = lampColours.map((colour, index) => {
    const at = archAt(0.2 + (index / (lampColours.length - 1)) * 0.6);
    const lamp = painted(tone, { color: colour, emissive: colour });
    solid.push(lamp);
    set.add(
      turned(
        metal,
        [
          [0.03, 0.1],
          [0.1, 0.04],
          [0.17, -0.2],
          [0.155, -0.2],
        ],
        [at.x, at.y - 0.1, at.z],
      ),
      ball(lamp, 0.12, [at.x, at.y - 0.24, at.z]),
    );
    const glow = new MeshBasicMaterial({
      blending: AdditiveBlending,
      color: colour,
      depthWrite: false,
      opacity: 0,
      side: DoubleSide,
      transparent: true,
    });
    const long = at.y - 0.3;
    const beam = new Mesh(
      new ConeGeometry(0.75, long, 28, 1, true).translate(0, -long / 2, 0),
      glow,
    );
    beam.position.set(at.x, at.y - 0.28, at.z);
    set.add(beam);
    return { beam, glow, phase: index * 1.1 };
  });
  const instruments = buildInstruments(tone, stage.top);
  set.add(instruments.group);
  // The gold ring under the one the player moves.
  const ringPaint = new MeshBasicMaterial({
    blending: AdditiveBlending,
    color: "#ffd27a",
    depthWrite: false,
    side: DoubleSide,
    transparent: true,
  });
  const ring = new Mesh(
    new RingGeometry(0.34, 0.44, 32).rotateX(-Math.PI / 2),
    ringPaint,
  );
  group.add(ring);
  const fading = [...solid, ...instruments.materials];
  for (const material of fading) material.transparent = true;
  return {
    group,
    update(since, time, marked) {
      const shown = since === null ? 0 : stageShown(since);
      set.visible = shown > 0.001;
      ring.visible = set.visible && marked !== null;
      if (!set.visible) return;
      for (const material of fading) material.opacity = shown;
      const beat = (time * beatsPerSecond) % 1;
      const playing =
        since !== null && since >= farewell.show[0] && since < farewell.show[1];
      for (const { beam, glow, phase } of beams) {
        beam.rotation.z = Math.sin(time * 0.9 + phase) * 0.35;
        beam.rotation.x = Math.cos(time * 0.7 + phase) * 0.2;
        glow.opacity = shown * (playing ? 0.1 + (1 - beat) * 0.08 : 0.05);
      }
      instruments.update(playing ? beat : 0.9);
      if (marked !== null) {
        ring.position.set(marked.x, stage.top + 0.03, marked.z);
        ringPaint.opacity = 0.55 + Math.sin(time * 5) * 0.25;
      }
    },
  };
}
