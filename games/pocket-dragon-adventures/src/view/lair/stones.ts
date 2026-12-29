import {
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  type PerspectiveCamera,
  Vector3,
} from "three";

import { sockets, stoneStarts } from "../../rules/places.ts";
import { allStones, stoneCount } from "../../rules/stones.ts";
import { has } from "../../rules/state.ts";
import type { Lair, PlayState } from "../../rules/types.ts";
import { ease } from "../beast/stance.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Lamp } from "../lights.ts";
import { createGeode, createSocket } from "../world/geode.ts";
import { beamOf, metres } from "./build.ts";
import { stoneColours } from "./stone-colours.ts";
import {
  babySeconds,
  hatchBeats,
  openFor,
  risen,
  signed,
  stoneSeconds,
} from "./stone-times.ts";

// The loading floor's puzzle: three sockets let into the floor, the shape and the colour each wants burning in the air over it; and three
// stones that grind along the floor as the dragon shoves them, dust at their feet, leaning into it. One that is home lights its socket. With
// all three home they glow through their cracks, rock, and open, and sink away once the hatchlings are out.
export interface StonesDraw {
  readonly state: PlayState;
  readonly lair: Lair;
  readonly alpha: number;
  readonly time: number;
  readonly dt: number;
  readonly camera: PerspectiveCamera;
  readonly glows: Glows;
  readonly from: number;
  readonly lamps: Lamp[];
  readonly fire: Particles;
  readonly dust: Particles;
}
export interface StonesView {
  readonly group: Group;
  // Returns the glows after its own, and how hard the ground shakes.
  update(draw: StonesDraw): { readonly glows: number; readonly shake: number };
}

const colours = stoneColours.map((hue) => new Color(hue));
const glitter = colours.map((to) => ({
  ...sprays.pixel,
  from: new Color("#fff4e0"),
  size: 0.05,
  to,
}));
const spot = new Vector3();
const push = new Vector3();
const socketAt = sockets.map(
  (at) => new Vector3(metres(at.x), 0, metres(at.z)),
);
// How high a shape hangs over its socket, and how big it is there.
const signs = { big: 3.9, high: 2.6 } as const;

// A shaft of light, open at both ends, all its light at its foot.
function fading(): CylinderGeometry {
  const shape = new CylinderGeometry(0.8, 0.56, 2.2, 32, 6, true);
  const spots = shape.getAttribute("position");
  const light = Array.from({ length: spots.count }, (_, i) => {
    const left = Math.max(0, 0.5 - spots.getY(i) / 2.2) ** 1.7;
    return [left, left, left];
  });
  shape.setAttribute("color", new Float32BufferAttribute(light.flat(), 3));
  return shape;
}

