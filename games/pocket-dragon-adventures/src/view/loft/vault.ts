import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";

import { ticksPerSecond } from "../../rules/constants.ts";
import { rooms } from "../../rules/level.ts";
import { inMoment, pipeTicks, vaultMoment } from "../../rules/moments.ts";
import { vaultSpot } from "../../rules/places.ts";
import type { PlayState } from "../../rules/types.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { lightShaft } from "../fx/shafts.ts";
import { metres } from "../lair/build.ts";
import type { Lamp } from "../lights.ts";
import { heights } from "../world/halls.ts";
import {
  caveCracks,
  caveDeep,
  caveEdge,
  caveFall,
  caveFrames,
  caveHalf,
  cavePace,
} from "./cave.ts";
import { skyBeyond } from "./hole.ts";
import { createOmen } from "./omen.ts";
import { fallenLeaf } from "./stems.ts";
import { chance, hangingVines } from "./vines.ts";

// The flute's answer, in the Crossing: light runs out through the cracks in the ceiling, stones shake loose, and it comes down in lumps
// that burst on the floor; the moon looks in through the ragged hole they leave; and vines drop through it, stretch, crack like a whip and
// hang there to be climbed, their torn leaves drifting down after them. Before that, once every shard is found, it only stirs (`omen.ts`). The dragon shoulders the fallen stones aside as it walks.
export interface VaultView {
  readonly group: Group;
  readonly lamp: Lamp;
  // Moves it on; returns how hard the camera shakes.
  update(
    state: PlayState,
    alpha: number,
    time: number,
    dust: Particles,
    fire: Particles,
  ): number;
}

const top = heights.crossing;
export const breaks = 1.3;
export const drops = 3.5;
const fallen = caveFrames / cavePace;
const torn = 34;
const moon = new Color("#aebcff");
const shoulder = 0.46;
const spot = new Vector3();
const push = new Vector3();
const turn = new Quaternion();
const spin = new Quaternion();
const size = new Vector3();
const matrix = new Matrix4();
const up = new Vector3(0, 1, 0);
const across = new Vector3(1, 0, 0);
const part = (t: number): number => Math.max(0, Math.min(1, t));

