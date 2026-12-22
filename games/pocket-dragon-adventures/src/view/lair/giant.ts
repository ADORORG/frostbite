import {
  Color,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";

import { rocket } from "../../rules/places.ts";
import { createRunner, type Runner } from "../cast/runner.ts";
import { neutral } from "../beast/stance.ts";
import { loadDragon } from "../dragons/load.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Lamp } from "../lights.ts";
import { neon } from "../world/eggs.ts";
import { giantAt, giantBeats } from "./giant-beats.ts";
import { eggPile } from "./rocket.ts";
import { metres } from "./build.ts";

// How it ends: the rocket cracks, and every egg in it comes tumbling out over the floor; they rock, and burst into light; the lights rise,
// circle, faster and faster, and run together into one enormous dragon (the official Light dragon, grown, every neon the eggs had running
// over it), which spreads its wings, looks down at Defu, and roars.
export { giantAt, giantBeats } from "./giant-beats.ts";

export interface Giant {
  readonly group: Group;
  prepare(): void;
  hide(): void;
  // `s` seconds since the rocket cracked. Returns the glows after, and how hard to shake the camera.
  update(
    s: number,
    time: number,
    dt: number,
    toward: Vector3,
    glows: Glows,
    from: number,
    lamps: Lamp[],
    fire: Particles,
  ): { readonly glows: number; readonly shake: number };
}

const count = 26;
const grown = 9.5;
const chance = (k: number): number => {
  const v = Math.sin(k * 45.1 + 9.7) * 43758.5453;
  return v - Math.floor(v);
};
const ease = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
const colours = neon.map(([r, g, b]) => new Color().setRGB(r, g, b, "srgb"));
const white = new Color("#fff6e0");
const spot = new Vector3();
const push = new Vector3();
const size = new Vector3();
const turn = new Quaternion();
const matrix = new Matrix4();
const axis = new Vector3();

export function createGiant(detail: number): Giant {
  const group = new Group();
  group.visible = false;
  const eggs = eggPile(count);
  group.add(eggs);
  let runner: Runner | null = null;
  let materials: MeshStandardMaterial[] = [];
  let asked = false;
  const lamp = {
    at: new Vector3(),
    colour: white.clone(),
    flicker: 0.1,
    power: 0,
    reach: 24,
  };
  const circling = [0, 1, 3].map((k) => ({
    at: new Vector3(),
    colour: colours[k] ?? white,
    flicker: 0.1,
    power: 26,
    reach: 9,
  }));
  // Where each egg rolls to: spread in a fan before the rocket.
  const rests = Array.from({ length: count }, (_, k) => {
    const a = -1.2 + 2.4 * chance(k);
    const r = 5 + 6 * chance(k + 30);
    return new Vector3(
      metres(rocket.x) - Math.sin(a) * r,
      0,
      metres(rocket.z) + Math.cos(a) * r,
    );
  });
  let last = -1;
  return {
    group,
    hide() {
      group.visible = false;
      last = -1;
    },
    prepare() {
      if (asked) return;
      asked = true;
      void loadDragon("light").then((model) => {
        runner = createRunner(model, "light", Math.max(1, detail), grown);
        runner.rig.root.visible = false;
        group.add(runner.rig.root);
        materials = [];
        runner.rig.root.traverse((part) => {
          if (
            part instanceof Mesh &&
            part.material instanceof MeshStandardMaterial
          )
            materials.push(part.material);
        });
      });
    },
    update(s, time, dt, toward, glows, from, lamps, fire) {
      group.visible = true;
      let glow = from;
      let shake = s < 1.2 ? 0.09 * (1 - s / 1.2) : 0;
      for (let k = 0; k < count; k += 1) {
        const rest = rests[k] ?? giantAt;
        const born = giantBeats.burst * chance(k + 60) + 0.1 * (k % 5);
        const out = ease((s - born) / 1.6);
        const hatchAt = giantBeats.hatch + 1.2 * chance(k + 90);
        const gone = s > hatchAt;
        // Out of the split, up and over in an arc, then rolling to where it rests.
        spot.set(
          metres(rocket.x) + (rest.x - metres(rocket.x)) * out,
          2.6 * (1 - out) + Math.sin(out * Math.PI) * 2.2 + 0.02,
          metres(rocket.z) + 2.4 + (rest.z - metres(rocket.z) - 2.4) * out,
        );
        const rocking =
          ease((s - hatchAt + 1.4) / 1.2) * 0.35 * Math.sin(time * 19 + k);
        turn.setFromAxisAngle(
          axis
            .set(rest.z - metres(rocket.z), 0.2, -(rest.x - metres(rocket.x)))
            .normalize(),
          out * 9 * (1 - ease((s - born - 1.2) / 0.8)) + rocking,
        );
        const colour = colours[k % colours.length] ?? white;
        eggs.setMatrixAt(
          k,
          matrix.compose(
            spot,
            turn,
            size.setScalar(s > born && !gone ? 0.62 : 0),
          ),
        );
        if (gone && last <= hatchAt)
          for (let j = 0; j < 8; j += 1)
            fire.emit(
              spot,
              push.set(Math.cos(j * 0.8) * 2.4, 2.6, Math.sin(j * 0.8) * 2.4),
              sprays.pixel,
              0.3,
            );
        if (!gone || s > giantBeats.made + 0.6) {
          if (s > born && !gone) {
            glows.set(glow, spot.setY(spot.y + 0.3), 1.1, colour, 0.4, 0);
            glow += 1;
          }
          continue;
        }
        // A little light with wings: up, round, and in.
        const flown = s - hatchAt;
        const drawn = ease(
          (s - giantBeats.gather) / (giantBeats.made - giantBeats.gather),
        );
        const spin = k * 2.4 + flown * (1.2 + 5 * drawn);
        const wide = (2.2 + 1.8 * chance(k + 7)) * (1 - drawn) + 0.2;
        const high =
          1 +
          2.4 * ease(flown / 1.6) +
          1.2 * Math.sin(flown * 2 + k) * (1 - drawn);
        spot.set(
          rest.x +
            (giantAt.x + Math.cos(spin) * wide - rest.x) * ease(flown / 1.6),
          high + (3.2 - high) * drawn,
          rest.z +
            (giantAt.z + Math.sin(spin) * wide - rest.z) * ease(flown / 1.6),
        );
        const flap = 0.55 + 0.45 * Math.abs(Math.sin(time * 22 + k));
        glows.set(glow, spot, 0.9 * flap + 0.3, colour, 0.9, 0);
        glows.set(glow + 1, spot, 0.35, white, 1, 0);
        glow += 2;
        if (k % 4 === 0)
          fire.emit(spot, push.set(0, 0.2, 0), sprays.pixel, 0.1);
      }
      eggs.instanceMatrix.needsUpdate = true;
      const made = s - giantBeats.made;
      lamp.power = 0;
      if (s > giantBeats.gather) {
        const swell = made < 0 ? ease(1 + made / 2) : Math.exp(-made * 1.4);
        glows.set(
          glow,
          spot.copy(giantAt).setY(3.2),
          3 + 7 * swell,
          white,
          0.9 * swell,
          0,
        );
        glow += 1;
        lamp.at.copy(giantAt).setY(4.5);
        lamp.power = 5 + 60 * swell;
        lamps.push(lamp);
        if (made > -0.1 && made < 0.7) shake += 0.12 * (1 - made / 0.7);
      }
      if (runner !== null) {
        runner.rig.root.visible = made > -0.15;
        if (runner.rig.root.visible) {
          const roar =
            ease((s - giantBeats.roar) / 0.35) *
            (1 - ease((s - giantBeats.roar - 2.2) / 0.5));
          const pose = neutral();
          pose.wings = 0.9 - 0.35 * ease((s - giantBeats.settle) / 1);
          pose.flap = 0.35 * Math.sin(time * 3.2);
          pose.neck = 0.5 - 0.75 * roar;
          pose.head = 0.15 * roar + 0.05 * Math.sin(time * 1.4);
          pose.jaw = 0.12 + 0.88 * roar;
          pose.ears = -0.5 * roar;
          pose.tailLift = 0.4;
          pose.tailSwing = 0.5 * Math.sin(time * 1.2);
          const heading = Math.atan2(
            toward.x - giantAt.x,
            toward.z - giantAt.z,
          );
          runner.step(giantAt, heading, dt, time * 0.55, {
            pose: { stance: pose, weight: 0.92 },
          });
          runner.rig.root.scale.setScalar(
            grown * (0.25 + 0.75 * ease((made + 0.15) / 0.8)),
          );
          for (const [k, material] of materials.entries()) {
            const c =
              colours[Math.floor(time * 0.8 + k) % colours.length] ?? white;
            material.emissive.lerp(c, 1 - Math.exp(-dt * 2.4));
            // Pearl, with the colour running in it.
            material.color.copy(white).lerp(material.emissive, 0.5);
            material.emissiveIntensity =
              0.07 +
              0.05 * Math.sin(time * 2) +
              1.2 * Math.exp(-Math.max(0, made) * 1.6);
          }
          // Every neon the eggs had goes over it, from lights that circle it.
          circling.forEach((one, k) => {
            const a = time * 0.8 + (k / circling.length) * Math.PI * 2;
            one.at.set(
              giantAt.x + Math.cos(a) * 4.2,
              2.4 + 1.6 * Math.sin(time * 0.9 + k * 2),
              giantAt.z + Math.sin(a) * 4.2,
            );
            lamps.unshift(one);
          });
          shake += 0.07 * roar;
          if (roar > 0.3) {
            push.set(Math.sin(heading), -0.05, Math.cos(heading));
            for (let k = 0; k < 5; k += 1) {
              const t = (time * 2.2 + k * 0.2) % 1;
              spot
                .copy(giantAt)
                .setY(3.6)
                .addScaledVector(push, 2.6 + t * 4);
              glows.set(
                glow,
                spot,
                1 + 3 * t,
                colours[k % colours.length] ?? white,
                0.5 * roar * (1 - t),
                1,
              );
              glow += 1;
            }
          }
          for (let k = 0; k < 6; k += 1) {
            const a = time * 0.7 + k;
            glows.set(
              glow,
              spot.set(
                giantAt.x + Math.cos(a) * 2.6,
                1 + ((time * 0.5 + k * 0.4) % 1) * 4,
                giantAt.z + Math.sin(a) * 2.6,
              ),
              0.5,
              colours[k % colours.length] ?? white,
              0.6,
              0,
            );
            glow += 1;
          }
        }
      }
      last = s;
      return { glows: glow, shake };
    },
  };
}
