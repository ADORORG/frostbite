import {
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";

import { ticksPerSecond } from "../../rules/constants.ts";
import { inMoment, vaultMoment } from "../../rules/moments.ts";
import { vaultSpot } from "../../rules/places.ts";
import type { PlayState } from "../../rules/types.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { rockShape } from "../fx/rocks.ts";
import { lightShaft } from "../fx/shafts.ts";
import type { Lamp } from "../lights.ts";
import { metres } from "../lair/build.ts";
import { heights } from "../world/halls.ts";
import { surfacing } from "../world/stone.ts";
import { brokenHole, setOpen } from "./hole.ts";
import { chance, hangingVines } from "./vines.ts";
import { Color } from "three";

// The flute's answer, in the Crossing: the ceiling cracks and comes down in lumps that bounce and lie where they fall, the night looks in
// through the hole with a shaft of moonlight, and vines drop through it, bounce on their own weight and hang there to be climbed.
export interface VaultView {
  readonly group: Group;
  readonly lamp: Lamp;
  // Moves it on; returns how hard the camera shakes.
  update(
    state: PlayState,
    alpha: number,
    time: number,
    dust: Particles,
  ): number;
}

const top = heights.crossing;
const lumps = 26;
const breaks = 1.3;
const drops = 3.5;
const spot = new Vector3();
const push = new Vector3();
const turn = new Quaternion();
const axis = new Vector3();
const size = new Vector3();
const matrix = new Matrix4();

export function buildVault(): VaultView {
  const group = new Group();
  group.name = "vault";
  group.visible = false;
  const [x, z] = [metres(vaultSpot.x), metres(vaultSpot.z)];
  const hole = brokenHole(1.55, 1.3, "sky", new Vector3(x, top - 0.12, z));
  const vines = hangingVines(top + 0.9, 0.62, 9, 3);
  vines.position.set(x, top + 0.8, z);
  const shaft = lightShaft(new Vector3(x, top, z), top, 2.1, "#b9c8ff", 0);
  const stone = new MeshStandardMaterial({
    ...surfacing("rock"),
    color: "#77726a",
  });
  const rocks = new InstancedMesh(rockShape(1, 7, 0.3, 1), stone, lumps);
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  rocks.frustumCulled = false;
  group.add(hole, vines, shaft.mesh, rocks);
  const lamp = {
    at: new Vector3(x, 3.4, z),
    colour: new Color("#aebcff"),
    flicker: 0,
    power: 0,
    reach: 9,
  };
  return {
    group,
    lamp,
    update(state, alpha, time, dust) {
      group.visible = state.vault;
      lamp.power = 0;
      if (!state.vault) return 0;
      const film = inMoment(state) && state.moment === vaultMoment;
      const s = film
        ? (state.tick - state.momentAt + alpha) / ticksPerSecond
        : 99;
      const open = Math.max(0, Math.min(1, (s - breaks) / 0.55));
      setOpen(hole, open);
      shaft.shine(0.42 * Math.max(0, Math.min(1, (s - breaks - 0.4) / 1.4)));
      lamp.power = 9 * open;
      // Let go of all at once, they stretch past where they hang and settle.
      const fell = Math.max(0, s - drops);
      const down = Math.min(1, fell / 0.42);
      const bounce =
        fell > 0.42
          ? 0.05 * Math.exp(-(fell - 0.42) * 3) * Math.cos((fell - 0.42) * 13)
          : 0;
      vines.visible = fell > 0;
      vines.scale.set(1, Math.max(0.02, down * down + bounce), 1);
      vines.rotation.set(
        0.018 * Math.sin(time * 0.9) + bounce * 0.6,
        0,
        0.022 * Math.sin(time * 0.7),
      );
      for (let k = 0; k < lumps; k += 1) {
        const born = breaks + 0.75 * chance(k + 3) * chance(k + 9);
        const t = s - born;
        const a = k * 2.4;
        const r = 0.5 + 1.75 * chance(k + 30);
        const big = 0.09 + 0.22 * chance(k + 50) ** 2;
        const falls = Math.sqrt((2 * (top - big)) / 9.8);
        const lies = Math.min(1, Math.max(0, t) / (falls + 0.35));
        const hop =
          t > falls
            ? 0.25 *
              Math.max(0, Math.sin(Math.min(1, (t - falls) / 0.35) * Math.PI))
            : 0;
        spot.set(
          x + Math.cos(a) * r * (0.55 + 0.45 * lies),
          Math.max(big * 0.55, top - 4.9 * Math.max(0, t) ** 2) + hop,
          z + Math.sin(a) * r * (0.55 + 0.45 * lies),
        );
        turn.setFromAxisAngle(
          axis.set(chance(k) - 0.5, 0.3, chance(k + 1) - 0.5).normalize(),
          6 * lies + k,
        );
        rocks.setMatrixAt(
          k,
          matrix.compose(spot, turn, size.setScalar(t > 0 ? big : 0)),
        );
        if (film && t > falls && t < falls + 0.06)
          for (let j = 0; j < 3; j += 1)
            dust.emit(
              spot,
              push
                .set(chance(j + k) - 0.5, 0.4, chance(j + k + 7) - 0.5)
                .multiplyScalar(2),
              sprays.dust,
              0.3,
            );
      }
      rocks.instanceMatrix.needsUpdate = true;
      if (film && s < breaks && Math.floor(time * 18) % 2 === 0)
        dust.emit(
          spot.set(x + Math.sin(time * 40), top - 0.1, z + Math.cos(time * 31)),
          push.set(0, -1.6, 0),
          sprays.dust,
          0.5,
        );
      if (!film) return 0;
      return s < breaks
        ? 0.012 + 0.02 * (s / breaks)
        : 0.075 * Math.exp(-(s - breaks) * 1.7);
    },
  };
}