export function createStones(): StonesView {
  const group = new Group();
  group.name = "stones";
  const wells = sockets.map((_, k) => {
    const all = Array.from({ length: stoneCount }, (__, want) =>
      createSocket(want),
    );
    const shaft = new Mesh(fading(), beamOf("#ffffff", 0.34));
    shaft.material.vertexColors = true;
    shaft.position.copy(socketAt[k] ?? spot).setY(1.2);
    group.add(shaft);
    return { all, shaft };
  });
  const rocks = stoneStarts.map((at, k) => {
    const rock = createGeode(k);
    rock.group.rotation.y = 0.5 + k * 1.9;
    group.add(rock.group);
    return {
      at: new Vector3(metres(at.x), 0, metres(at.z)),
      lean: new Vector3(),
      rock,
      was: new Vector3(metres(at.x), 0, metres(at.z)),
    };
  });
  for (const { all } of wells)
    for (const well of all) group.add(well.group, well.sign);
  const lampsOwn = wells.map((_, k) => ({
    at: (socketAt[k] ?? spot).clone().setY(2),
    colour: new Color(),
    flicker: 0.1,
    power: 0,
    reach: 8,
  }));

  const wellsUpdate = (draw: StonesDraw, set: number, from: number): number => {
    const { alpha, camera, glows, lamps, lair, state, time } = draw;
    const rising = stoneSeconds(state, alpha);
    const hatching = babySeconds(state, alpha);
    const gone = (lair.stones?.born ?? -1) >= 0;
    let glow = from;
    wells.forEach(({ all, shaft }, k) => {
      const want = lair.stones?.pattern[k] ?? k;
      const at = socketAt[k] ?? spot;
      const home = has(set, want);
      const lit = rising === null ? 1 : signed(rising, k);
      const up = rising === null ? 1 : ease((rising - 0.15 * k) / 0.8);
      all.forEach((well, kind) => {
        well.group.visible = kind === want;
        well.sign.visible = kind === want && lit > 0 && !gone;
        if (kind !== want) return;
        well.group.position.copy(at).setY(-0.34 * (1 - up));
        well.warm(home ? 1 + 0.4 * Math.sin(time * 3 + k) : 0.45 * lit);
        // It hangs there, breathing; and once its stone is home it settles over it, small, and spins.
        const bob = 0.07 * Math.sin(time * 1.7 + k * 2);
        well.sign.position.copy(at).setY(home ? 1.95 + bob : signs.high + bob);
        well.sign.scale.setScalar(
          (home ? 1.5 : signs.big) *
            lit *
            (1 + 0.04 * Math.sin(time * 2.6 + k)),
        );
        well.sign.rotation.y = home
          ? time * 1.8
          : Math.atan2(camera.position.x - at.x, camera.position.z - at.z) +
            0.16 * Math.sin(time * 0.9 + k);
      });
      shaft.visible = lit > 0 && !home;
      const colour = colours[want];
      const lamp = lampsOwn[k];
      if (colour === undefined || lamp === undefined) return;
      lamp.colour.copy(colour);
      shaft.material.color.copy(colour);
      shaft.material.opacity = 0.34 * lit;
      lamp.power = (home ? 9 : 5) * lit * (hatching === null && gone ? 0.4 : 1);
      if (lamp.power > 0) lamps.push(lamp);
      glows.set(
        glow,
        spot.copy(at).setY(gone ? 0.15 : signs.high),
        gone ? 1.6 : 2.3,
        colour,
        (gone ? 0.16 : home ? 0 : 0.2) * lit,
        0,
      );
      glow += 1;
    });
    return glow;
  };

  return {
    group,
    update(draw) {
      const { alpha, dt, dust, fire, glows, lair, state, time } = draw;
      const { stones } = lair;
      group.visible = stones !== null;
      if (stones === null) return { glows: draw.from, shake: 0 };
      const rising = stoneSeconds(state, alpha);
      const hatching = babySeconds(state, alpha);
      const over = stones.born >= 0 && hatching === null;
      let glow = wellsUpdate(draw, stones.set, draw.from);
      let shake = 0;
      rocks.forEach(({ at, lean, rock, was }, k) => {
        const target = stones.at[k] ?? { x: 0, z: 0 };
        rock.group.visible = !over;
        const colour = colours[k];
        if (over || colour === undefined) return;
        spot.set(metres(target.x), 0, metres(target.z));
        // (Put straight there when the run has jumped.)
        if (at.distanceTo(spot) > 2.5) at.copy(spot);
        else at.lerp(spot, 1 - Math.exp(-20 * dt));
        const up = rising === null ? 1 : risen(rising, k);
        const moved = push.subVectors(at, was).divideScalar(Math.max(dt, 1e-3));
        moved.y = 0;
        const pace = Math.min(3, moved.length());
        // Leaning the way it goes, and shuddering as it grinds.
        lean.lerp(moved.multiplyScalar(0.035), 1 - Math.exp(-9 * dt));
        was.copy(at);
        const s = hatching ?? -1;
        const open = openFor(s, k);
        const rock_ =
          s < 0 || open > 0
            ? 0
            : ease(s / 1.2) * 0.075 * Math.sin(time * (15 + 9 * ease(s / 2)));
        const on = Math.min(
          ...socketAt.map((well) => Math.hypot(well.x - at.x, well.z - at.z)),
        );
        const sink = ease((s - hatchBeats.sinks) / 0.9);
        rock.group.position.set(
          at.x,
          0.055 * (1 - ease(on / 1.1)) - 1.55 * (1 - up) - 1.2 * sink,
          at.z,
        );
        rock.group.rotation.x =
          lean.z + rock_ + 0.006 * pace * Math.sin(time * 41);
        rock.group.rotation.z = -lean.x + 0.7 * rock_ * Math.cos(time * 3 + k);
        const home = has(stones.set, k);
        rock.warm(
          s >= 0
            ? 0.3 +
                1.4 * ease(s / hatchBeats.opens) * (1 - 0.7 * ease(open / 2))
            : home
              ? 0.35
              : 0.05 + 0.05 * Math.sin(time * 2 + k),
        );
        // Its top goes up and over behind it, and lies there.
        const t = Math.max(0, open);
        const flown = Math.min(1, t / 0.85);
        rock.top.position.set(
          0.95 * flown * Math.cos(k * 2.2 + 0.6),
          t > 0 ? Math.max(-0.62, 3.6 * t - 5.1 * t * t) : 0,
          -0.95 * flown * Math.sin(k * 2.2 + 0.6),
        );
        rock.top.rotation.set(2.5 * flown, 0.4 * flown, 0.8 * flown);
        const rumbling = up > 0 && up < 1;
        if (rumbling || pace > 0.25)
          for (let j = 0; j < (rumbling ? 2 : 1); j += 1) {
            const a = time * 37 + j * 2.6 + k;
            dust.emit(
              spot.set(at.x + 0.6 * Math.cos(a), 0.1, at.z + 0.6 * Math.sin(a)),
              push.set(Math.cos(a) * 0.7, 0.5, Math.sin(a) * 0.7),
              sprays.dust,
              rumbling ? 0.9 : 0.5,
            );
          }
        if (rumbling) shake += 0.012;
        if (open > 0 && open < 0.5) shake += 0.02 * (1 - open * 2);
        // The burst of it opening; and the last of the shells going up in glitter.
        const spray = glitter[k];
        const many = open > 0 && open < 0.16 ? 9 : sink > 0 && sink < 1 ? 3 : 0;
        for (let j = 0; spray !== undefined && j < many; j += 1) {
          const a = time * 53 + j * 0.7;
          const out = 1.1 + 0.9 * Math.sin(j * 5.3 + time * 31);
          fire.emit(
            spot.set(at.x, 0.85 - 0.6 * sink, at.z),
            push.set(
              Math.cos(a) * out,
              2.6 * (1 - 0.6 * sink),
              Math.sin(a) * out,
            ),
            spray,
            0.9,
          );
        }
        const flash = open > 0 ? Math.exp(-3.2 * open) : 0;
        glows.set(
          glow,
          spot.set(at.x, 0.8, at.z),
          2.2 + 2.4 * flash,
          colour,
          (0.06 + 0.14 * (s >= 0 ? ease(s / 2) : 0) + 0.5 * flash) *
            up *
            (1 - sink),
          0,
        );
        glow += 1;
      });
      return {
        glows: glow,
        shake: stones.set === allStones || rising !== null ? shake : 0,
      };
    },
  };
}
