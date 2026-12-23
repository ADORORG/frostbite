import {
  type BufferGeometry,
  Color,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  OctahedronGeometry,
  Quaternion,
  Vector3,
} from "three";

import { lastFew, shardHere } from "../../hunting.ts";
import { shards } from "../../rules/level.ts";
import { has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { loadTreasures, type TreasureName } from "../treasures/load.ts";
import { gemLook } from "../treasures/looks.ts";
import { buildBeacons } from "./beacons.ts";
import { heightAt } from "./relief.ts";

// The crystal shards, cut gems in four cuts, turning where they float: every colour runs through them, each sheds a glow of the colour it is
// showing and stands in a shimmer of it, and gathered it bursts into sparks of all of them. The last few shine brighter, through the walls.
export interface Shards {
  readonly group: Group;
  // Draws them, their glows written from glow `first` on; returns how many it wrote.
  update(
    state: PlayState,
    time: number,
    hero: Vector3,
    fire: Particles,
    glows: Glows,
    first: number,
  ): number;
}

const cuts: readonly TreasureName[] = ["GemA", "GemB", "GemC", "GemD"];
const seen = 24;
const hidden = new Matrix4().makeScale(0, 0, 0);
const matrix = new Matrix4();
const spot = new Vector3();
const push = new Vector3();
const turn = new Quaternion();
const angles = new Euler();
const size = new Vector3();
const hue = new Color();

// Sparks in six colours round the wheel.
const gleams = Array.from({ length: 6 }, (_, k) => ({
  ...sprays.pixel,
  from: new Color().setHSL(k / 6, 1, 0.75),
  size: 0.075,
  to: new Color().setHSL(k / 6 + 0.12, 1, 0.5),
}));

export function buildShards(): Shards {
  const group = new Group();
  group.name = "shards";
  const look = gemLook(true);
  const rough: BufferGeometry = new OctahedronGeometry(0.11, 0).scale(
    1,
    2.4,
    1,
  );
  const meshes = cuts.map((_, cut) => {
    const mesh = new InstancedMesh(
      rough,
      look,
      shards.filter((__, index) => index % cuts.length === cut).length,
    );
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  void loadTreasures().then((treasures) =>
    cuts.forEach((name, cut) => {
      const mesh = meshes[cut];
      if (mesh !== undefined) mesh.geometry = treasures.mesh(name).geometry;
    }),
  );
  const beacons = buildBeacons(shards.length);
  group.add(beacons.mesh);
  let before = 0;
  let lastTick = -1;
  return {
    group,
    update(state, time, hero, fire, glows, first) {
      if (state.tick < lastTick) before = state.shards;
      lastTick = state.tick;
      let written = 0;
      const few = lastFew(state);
      shards.forEach((point, index) => {
        const mesh = meshes[index % cuts.length];
        const slot = Math.floor(index / cuts.length);
        const x = point.x / 1000;
        const z = point.z / 1000;
        spot.set(
          x,
          heightAt(x, z) + 0.66 + Math.sin(time * 1.8 + index) * 0.07,
          z,
        );
        if (has(state.shards, index)) {
          mesh?.setMatrixAt(slot, hidden);
          beacons.set(index, spot, hue, 0);
          if (!has(before, index))
            for (let k = 0; k < 26; k += 1) {
              const round = k * 2.399;
              const up = 1 - (k / 26) * 1.7;
              const out = Math.sqrt(Math.max(0, 1 - up * up)) * 2.6;
              const gleam = gleams[k % gleams.length];
              if (gleam !== undefined)
                fire.emit(
                  spot,
                  push.set(
                    Math.cos(round) * out,
                    up * 2.6 + 0.8,
                    Math.sin(round) * out,
                  ),
                  gleam,
                  0.08,
                );
            }
          return;
        }
        mesh?.setMatrixAt(
          slot,
          matrix.compose(
            spot,
            turn.setFromEuler(
              angles.set(
                0.16 * Math.sin(time * 0.9 + index),
                time * 0.9 + index,
                0.12,
              ),
            ),
            size.setScalar(1.05 + 0.04 * Math.sin(time * 2.4 + index * 2)),
          ),
        );
        hue.setHSL((time * 0.09 + index * 0.37) % 1, 1, 0.6);
        const far = spot.distanceTo(hero);
        const last = few && shardHere(state, index);
        const beat = 0.8 + 0.2 * Math.sin(time * 3.4 + index);
        // It dims as the dragon comes right up to it, so the gem itself is seen.
        const near = Math.min(1, Math.max(0.25, (far - 0.6) / 3));
        // Outside, or running for its life, the dragon is past looking for them.
        const lit =
          state.phase === "explore" ? (last ? 1.6 : 0.9) * beat * near : 0;
        beacons.set(index, spot, hue, lit);
        if (far > seen) return;
        glows.set(
          first + written,
          spot,
          last ? 1.1 * beat : 0.75,
          hue,
          last ? 0.26 : 0.15,
          0,
        );
        written += 1;
      });
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
      beacons.done(time, few);
      before = state.shards;
      return written;
    },
  };
}
