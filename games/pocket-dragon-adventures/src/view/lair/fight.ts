import {
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  PlaneGeometry,
  RingGeometry,
  ShaderMaterial,
  Vector3,
} from "three";

import { laserGlow, waveFar, waveWide } from "../../rules/constants.ts";
import { beamPhase, waveReach } from "../../rules/defu.ts";
import { defuAt, rocket } from "../../rules/places.ts";
import type { Lair } from "../../rules/types.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Lamp } from "../lights.ts";
import { treasureClock } from "../treasures/looks.ts";
import { beamOf, metres } from "./build.ts";
import { beamRed } from "./defu.ts";

// What Defu throws at the dragon, drawn just where the rules have it: the line her eyes lay along the floor (thin and trembling while it
// follows, solid once it has stopped, a wall of red fire as it burns), the two beams from her eyes down to it; and the ring of her stamp,
// a crest of light running out over the floor.
export interface Fight {
  readonly group: Group;
  update(
    lair: Lair,
    world: number,
    time: number,
    eyes: Vector3,
    glows: Glows,
    from: number,
    lamps: Lamp[],
    fire: Particles,
  ): { readonly glows: number; readonly shake: number };
}

const from3 = new Vector3();
const to3 = new Vector3();
const way = new Vector3();
const spot = new Vector3();
const up = new Vector3(0, 1, 0);
const ringColour = new Color("#ff4ab8");
const long = 46;
const middle = metres(rocket.z);

