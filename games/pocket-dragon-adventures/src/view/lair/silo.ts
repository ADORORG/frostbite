import {
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
  Vector3,
} from "three";

import { box } from "../../rules/geometry.ts";
import { shafts } from "../../rules/places.ts";
import type { Glows } from "../fx/glow.ts";
import type { Lamp } from "../lights.ts";
import { dressed } from "../treasures/looks.ts";
import { bakedLook } from "../world/baked.ts";
import works from "../world/data/works.json" with { type: "json" };
import { lightOf, metres, neonColours, shell } from "./build.ts";
import {
  accents,
  deck,
  eaves,
  half,
  liftAt,
  padWide,
  rails,
  shaftOf,
} from "./decks.ts";
import { buildGantry } from "./gantry.ts";
import { storey } from "./lift.ts";
import { brass } from "./rocket-paint.ts";
import { buildRoof } from "./roof.ts";

// The Lair's one great tower: three floors, each a ring round the shaft the rocket stands in, with a rail at its edge so there is all of it to
// look up at and down to; a lift on each to the next; a blast pit under the engine; and the roof. The rules have the floors side by side;
// here the whole tower is moved so the floor the dragon is on lies where the rules have it.
export interface Silo {
  readonly group: Group;
  update(
    now: {
      readonly stage: 1 | 2 | 3;
      // How far through a ride up it is (null when standing), whether each lift has power, how far open the roof is, and how hard the
      // rocket's engine burns.
      readonly ride: number | null;
      readonly power: readonly boolean[];
      readonly roof: number;
      readonly thrust: number;
    },
    time: number,
    glows: Glows,
    from: number,
    lamps: Lamp[],
  ): number;
}

const teal = new Color(neonColours.teal);
const ember = new Color("#ff6a1e");
const spot = new Vector3();
// Where the dragon comes up on the next floor, a step from it.
export const middleOf = (stage: 1 | 2 | 3): number =>
  metres(shafts[stage - 1]?.z ?? 0);

