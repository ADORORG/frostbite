import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SpotLight,
} from "three";

import { createAir } from "../air.ts";
import type { Quality } from "../quality.ts";
import { caveArt } from "./cave-art.ts";
import { rockPaint, weather } from "./rock.ts";

// Where the opening's titles are shot: a cut stone to stand on before a wall of the cave with its old paintings, a light low in front that
// throws whoever stands there huge on the rock, one from straight above, one behind in their own colour, and searchlights going over the
// wall between.

export interface CreditMoment {
  // The colours of whoever is up, how far the front light is up (0 to 1), how far into the card it is (0 to 1), which side the light
  // comes from, and how much the searchlights are about.
  readonly colours: readonly string[];
  readonly front: number;
  readonly into: number;
  readonly side: number;
  readonly sweep: number;
  readonly tall: number;
}
export interface Credits {
  readonly at: readonly [number, number, number];
  readonly group: Group;
  update(time: number, now: CreditMoment): void;
}

const beams = 4;

function cone(
  colour: Color,
  far: number,
  wide: number,
): Mesh<CylinderGeometry, ShaderMaterial> {
  return new Mesh(
    new CylinderGeometry(0.12, wide, far, 28, 1, true).translate(
      0,
      -far / 2,
      0,
    ),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `varying vec2 at; varying vec3 out3; varying vec3 eye; uniform vec3 colour; uniform float much;
        void main() {
          float facing = pow(abs(dot(normalize(out3 + 1e-5), normalize(eye))), 1.8);
          gl_FragColor = vec4(colour * facing * pow(max(0.0, at.y), 1.5) * much, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: DoubleSide,
      transparent: true,
      uniforms: { colour: { value: colour }, much: { value: 0 } },
      vertexShader: `varying vec2 at; varying vec3 out3; varying vec3 eye;
        void main() { at = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); out3 = normalMatrix * normal; eye = -seen.xyz; gl_Position = projectionMatrix * seen; }`,
    }),
  );
}

export function createCredits(quality: Quality): Credits {
  const group = new Group();
  const z = 420;
  group.position.z = z;
  const art = caveArt();
  const wall = new PlaneGeometry(64, 24, 120, 50);
  const bend = wall.getAttribute("position");
  // Curved round behind, and leaning over at the top, as a cave's wall does.
  for (let n = 0; n < bend.count; n += 1) {
    const [x, y] = [bend.getX(n), bend.getY(n) + 11];
    bend.setXYZ(n, x, y, (x * x) / 60 + Math.max(0, y - 7) ** 2 * 0.045);
  }
  weather(wall, 1.7, (at) => at.clone().set(0, 0, 1));
  const back = new Mesh(
    wall,
    rockPaint({
      bright: "#f0dcbc",
      dark: "#7a6650",
      ...(art === null
        ? {}
        : { frieze: { across: true, high: 6.4, low: 0.9, map: art } }),
    }),
  );
  back.position.z = -8.4;
  back.receiveShadow = true;
  const floorShape = new PlaneGeometry(60, 34, 70, 40).rotateX(-Math.PI / 2);
  weather(floorShape, 0.16, (at) => at.clone().set(0, 1, 0));
  const floor = new Mesh(floorShape, rockPaint({ bright: "#6a5c4c" }));
  floor.receiveShadow = true;
  const stone = new CylinderGeometry(1.55, 1.75, 0.5, 40, 3);
  weather(stone, 0.06, (at) => at.clone().setY(0).normalize());
  const dais = new Mesh(stone, rockPaint({ bright: "#b09c80" }));
  dais.position.y = 0.17;
  dais.castShadow = true;
  dais.receiveShadow = true;
  const front = new SpotLight("#fff0d8", 0, 40, 0.44, 0.07, 0.9);
  front.castShadow = quality.shadows > 0;
  front.shadow.mapSize.setScalar(Math.max(512, quality.shadows));
  front.shadow.bias = -0.0006;
  front.shadow.normalBias = 0.03;
  const above = new SpotLight("#ffffff", 0, 24, 0.24, 0.6, 1);
  above.position.set(0, 11, 1.2);
  const behind = new SpotLight("#ffffff", 0, 26, 0.7, 0.8, 1.1);
  const hunt = new SpotLight("#ffe0b0", 0, 60, 0.15, 0.1, 0.9);
  hunt.position.set(-9, 7, 13);
  const shaft = cone(new Color("#ffffff"), 11, 1.9);
  shaft.position.set(0, 11.2, 0.4);
  const sweeps = Array.from({ length: beams }, (_, n) => {
    const one = cone(new Color(n % 2 === 0 ? "#ffd9a0" : "#8fd0ff"), 22, 2.1);
    one.position.set(-13 + n * 8.6, 13.5, -5.6);
    group.add(one);
    return one;
  });
  const air = createAir(160, true);
  group.add(
    back,
    floor,
    dais,
    front,
    front.target,
    above,
    above.target,
    behind,
    behind.target,
    hunt,
    hunt.target,
    shaft,
    air.points,
  );
  let then = -1;
  let owed = 0;
  return {
    at: [0, 0, z],
    group,
    update(time, { colours, front: lit, into, side, sweep, tall }) {
      const dt = then < 0 ? 0 : Math.max(0, Math.min(0.1, time - then));
      then = time;
      const [own = "#ffffff", other = "#ff8a3a"] = colours;
      const up = into >= 0 && into <= 1 ? 1 : 0;
      front.position.set(side * 1.5, 0.42, 3.7);
      front.target.position.set(side * 0.1, tall * 0.8, 0);
      front.intensity = 9.5 * lit * up;
      above.intensity = (sweep < 1 ? 3 : 0) * up;
      behind.position.set(-side * 3.4, 3.4, -4.4);
      behind.target.position.set(0, tall * 0.7, 0);
      behind.color.set(own).lerp(new Color("#ffffff"), 0.2);
      behind.intensity = (sweep < 1 ? 12 : 0) * up;
      hunt.color.set(sweep < 1 ? other : "#ffe0b0");
      hunt.target.position.set(
        Math.sin(time * 0.9) * 11,
        4.4 + Math.sin(time * 1.7) * 2.4,
        -8,
      );
      hunt.intensity = 100 * sweep;
      const much: { value: unknown } | undefined =
        shaft.material.uniforms["much"];
      if (much !== undefined) much.value = sweep < 1 ? 0.16 * up : 0;
      sweeps.forEach((one, n) => {
        const strength = one.material.uniforms["much"];
        if (strength !== undefined) strength.value = 0.05 + 0.16 * sweep;
        one.rotation.z = Math.sin(time * (0.5 + n * 0.13) + n * 1.9) * 0.5;
        one.rotation.x = 0.1 + Math.sin(time * 0.37 + n) * 0.12;
      });
      owed += dt * 14;
      while (owed > 1) {
        owed -= 1;
        const a = time * 53 + owed * 17;
        air.puff(
          "mote",
          [Math.sin(a) * 3.4, 0.6 + (a % 3), Math.cos(a * 1.3) * 2],
          [0.05, 0.08, 0.03],
          1,
          0.2,
        );
      }
      air.update(dt);
    },
  };
}
