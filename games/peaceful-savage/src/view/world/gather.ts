import { Group, Matrix4, Mesh, Quaternion, Vector3 } from "three";

import { clues, clueSpot, mirrors, relics } from "../../rules/collect.ts";
import { zoneAt } from "../../rules/geometry.ts";
import { plasmaAt } from "../../rules/tick.ts";
import type { PlayState } from "../../rules/types.ts";
import { energy, ray, together } from "../fx/energy.ts";
import { createMotes } from "../fx/motes.ts";
import { plasmaBalls } from "../fx/plasma.ts";
import { lookingGlass, stillPond } from "./glass.ts";
import { groundAt, pond } from "./meadow.ts";
import { hung } from "./hung.ts";
import { modelled } from "./modelled.ts";
import { plainStuff, relicOnStand, relicStuffs } from "./relics.ts";
import { moon } from "./vanity.ts";
import { metres } from "./rooms.ts";

// How near (millimetres, in the same room) the lead must be for a glass to show the world.
const pondReach = 12_000;
const glassReach = 5_000;

// What there is to gather and where to stand still: bubbles of plasma bobbing in the air; clues (rolled parchment, sealed, stardust round it, seen only
// in Savage Vision); the relics under their bells of glass (relics.ts); the mirrors (oval and silver, warming once used); and the
// maridium threads a healed grey one lets fall.
export interface Gathered {
  readonly group: Group;
  update(state: PlayState, vision: boolean, time: number): void;
}

// A thread of maridium a healed one lets fall: a skein of living light, wound round on itself.
function skein(): Mesh {
  const light = energy({
    edge: "#ffb43a",
    far: "#ff7fc0",
    power: 1.1,
    pulses: 9,
    speed: 0.9,
  });
  const mesh = new Mesh(
    together(
      [0, 1, 2].map((k) =>
        ray(
          Array.from({ length: 160 }, (_, at) => {
            const t = (at / 159) * Math.PI * 2;
            const r = 0.13 + 0.035 * Math.cos(t * 9 + k * 2.1);
            return new Vector3(
              Math.cos(t) * r,
              0.035 * Math.sin(t * 9 + k * 2.1),
              Math.sin(t) * r,
            );
          }),
          0.0042,
          5,
        ),
      ),
    ),
    light,
  );
  mesh.name = "thread";
  return mesh;
}

// `pixels` is how fine the pictures in the looking glasses and the pond are (0 for none: they show a plain sheen).
export function buildGathered(pixels: number): Gathered {
  const group = new Group();
  const plasma = plasmaBalls(72);
  group.add(plasma);
  const clueMeshes = clues.map((_, index) => {
    const scroll = modelled("scroll", relicStuffs(), plainStuff());
    const dust = createMotes({
      colours: ["#ffd98a", "#fff3cf", "#ffb0d8"],
      count: 40,
      flow: "orbit",
      high: 0,
      seed: 811 + index,
      size: 0.035,
      wide: 0.24,
    });
    dust.show(1);
    scroll.scale.setScalar(1.3);
    scroll.add(dust.points);
    group.add(scroll);
    return scroll;
  });
  const relicGroups = relics.map((each, index) => {
    const { group: made } = relicOnStand(each.id, index * 3.3 + 1);
    made.position.set(
      metres(each.x),
      groundAt(metres(each.x), metres(each.z)),
      metres(each.z),
    );
    group.add(made);
    return made;
  });
  // The looking glasses on their walls; the pond lies in the meadow.
  const glasses = mirrors.map((each) => {
    const wall = hung[each.id];
    const made =
      wall === undefined
        ? stillPond(pond.wide, pond.deep, pixels)
        : lookingGlass(0.5, 0.8, pixels);
    if (wall === undefined) made.group.position.set(pond.x, pond.level, pond.z);
    else {
      made.group.position.set(wall.x, wall.high, wall.z);
      made.group.scale.setScalar(wall.size);
      made.group.rotation.y = wall.turn;
    }
    group.add(made.group);
    return made;
  });
  // And the round glass of the vanity, which only shows whoever stands before it.
  const round = lookingGlass(moon.half, moon.half, pixels, false);
  round.group.position.copy(moon.at);
  round.group.rotation.y = moon.turn;
  group.add(round.group);
  const threads = Array.from({ length: 6 }, () => {
    const coil = skein();
    group.add(coil);
    return coil;
  });
  const matrix = new Matrix4();
  const hidden = new Matrix4().makeScale(0, 0, 0);
  return {
    group,
    update(state, vision, time) {
      state.plasmaAt.forEach((_, mote) => {
        if (state.plasmaTaken[mote] === true) {
          plasma.setMatrixAt(mote, hidden);
          return;
        }
        const at = plasmaAt(state, mote);
        const x = metres(at.x);
        const z = metres(at.z);
        matrix.compose(
          new Vector3(
            x,
            groundAt(x, z) + 0.9 + Math.sin(time * 2 + mote) * 0.12,
            z,
          ),
          new Quaternion(),
          new Vector3(1, 1, 1).multiplyScalar(
            0.8 + Math.sin(time * 4 + mote) * 0.2,
          ),
        );
        plasma.setMatrixAt(mote, matrix);
      });
      plasma.instanceMatrix.needsUpdate = true;
      clueMeshes.forEach((scroll, index) => {
        const clue = clues[index];
        if (clue === undefined) return;
        const at = clueSpot(clue, state.clueAt[index]);
        scroll.visible =
          state.cluesTaken[index] !== true &&
          (state.cluesSeen[index] === true || vision);
        scroll.position.set(
          metres(at.x),
          groundAt(metres(at.x), metres(at.z)) +
            0.6 +
            Math.sin(time * 1.7 + index) * 0.08,
          metres(at.z),
        );
        scroll.rotation.y = time * 0.8;
      });
      relicGroups.forEach((made, index) => {
        made.visible = state.relicsTaken[index] !== true;
        made.rotation.y = Math.sin(time * 0.6 + index) * 0.2;
      });
      // A glass is silver until it has shown someone themself; then it holds a warm gold.
      const shows =
        pixels > 0 && (state.moment === null || state.moment.kind === "mirror");
      const off = (at: { readonly x: number; readonly z: number }): number =>
        zoneAt(at) === zoneAt(state)
          ? Math.hypot(at.x - state.x, at.z - state.z)
          : Number.POSITIVE_INFINITY;
      const before = shows && off(moon.stand) < moon.reach;
      round.update(false, time, before);
      glasses.forEach((glass, index) => {
        const at = mirrors[index];
        // The world is drawn again for a glass, so only for one that is being looked into, or could be: near by, with nothing being made,
        // and never for two at once.
        const near =
          at !== undefined &&
          shows &&
          !before &&
          off(at) < (at.id === "pond" ? pondReach : glassReach);
        glass.update(state.mirrorsUsed[index] === true, time, near);
      });
      threads.forEach((coil, index) => {
        const grey = state.greys[index];
        coil.visible = grey?.thread === 1;
        if (grey === undefined) return;
        const x = metres(grey.dropX);
        const z = metres(grey.dropZ);
        coil.position.set(
          x,
          groundAt(x, z) + 0.12 + Math.sin(time * 3 + index) * 0.04,
          z,
        );
        coil.rotation.set(0.35 * Math.sin(time * 0.9), time * 0.8, 0);
      });
    },
  };
}
