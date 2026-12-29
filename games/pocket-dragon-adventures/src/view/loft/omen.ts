import {
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  OctahedronGeometry,
  type PerspectiveCamera,
  Quaternion,
  Vector3,
} from "three";

import type { Box } from "../../rules/geometry.ts";
import { stirring } from "../../rules/omen.ts";
import { vaultSpot } from "../../rules/places.ts";
import type { PlayState } from "../../rules/types.ts";
import { ease } from "../beast/stance.ts";
import { omenAt, omenBeats as beats } from "../beast/wondering.ts";
import { pulledIn } from "../camera.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { metres } from "../lair/build.ts";
import { gemLook } from "../treasures/looks.ts";
import { heights } from "../world/halls.ts";
import { omenGlow } from "./omen-glow.ts";
import { chance } from "./vines.ts";

// The secret spot, stirring. As the last shard is found, the light of every one of them goes up out of the dragon, away through the halls to the
// Crossing, round and up under its ceiling and in at one place there; and where they went in, light runs out through cracks that were never
// seen before, and beats like a heart. It goes on beating after, low, until the flute opens it.
export interface Stirring {
  // How far out the cracks are lit (metres), how bright, how strong a light falls from them, and how hard the hall shakes.
  readonly far: number;
  readonly bright: number;
  readonly power: number;
  readonly shake: number;
}
export interface Omen {
  readonly group: Group;
  readonly colour: Color;
  // What the ceiling does now, or null while it is only a ceiling.
  update(
    state: PlayState,
    alpha: number,
    time: number,
    dust: Particles,
    fire: Particles,
  ): Stirring | null;
}

const count = 22;
const top = heights.crossing;
const [x, z] = [metres(vaultSpot.x), metres(vaultSpot.z)];
// Two knocks and a rest, as a heart goes.
const rate = 0.86;
const knocked = (time: number): number =>
  ((((time * rate - 0.08) % 1) + 1) % 1) / rate;
export const throb = (time: number): number => {
  const t = (((time * rate) % 1) + 1) % 1;
  return (
    Math.exp(-((t - 0.12) ** 2) * 90) + 0.7 * Math.exp(-((t - 0.38) ** 2) * 90)
  );
};

