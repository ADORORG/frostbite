import { Color, type Group, type PerspectiveCamera, Vector3 } from "three";

import { acted } from "../beast/acts.ts";
import { gaitStance, strideRate } from "../beast/gait.ts";
import { applyStance, blinkAt } from "../beast/pose.ts";
import { type BeastRig, buildBeast } from "../beast/rig.ts";
import { blendInto, ease, envelope } from "../beast/stance.ts";
import { createWeight } from "../beast/weight.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Lamp } from "../lights.ts";
import { buildOpeningSet, portalZ } from "./set.ts";

// The opening, before the title: night, a forest on fire, and the tiger dragon running flat out down a path of scorched earth toward the
// camera, a wall of flame sweeping after it, embers streaming past. It glances back; the camera swings to its side and a portal of light
// shows ahead; it gallops on, leaps, wings wide, and the portal swallows it in a flash of white, as the title comes in. Three shots, each
// one moving: the dragon coming at a low camera that backs away, a tracking shot alongside it, and a low shot from behind as it leaps.
export interface Opening {
  readonly group: Group;
  // Where the camera looks now (the dragon, or the portal), for the light that follows the action.
  readonly focus: Vector3;
  // Plays the opening at `t` seconds: points the camera (and says its lens), writes the flames from glow 0 (returning how many), and
  // adds its lamps.
  frame(
    t: number,
    dt: number,
    camera: PerspectiveCamera,
    glows: Glows,
    fire: Particles,
    dust: Particles,
    lamps: Lamp[],
  ): { readonly glows: number; readonly lens: number };
  dispose(): void;
}

// When the title comes in, and when the opening is over.
export const titleAt = 5.1;
export const openingSeconds = 8;

// Far from the Depths, so the two never meet in a picture.
const base = new Vector3(400, 0, 0);
const heroScale = 1.5;
const runSpeed = 3.6;
const leapAt = 4.25;
const leapSeconds = 0.75;
const startZ = -10.5;

const flameColour = new Color("#ff8a2a");
const haloColour = new Color("#ff5a14");
const wallColour = new Color("#ffb04a");
const portalColour = new Color("#7ff4ff");
const spot = new Vector3();
const push = new Vector3();
const eye = new Vector3();
const look = new Vector3();

const lamp = (at: Vector3, colour: string, power: number, reach: number) => ({
  at: at.clone().add(base),
  colour: new Color(colour),
  flicker: 1,
  power,
  reach,
});