const floorShader = (
  fragmentShader: string,
  uniforms: ShaderMaterial["uniforms"],
) =>
  new ShaderMaterial({
    blending: 2,
    depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform float clock;\n${fragmentShader}`,
    transparent: true,
    uniforms: { clock: treasureClock, ...uniforms },
    vertexShader:
      "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  });

export function createFight(): Fight {
  const group = new Group();
  const phaseNow = { value: 0 };
  const strip = new Mesh(
    new PlaneGeometry(0.9, long)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, long / 2),
    floorShader(
      `uniform float phase;
void main() {
  float across = abs(vUv.x - 0.5) * 2.0;
  float along = vUv.y * ${long.toFixed(1)};
  float thin = 1.0 - smoothstep(0.05, 0.16, across);
  float edge = smoothstep(0.80, 0.90, across) * (1.0 - smoothstep(0.94, 1.0, across));
  float dash = step(0.5, fract(along * 1.2 - clock * 4.0));
  float boil = 0.7 + 0.3 * sin(along * 9.0 - clock * 40.0) * sin(across * 7.0 + clock * 23.0);
  vec3 colour = vec3(1.0, 0.10, 0.05);
  float a = phase < 0.5 ? thin * (0.45 + 0.3 * dash) : phase < 1.5 ? thin * 0.6 + edge * 0.9 + 0.22 * (0.5 + 0.5 * sin(clock * 30.0)) : (1.0 - across * 0.55) * boil * 1.3;
  if (phase > 1.5) colour = mix(vec3(1.0, 0.12, 0.05), vec3(1.0, 0.86, 0.62), pow(max(0.0, 1.0 - across * 1.7), 1.5));
  gl_FragColor = vec4(colour * a, a);
}`,
      { phase: phaseNow },
    ),
  );
  strip.position.set(metres(defuAt.x), 0.05, metres(defuAt.z));
  const beams = [-1, 1].map((side) => {
    const inner = new Mesh(
      new CylinderGeometry(0.035, 0.05, 1, 10, 1, true).translate(0, 0.5, 0),
      beamOf("#ffd2b0", 0.95),
    );
    const outer = new Mesh(
      new CylinderGeometry(0.1, 0.16, 1, 14, 1, true).translate(0, 0.5, 0),
      beamOf(beamRed, 0.55),
    );
    const beam = new Group();
    beam.add(inner, outer);
    group.add(beam);
    return { beam, outer, side };
  });
  const reachNow = { value: 0 };
  const ring = new Mesh(
    new RingGeometry(0.001, metres(waveFar), 96, 1).rotateX(-Math.PI / 2),
    floorShader(
      `uniform float reach;
void main() {
  float r = length(vUv - 0.5) * 2.0 * ${metres(waveFar).toFixed(1)};
  float off = (r - reach) / ${metres(waveWide).toFixed(2)};
  float crest = exp(-off * off * 1.6);
  float wake = off < 0.0 ? exp(off * 0.45) * 0.35 * (0.5 + 0.5 * sin(r * 9.0 + clock * 20.0)) : 0.0;
  vec3 colour = mix(vec3(1.0, 0.20, 0.65), vec3(1.0, 0.92, 1.0), crest * crest);
  float a = (crest + wake) * smoothstep(0.0, 1.2, reach);
  gl_FragColor = vec4(colour * a, a);
}`,
      { reach: reachNow },
    ),
  );
  ring.position.set(metres(defuAt.x), 0.04, metres(defuAt.z));
  group.add(strip, ring);
  const lamp = {
    at: new Vector3(),
    colour: beamRed,
    flicker: 1,
    power: 0,
    reach: 8,
  };
  return {
    group,
    update(lair, world, time, eyes, glows, from, lamps, fire) {
      let glow = from;
      let shake = 0;
      const phase = beamPhase(lair, world);
      strip.visible = phase !== null && lair.aim !== null;
      lamp.power = 0;
      if (phase !== null && lair.aim !== null) {
        phaseNow.value = phase === "aiming" ? 0 : phase === "set" ? 1 : 2;
        const dx = metres(lair.aim.x - defuAt.x);
        const dz = metres(lair.aim.z - defuAt.z);
        const far = Math.max(0.1, Math.hypot(dx, dz));
        strip.rotation.y = Math.atan2(dx, dz);
        // Burning, the point the beams meet the floor at runs out along the line.
        const burnt = Math.max(0, world - lair.laserAt - laserGlow) / 16;
        const run = phase === "burning" ? 1.5 + burnt * (far * 1.5 + 6) : far;
        to3.set(
          metres(defuAt.x) + (dx / far) * run,
          0.05,
          metres(defuAt.z) + (dz / far) * run,
        );
        for (const { beam, outer, side } of beams) {
          from3.copy(eyes);
          from3.x += side * 0.055;
          way.copy(to3).sub(from3);
          beam.position.copy(from3);
          beam.quaternion.setFromUnitVectors(up, spot.copy(way).normalize());
          const wide = phase === "burning" ? 1 : phase === "set" ? 0.25 : 0.12;
          beam.scale.set(wide, way.length(), wide);
          outer.visible = phase !== "aiming";
          beam.visible = true;
        }
        glows.set(
          glow,
          eyes,
          phase === "burning" ? 1.5 : 0.7,
          beamRed,
          phase === "burning" ? 1 : 0.5,
          0,
        );
        glow += 1;
        if (phase === "burning") {
          shake = 0.035;
          lamp.at.copy(to3).setY(0.8);
          lamp.power = 16;
          lamps.push(lamp);
          for (let k = 0; k < 7; k += 1) {
            const t = k / 6;
            spot.lerpVectors(
              lamp.at,
              from3.set(metres(defuAt.x), 0.5, metres(defuAt.z)),
              t * 0.6,
            );
            glows.set(
              glow,
              spot.setY(0.4),
              1.5 - t,
              beamRed,
              0.55 * (1 - t),
              1,
            );
            glow += 1;
          }
          fire.emit(
            to3,
            way.set(Math.sin(time * 50) * 3, 3, Math.cos(time * 43) * 3),
            sprays.cinder,
            0.2,
          );
        }
      } else for (const { beam } of beams) beam.visible = false;
      const reach = waveReach(lair, world);
      ring.visible = reach !== null && reach > 0;
      if (reach !== null && reach > 0) {
        reachNow.value = metres(reach);
        shake += 0.05 * Math.exp(-metres(reach) * 0.5);
        for (let k = 0; k < 20; k += 1) {
          const a = (k / 20) * Math.PI * 2 + time;
          spot.set(
            metres(defuAt.x) + Math.sin(a) * metres(reach),
            0.18,
            metres(defuAt.z) + Math.cos(a) * metres(reach),
          );
          if (Math.abs(spot.x) > 17 || Math.abs(spot.z - middle) > 17) continue;
          glows.set(glow, spot, 0.7, ringColour, 0.35, 0);
          glow += 1;
        }
      }
      return { glows: glow, shake };
    },
  };
}