export function buildVault(): VaultView {
  const group = new Group();
  group.name = "vault";
  const [x, z] = [metres(vaultSpot.x), metres(vaultSpot.z)];
  const edge = caveEdge();
  const fall = caveFall();
  const cracks = caveCracks();
  for (const one of [edge, fall.mesh, cracks.mesh]) one.position.set(x, top, z);
  const sky = skyBeyond(caveHalf * 2, new Vector3(x, top + caveDeep + 0.02, z));
  const vines = hangingVines(top + 0.55, 0.5, 9, 3);
  const shaft = lightShaft(new Vector3(x, top, z), top, 2, "#b9c8ff", 0);
  const omen = createOmen();
  const leaves = new InstancedMesh(...fallenLeaf(), torn);
  leaves.frustumCulled = false;
  group.add(edge, fall.mesh, cracks.mesh, sky, vines, shaft.mesh, leaves);
  group.add(omen.group);
  const lamp = {
    at: new Vector3(x + 0.4, 4.7, z - 0.7),
    colour: moon.clone(),
    flicker: 0,
    power: 0,
    reach: 12,
  };
  // How far each stone has been shouldered aside, and when the pieces were last put in place.
  const pushed = new Float32Array(fall.count * 2);
  const room = rooms.crossing;
  let posed = Number.NaN;
  const pose = (s: number): void => {
    const at = Math.min(fallen, Math.max(0, s));
    if (at === posed) return;
    if (at === 0) pushed.fill(0);
    fall.pose(at, pushed);
    posed = at;
  };
  const shove = (state: PlayState): void => {
    const [hx, hz] = [metres(state.x) - x, metres(state.z) - z];
    if (state.airborne > 0 || Math.hypot(hx, hz) > 8) return;
    for (let k = 0; k < fall.count; k += 1) {
      fall.at(k, spot);
      const [dx, dz] = [spot.x - hx, spot.z - hz];
      const far = Math.hypot(dx, dz) || 0.01;
      const need = shoulder + (fall.wide[k] ?? 0.2) * 0.8 - far;
      if (need <= 0) continue;
      const nx = Math.max(
        metres(room.x0) + 0.3 - x,
        Math.min(metres(room.x1) - 0.3 - x, spot.x + (dx / far) * need),
      );
      const nz = Math.max(
        metres(room.z0) + 0.3 - z,
        Math.min(metres(room.z1) - 0.3 - z, spot.z + (dz / far) * need),
      );
      pushed[k * 2] = (pushed[k * 2] ?? 0) + nx - spot.x;
      pushed[k * 2 + 1] = (pushed[k * 2 + 1] ?? 0) + nz - spot.z;
      posed = Number.NaN;
    }
  };
  let struck = -1;
  // Dust thrown up as stones land, and how hard the floor jumps.
  const landing = (s: number, dust: Particles): number => {
    let jolt = 0;
    fall.lands.forEach((land, k) => {
      if (land === null) return;
      const since = s - land;
      if (since < 0) return;
      const heavy = (fall.wide[k] ?? 0.1) * 2.4;
      jolt = Math.max(jolt, 0.075 * heavy * Math.exp(-since * 7));
      if (struck >= land) return;
      fall.at(k, spot);
      spot.set(x + spot.x, 0.12, z + spot.z);
      for (let j = 0; j < Math.round(2 + heavy * 6); j += 1)
        dust.emit(
          spot,
          push
            .set(chance(j + k * 3) - 0.5, 0.28, chance(j * 5 + k) - 0.5)
            .multiplyScalar(3.4),
          sprays.dust,
          0.35,
        );
    });
    struck = s;
    return jolt;
  };
  return {
    group,
    lamp,
    update(state, alpha, time, dust, fire) {
      group.visible = true;
      lamp.power = 0;
      const film =
        state.vault && inMoment(state) && state.moment === vaultMoment;
      const s = !state.vault
        ? -1
        : film
          ? (state.tick - state.momentAt - pipeTicks + alpha) / ticksPerSecond
          : 99;
      const gone = s - breaks;
      if (s >= 99) shove(state);
      pose(gone);
      const open = part(gone / 0.55);
      const wakes = omen.update(state, alpha, time, dust, fire);
      cracks.show(
        s < 0 || s > breaks + 0.5 ? 0 : 0.15 + 2.6 * part(s / breaks) ** 1.6,
        (0.3 + 1.1 * part(s / breaks)) * (1 - part(gone / 0.45)),
      );
      sky.visible = s > 0;
      shaft.shine(0.15 * part((gone - 0.4) / 1.4));
      lamp.power = 26 * open;
      lamp.colour.copy(wakes === null ? moon : omen.colour);
      if (wakes !== null) {
        cracks.show(wakes.far, wakes.bright);
        shaft.shine(0.005 * wakes.power);
        lamp.power = wakes.power;
      }
      // Let go of all at once from the tower above, they run out to their length, stretch past it, and crack like a whip.
      const fell = s - drops;
      const down = part(fell / 0.62);
      const after = Math.max(0, fell - 0.62);
      const give = after > 0 ? Math.exp(-after * 2.6) : 0;
      vines.visible = fell > 0;
      vines.position.set(x, top + 0.72 + 7.4 * (1 - down * down), z);
      vines.scale.y = 1 + 0.06 * give * Math.sin(after * 15);
      vines.whip.value = film ? 0.95 * Math.exp(-after * 1.15) * down : 0;
      leaves.visible = film && fell > 0.4;
      if (leaves.visible)
        for (let k = 0; k < torn; k += 1) {
          const t = Math.max(0, fell - 0.45 - 0.9 * chance(k + 2));
          const high = 5.4 - 3.4 * chance(k + 60);
          const y = Math.max(
            0.03,
            high - 0.95 * t - 0.12 * Math.sin(t * 4 + k),
          );
          const sway = y > 0.03 ? t : (high - 0.03) / 0.95;
          spot.set(
            x + (chance(k + 9) - 0.5) * 1.9 + 0.34 * Math.sin(sway * 2.6 + k),
            y,
            z + (chance(k + 19) - 0.5) * 1.9 + 0.3 * Math.cos(sway * 2.2 + k),
          );
          turn
            .setFromAxisAngle(up, k + sway * 1.4)
            .multiply(
              spin.setFromAxisAngle(
                across,
                y > 0.03 ? -1.5 + 0.8 * Math.sin(sway * 3.4 + k) : -1.5,
              ),
            );
          leaves.setMatrixAt(
            k,
            matrix.compose(spot, turn, size.setScalar(t > 0 ? 0.17 : 0)),
          );
        }
      leaves.instanceMatrix.needsUpdate = true;
      if (!film || s < 0) {
        struck = -1;
        // The first shudder of it, while the dragon is still playing.
        return film && s > -1.05 ? 0.016 : (wakes?.shake ?? 0);
      }
      // Dust sifting out of the cracks as they open, and a curtain of it as the ceiling lets go.
      if (s < breaks + 0.5)
        for (let k = 0; k < (gone > 0 ? 3 : 1); k += 1) {
          const a = time * 40 + k * 2.1;
          const r = 1.4 * part(s / breaks) * Math.abs(Math.sin(time * 31 + k));
          dust.emit(
            spot.set(x + Math.cos(a) * r, top - 0.08, z + Math.sin(a) * r),
            push.set(0, -1.8, 0),
            sprays.dust,
            0.4,
          );
        }
      return s < breaks
        ? 0.012 + 0.024 * (s / breaks)
        : 0.05 * Math.exp(-gone * 2.4) + landing(gone, dust);
    },
  };
}