export function createOpening(template: Group, detail: number): Opening {
  const set = buildOpeningSet();
  set.group.position.copy(base);
  const rig: BeastRig = buildBeast(template, "hero", detail);
  rig.root.scale.setScalar(heroScale);
  set.group.add(rig.root);
  const weight = createWeight();
  const treeLamps = set.flames
    .filter((flame) => flame.at.y < 1)
    .map((flame) => lamp(flame.at, "#ff8a3a", 6, 4.5));
  const wallLamp = lamp(new Vector3(), "#ffa044", 18, 12);
  const portalLamp = lamp(set.portal, "#7ff4ff", 9, 9);
  const focus = new Vector3();
  let stride = 0;
  let lastZ = startZ;
  return {
    dispose() {
      rig.dispose();
      set.dispose();
    },
    focus,
    frame(t, dt, camera, glows, fire, dust, lamps) {
      // Where the dragon is: running, then leaping into the portal.
      const leap = Math.max(0, Math.min(1, (t - leapAt) / leapSeconds));
      const z =
        t < leapAt
          ? startZ + runSpeed * t
          : startZ + runSpeed * leapAt + (portalZ + 0.4 - 4.7) * leap;
      const y = 1.05 * Math.sin(leap * Math.PI * 0.7);
      rig.root.position.set(0.15 * Math.sin(t * 1.7), y, z);
      rig.root.scale.setScalar(heroScale * (1 - ease((leap - 0.75) / 0.25)));
      rig.root.visible = leap < 1;
      const moved = Math.max(0, z - lastZ);
      lastZ = z;
      const speed = runSpeed / heroScale;
      stride = (stride + (moved / heroScale) * strideRate(speed)) % 6283;
      const stance = gaitStance(speed, stride, 0, t);
      stance.ears = -0.55;
      stance.jaw = 0.3;
      stance.headYaw = 0.85 * envelope((t - 1.15) / 0.8, 0.3, 0.35);
      if (leap > 0) {
        blendInto(stance, acted("hop", 0.3 + leap * 0.45, t).stance, 1);
        stance.wings = 1;
        stance.flap = 0.55 * Math.sin(t * 26);
      }
      stance.lids = blinkAt(t);
      weight.apply(stance, leap > 0 ? 0 : speed, dt);
      applyStance(rig, stance, t);
      // The camera: coming at it, alongside it, then behind it as it leaps.
      const dragon = spot.set(rig.root.position.x, 0, z);
      let lens = 50;
      if (t < 2.4) {
        eye.set(dragon.x + 0.75, 0.5, z + 3.3 - t * 0.3);
        look.set(dragon.x, 0.78, z - 0.6);
      } else if (t < leapAt) {
        const k = (t - 2.4) / (leapAt - 2.4);
        eye.set(dragon.x + 1.95, 0.8 + k * 0.15, z - 1.9 - k * 0.2);
        look.set(dragon.x, 0.75, z + 0.9 + k * 0.6);
        lens = 46;
      } else {
        const k = Math.min(1, (t - leapAt) / 2.4);
        eye.set(-0.85 + k * 0.35, 0.5 + k * 0.35, 2.9 + k * 1.4);
        look.set(0, 1.15, portalZ);
        lens = 56;
      }
      const shake = t < leapAt + leapSeconds ? 0.018 : 0.004;
      eye.x += Math.sin(t * 23) * shake;
      eye.y += Math.sin(t * 31 + 1) * shake;
      camera.position.copy(eye).add(base);
      camera.lookAt(look.add(base));
      focus.copy(t < leapAt ? dragon : set.portal).add(base);
      // The flames on the trees, flickering; a wall of fire chasing along the path; the portal's pull.
      let count = 0;
      const put = (
        at: Vector3,
        size: number,
        colour: Color,
        power: number,
        kind: 0 | 1,
      ) => {
        glows.set(count, push.copy(at).add(base), size, colour, power, kind);
        count += 1;
      };
      set.flames.forEach((flame, i) => {
        const flicker = 0.8 + 0.2 * Math.sin(t * 7 + i * 1.3);
        put(flame.at, flame.size * 1.5 * flicker, flameColour, 0.8, 1);
        if (i % 3 === 0) put(flame.at, flame.size * 2.4, haloColour, 0.16, 0);
      });
      const wallZ = Math.min(z - 4.6, -1.8);
      for (let k = 0; k < 19; k += 1) {
        const x = -7.2 + k * 0.8 + Math.sin(k * 7.1) * 0.3;
        const tall = 1.3 + 0.9 * (0.5 + 0.5 * Math.sin(t * 4.3 + k * 1.7));
        const across = wallZ + Math.sin(k * 2.3) * 0.7;
        put(spot.set(x, tall * 0.42, across), tall, wallColour, 0.85, 1);
        if (k % 3 === 0) put(spot.set(x, 1, across), 3, haloColour, 0.18, 0);
      }
      for (let k = 0; k < 22; k += 1) {
        const a = t * 1.8 + (k / 22) * Math.PI * 2;
        const r = 1.9 - ((t * 0.6 + k * 0.37) % 1) * 1.5;
        spot.set(
          set.portal.x + Math.cos(a) * r,
          set.portal.y + Math.sin(a) * r,
          portalZ - 0.05,
        );
        put(spot, 0.12, portalColour, 1.1, 0);
      }
      for (let k = 0; k < 5; k += 1) {
        const flame =
          set.flames[(Math.floor(t * 60) * 5 + k) % set.flames.length];
        if (flame === undefined) continue;
        push.set(
          Math.sin(t * 9 + k) * 0.6,
          1.4 + k * 0.2,
          Math.cos(t * 7 + k) * 0.6,
        );
        fire.emit(spot.copy(flame.at).add(base), push, sprays.ember, 0.3);
      }
      push.set(Math.sin(t * 3) * 0.8, 2.2, 1.2);
      fire.emit(
        spot.set(Math.sin(t * 40) * 5, 0.6, wallZ).add(base),
        push,
        sprays.ember,
        0.6,
      );
      if (Math.floor(t * 30) % 2 === 0) {
        const flame = set.flames[Math.floor(t * 30) % set.flames.length];
        if (flame !== undefined)
          dust.emit(
            spot.copy(flame.at).add(base),
            push.set(0, 0.7, 0),
            sprays.dust,
            0.5,
          );
      }
      // The portal flares as the dragon goes through, then settles.
      set.portalTime.value = t;
      set.portalFlare.value =
        ease((leap - 0.7) / 0.3) *
        Math.exp(-Math.max(0, t - leapAt - leapSeconds) * 2.5);
      set.crowns.emissiveIntensity = 0.05 + 0.03 * Math.sin(t * 6);
      wallLamp.at.set(0, 1.4, wallZ).add(base);
      portalLamp.power = 9 + set.portalFlare.value * 18;
      lamps.push(wallLamp, portalLamp, ...treeLamps);
      return { glows: count, lens };
    },
    group: set.group,
  };
}