export function createOmen(): Omen {
  const group = new Group();
  group.name = "omen";
  const lights = new InstancedMesh(
    new OctahedronGeometry(0.075).scale(0.62, 1.5, 0.62).toNonIndexed(),
    gemLook(true),
    count,
  );
  lights.instanceMatrix.setUsage(DynamicDrawUsage);
  lights.frustumCulled = false;
  lights.visible = false;
  const glow = omenGlow(top);
  glow.group.position.set(x, 0, z);
  group.add(lights, glow.group);
  const colour = new Color("#ffb765");
  const matrix = new Matrix4();
  const spot = new Vector3();
  const size = new Vector3();
  const push = new Vector3();
  const spin = new Quaternion();
  const axis = new Vector3(0.3, 1, 0.2).normalize();
  // Where one of them is, and how big: winding up out of the dragon, and then in through the hall and up to the ceiling.
  const flown = (k: number, s: number, state: PlayState): number => {
    const [hx, hz] = [metres(state.x), metres(state.z)];
    if (s < beats.hall) {
      const t = Math.max(0, (s - beats.leave - k * 0.022) / 0.85);
      const a = k * 2.4 + s * 6;
      const r = 0.16 + 0.42 * Math.sin(Math.PI * Math.min(1, t));
      spot.set(
        hx + Math.cos(a) * r,
        0.45 + 0.4 * chance(k) + 3.4 * t * t,
        hz + Math.sin(a) * r,
      );
      return ease(t / 0.15);
    }
    const t = ease((s - beats.hall - k * 0.036) / 1.15);
    const from = Math.atan2(hz - z, hx - x);
    const a = from + (1.6 + 2.6 * t) + 0.5 * (chance(k + 4) - 0.5);
    const r = (4.4 - 3.7 * t) * (0.86 + 0.28 * chance(k + 9));
    const low = 0.7 + 1.6 * chance(k + 17);
    spot.set(
      x + Math.cos(a) * r,
      low + (top - 0.06 - low) * t ** 1.7,
      z + Math.sin(a) * r,
    );
    return s < beats.hall + 0.02 + k * 0.036 ? 0 : 1 - ease((t - 0.94) / 0.06);
  };
  return {
    colour,
    group,
    update(state, alpha, time, dust, fire) {
      const s = omenAt(state, alpha);
      lights.visible = s !== null && s < beats.home + 0.6;
      if (s === null) {
        const stirs = stirring(state);
        const beat = throb(time);
        glow.show(stirs ? 0.6 : 0, beat, knocked(time), time);
        if (!stirs) return null;
        return {
          bright: 0.3 + 0.9 * beat,
          far: 1.5 + 0.25 * beat,
          power: 1.5 + 6 * beat,
          shake: 0,
        };
      }
      if (lights.visible) {
        for (let k = 0; k < count; k += 1) {
          const big = flown(k, s, state);
          spin.setFromAxisAngle(axis, time * 5 + k);
          lights.setMatrixAt(
            k,
            matrix.compose(spot, spin, size.setScalar(Math.max(0, big))),
          );
          if (big > 0.2 && Math.floor(time * 30 + k) % 3 === 0)
            fire.emit(spot, push.set(0, -0.25, 0), sprays.pixel, 0.06);
        }
        lights.instanceMatrix.needsUpdate = true;
      }
      const lit = ease((s - beats.hall - 0.9) / 1.2);
      const beat = throb(s - beats.home + 0.02) * lit;
      glow.show(1.15 * lit, beat, knocked(s - beats.home + 0.02), time);
      // Grit shaken out of the cracks at every knock.
      if (lit > 0.4 && beat > 0.8 && s < beats.back) {
        const a = time * 47;
        const r = 1.7 * Math.abs(Math.sin(time * 23));
        dust.emit(
          spot.set(x + Math.cos(a) * r, top - 0.08, z + Math.sin(a) * r),
          push.set(0, -1.4, 0),
          sprays.dust,
          0.3,
        );
      }
      return {
        bright: 0.7 * lit + 2.6 * beat,
        far: 2.1 * lit + 0.35 * beat,
        power: 7 * lit + 26 * beat,
        shake: s < beats.back ? 0.02 * beat : 0,
      };
    },
  };
}

const want = new Vector3();
const head = new Vector3();
// Close on the dragon as they leave it; up from the floor of the Crossing, coming in under the place; and back to the dragon's face, to be told.
export function filmOmen(
  camera: PerspectiveCamera,
  state: PlayState,
  alpha: number,
  hero: Vector3,
  yaw: number,
  shut: readonly Box[],
): boolean {
  const s = omenAt(state, alpha);
  if (s === null) return false;
  if (s >= beats.hall && s < beats.back) {
    const t = ease((s - beats.hall) / (beats.back - beats.hall));
    const a = 0.75 - 0.55 * t;
    const r = 5.2 - 3.1 * t;
    camera.position.set(
      x + Math.sin(a) * r,
      0.7 + 1.1 * t,
      z - Math.cos(a) * r,
    );
    camera.lookAt(x, 2.6 + (top - 2.8) * ease((s - beats.hall) / 1.5), z);
    return true;
  }
  const back = s >= beats.back;
  const t = back ? ease((s - beats.back) / 1.6) : ease(s / beats.hall);
  const round = yaw + (back ? -0.42 + 0.14 * t : 0.5 + 0.2 * t);
  const out = back ? 2.05 - 0.4 * t : 1.85 + 0.75 * t;
  head.set(hero.x, hero.y + 0.8, hero.z);
  want.set(
    hero.x + Math.sin(round) * out,
    hero.y + (back ? 0.85 : 0.75 - 0.3 * t),
    hero.z - Math.cos(round) * out,
  );
  camera.position.copy(pulledIn(head, want, undefined, shut));
  // (Low in its look, so that the dragon stands clear of its own words.)
  camera.lookAt(hero.x, hero.y + (back ? 0.56 : 0.5 + 0.42 * t), hero.z);
  return true;
}