export function buildSilo(): Silo {
  const group = new Group();
  group.name = "silo";
  const area = box(-half * 1_000, -half * 1_000, half * 1_000, half * 1_000);
  for (const level of [0, 1, 2]) {
    const walls = shell(
      area,
      storey,
      accents[level] ?? accents[0],
      level === 2 ? 0.03 : 0,
      false,
    );
    walls.position.y = level * storey;
    group.add(walls, deck(level));
    if (level > 0) group.add(rails(level));
  }
  const wide = half * 1.06;
  const roof = buildRoof(wide);
  roof.group.position.y = storey * 3 - 0.1;
  const under = eaves(wide);
  under.position.y = storey * 3 - 0.16;
  group.add(roof.group, under);
  // The pit under the engine.
  const burning = { value: 0.4 };
  const glowing = dressed(
    bakedLook(works.scales, { envMapIntensity: 1.2, side: 2 }, true),
    `
  diffuseColor.rgb *= 0.32;
  float deep_ = smoothstep(0.6, -3.6, vOwn.y);
  totalEmissiveRadiance += vec3(1.0, 0.27, 0.04) * deep_ * deep_ * burning * (0.85 + 0.15 * sin(treasureTime * 9.0 + vOwn.x * 2.0));`,
    { burning },
    "uniform float burning;",
  );
  const wall = new CylinderGeometry(3.4, 2.6, 7, 48, 4, true);
  const wound = wall.getAttribute("uv");
  for (let i = 0; i < wound.count; i += 1)
    wound.setXY(i, wound.getX(i) * 5, wound.getY(i) * 1.75);
  const pit = new Mesh(wall, glowing);
  pit.position.y = -3.52;
  const bottom = new Mesh(new CylinderGeometry(2.7, 2.7, 0.2, 40), glowing);
  bottom.position.y = -6.8;
  const curb = new Mesh(
    new TorusGeometry(3.45, 0.16, 10, 64).rotateX(Math.PI / 2),
    brass,
  );
  curb.position.y = 0.08;
  group.add(pit, bottom, curb, buildGantry());
  // The lifts: a disc each, and the posts of light it runs between.
  const pads = liftAt.map((at, k) => {
    const pad = new Group();
    const disc = new Mesh(
      new CylinderGeometry(padWide, padWide * 0.82, 0.22, 48),
      new MeshStandardMaterial({
        color: "#3a3450",
        metalness: 0.7,
        roughness: 0.3,
      }),
    );
    disc.position.y = -0.09;
    const light = lightOf(neonColours.teal, true);
    const edge = new Mesh(
      new TorusGeometry(padWide - 0.12, 0.05, 8, 56).rotateX(Math.PI / 2),
      light,
    );
    edge.position.y = 0.05;
    const inner = new Mesh(
      new TorusGeometry(padWide * 0.45, 0.035, 8, 40).rotateX(Math.PI / 2),
      light,
    );
    inner.position.y = 0.04;
    pad.add(disc, edge, inner);
    pad.position.set(at.x, k * storey, at.z);
    const shaft = new Mesh(
      new CylinderGeometry(padWide, padWide, storey, 40, 1, true),
      shaftOf(),
    );
    shaft.position.set(at.x, k * storey + storey / 2, at.z);
    group.add(pad, shaft);
    return { light, pad, shaft };
  });
  const lampOf = (colour: Color, power: number, reach: number) => ({
    at: new Vector3(),
    colour,
    flicker: 0.15,
    power,
    reach,
  });
  const pitLamp = lampOf(ember, 30, 17);
  const washes = [
    [new Color("#ff9a5a"), new Color("#7a8cff")],
    [new Color("#a8ffb0"), new Color("#6ad8ff")],
    [new Color("#ff9ad0"), new Color("#9a8cff")],
  ].map((pair) => pair.map((colour) => lampOf(colour, 26, 22)));
  return {
    group,
    update(
      { power, ride, roof: open, stage, thrust },
      time,
      glows,
      from,
      lamps,
    ) {
      const level = stage - 1;
      group.position.set(0, -level * storey, middleOf(stage));
      roof.open(open);
      burning.value = 0.8 + 0.15 * Math.sin(time * 2.3) + 5 * thrust;
      group.traverse((part) => {
        if (part.name === "arms") part.visible = thrust < 0.5;
      });
      let glow = from;
      // Its pilot flames, licking up out of the pit.
      if (level === 0)
        for (let k = 0; k < 9; k += 1) {
          const a = k * 2.4;
          const r = k === 0 ? 0 : 1.1 + 0.9 * ((k * 0.37) % 1);
          spot.set(
            Math.cos(a) * r,
            -2.5 - 0.5 * ((k * 0.61) % 1),
            middleOf(stage) + Math.sin(a) * r,
          );
          glows.set(glow, spot, 1.7 + 0.5 * ((k * 0.43) % 1), ember, 0.62, 1);
          glow += 1;
        }
      pads.forEach(({ light, pad, shaft }, k) => {
        // Up behind the dragon it stays up; before that it waits on its own floor.
        const risen = level > k + 1 ? 1 : level === k + 1 ? (ride ?? 1) : 0;
        pad.position.y = storey * (k + risen);
        const live = power[k] === true || level > k;
        light.color.set(live ? neonColours.teal : neonColours.red);
        light.opacity = live ? 0.75 + 0.25 * Math.sin(time * 5) : 0.35;
        shaft.visible = live && level === k;
        if (Math.abs(level - k) > 1) return;
        spot.copy(pad.position).add(group.position);
        glows.set(
          glow,
          spot.setY(spot.y + 0.3),
          2.6,
          live ? teal : ember,
          0.2,
          0,
        );
        glow += 1;
      });
      pitLamp.at.set(0, 0.7 - level * storey, middleOf(stage));
      pitLamp.power = 30 + 160 * thrust;
      lamps.push(pitLamp);
      washes[level]?.forEach((wash, k) => {
        wash.at.set(
          k === 0 ? -9 : 9,
          5.4,
          middleOf(stage) + (k === 0 ? 8 : -8),
        );
        lamps.push(wash);
      });
      return glow;
    },
  };
}
