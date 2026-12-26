import { Color, Group, Mesh, SphereGeometry, Vector3 } from "three";

import {
  answerStones,
  floorOne,
  lifts,
  shafts,
  tablet,
} from "../../rules/places.ts";
import { riddleNow } from "../../rules/riddles.ts";
import { riddles } from "../../script/riddles.ts";
import {
  beamOf,
  lightOf,
  metres,
  neonColours,
  setDown,
  tubeOf,
} from "./build.ts";
import type { Place } from "./grounds.ts";
import { buildSign } from "./signs.ts";
import { buildTanks } from "./tanks.ts";

// The engine floor, as far as its riddles go: fuel tanks round the walls, a tablet with the riddle on it at the foot of the rocket, three
// stones with an answer turning over each in a ball of light, and over the lift two rings that go out as the riddles are answered.
const spot = new Vector3();
const middle = metres(shafts[0]?.z ?? 0);
const teal = new Color(neonColours.teal);
const pink = new Color(neonColours.pink);

export function buildHall(): Place {
  const group = new Group();
  group.name = "hall";
  const tanks = buildTanks();
  tanks.group.position.z = middle;
  const stone = setDown("Monolith", tablet, 0, 0.92);
  const doorZ = floorOne.z1 + 350;
  const back = setDown("DoorL", { x: 0, z: doorZ }, Math.PI, 1.15);
  const back2 = setDown("DoorR", { x: 0, z: doorZ }, Math.PI, 1.15);
  group.add(tanks.group, stone, back, back2);
  const seals = [0, 1].map((k) => {
    const ring = tubeOf(
      Array.from({ length: 24 }, (_, j) => {
        const a = (j / 24) * Math.PI * 2;
        const r = 1.35 - 0.42 * k;
        return new Vector3(Math.cos(a) * r, 2.35 + Math.sin(a) * r, 0);
      }),
      0.05,
      lightOf(k === 0 ? neonColours.pink : neonColours.gold, true),
      true,
    );
    ring.position.z = metres(lifts[0]?.z ?? 0);
    group.add(ring);
    return ring;
  });
  // Every answer to every riddle, over its stone, one set shown at a time.
  const sets = riddles.map((riddle) => {
    const set = new Group();
    riddle.signs.forEach((sign, k) => {
      const at = answerStones[k];
      if (at === undefined) return;
      const mark = buildSign(sign, 0.62, "#bff6ff");
      mark.position.set(metres(at.x), 1.5, metres(at.z));
      set.add(mark);
    });
    set.visible = false;
    group.add(set);
    return set;
  });
  const orbs = answerStones.map((at) => {
    group.add(setDown("Plinth", at));
    const orb = new Mesh(
      new SphereGeometry(0.5, 24, 16),
      beamOf(neonColours.teal, 0.12),
    );
    orb.position.set(metres(at.x), 1.5, metres(at.z));
    group.add(orb);
    return orb;
  });
  const lamps = [
    {
      at: new Vector3(metres(tablet.x), 1.6, metres(tablet.z) + 1),
      colour: teal,
      flicker: 0.1,
      power: 5,
      reach: 8,
    },
    {
      at: new Vector3(0, 3, metres(lifts[0]?.z ?? 0) + 1.6),
      colour: pink,
      flicker: 0,
      power: 6,
      reach: 9,
    },
    {
      at: new Vector3(0, 4.6, metres(answerStones[1]?.z ?? 0) + 2),
      colour: new Color("#9db8ff"),
      flicker: 0,
      power: 9,
      reach: 14,
    },
  ];
  return {
    group,
    update(_state, lair, time, _dt, glows, from, lights) {
      const asking = riddleNow(lair);
      sets.forEach((set, k) => {
        set.visible = k === asking;
        if (!set.visible) return;
        for (const [j, mark] of set.children.entries()) {
          mark.rotation.y = 0.35 * Math.sin(time * 0.9 + j * 2);
          mark.position.y = 1.5 + 0.05 * Math.sin(time * 1.7 + j);
        }
      });
      tanks.update(time, lights);
      let glow = from;
      orbs.forEach((orb, k) => {
        orb.visible = asking >= 0;
        orb.scale.setScalar(1 + 0.03 * Math.sin(time * 2.4 + k * 2));
        if (asking < 0) return;
        glows.set(glow, spot.copy(orb.position), 1.7, teal, 0.13, 0);
        glow += 1;
      });
      seals.forEach((ring, k) => {
        ring.visible = lair.answered <= k;
        ring.position.y = 0.12 * Math.sin(time * 1.4 + k);
      });
      lights.push(...lamps);
      return glow;
    },
  };
}
