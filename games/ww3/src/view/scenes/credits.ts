import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  ShaderMaterial,
  SpotLight,
  type Vector3,
} from "three";

import {
  coloursOf,
  type Station,
  stations,
  stoneHigh,
} from "../credits-path.ts";
import type { Quality } from "../quality.ts";
import { createComet } from "./comet.ts";
import { rockPaint, weather } from "./rock.ts";

// What the opening's titles are shot with, down the way to the Fate Gate: a cut stone for each of those billed to stand on; three low
// lights before whoever is up, each a colour of theirs, that throw three shadows of them, great and coloured, along the painted wall, and
// swing as the camera goes by so the shadows run on after each other; one light from straight above, with its shaft, and one behind;
// and the trail of light the spark winds round them (`comet.ts`).

export interface CreditMoment {
  // Who is up (null for nobody), how far their lights are up (0 to 1), how far into the card it is (0 to 1), and whether their front is lit.
  readonly station: Station | null;
  readonly lit: number;
  readonly into: number;
  readonly front: number;
  readonly eye: Vector3;
  // The trail of light: how bright, and where the spark was so many seconds ago.
  readonly trail: number;
  readonly was: (seconds: number) => Vector3;
}
export interface Credits {
  readonly group: Group;
  update(time: number, now: CreditMoment): void;
  // All of it out, while the gate has the picture.
  rest(): void;
}

function shaft(): Mesh<CylinderGeometry, ShaderMaterial> {
  return new Mesh(
    new CylinderGeometry(0.16, 1.5, 9, 28, 1, true).translate(0, -4.5, 0),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `varying vec2 at; varying vec3 out3; varying vec3 eye; uniform vec3 colour; uniform float much;
        void main() {
          float facing = pow(abs(dot(normalize(out3 + 1e-5), normalize(eye))), 1.8);
          gl_FragColor = vec4(colour * facing * pow(max(0.0, at.y), 1.3) * much, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: DoubleSide,
      transparent: true,
      uniforms: { colour: { value: new Color() }, much: { value: 0 } },
      vertexShader: `varying vec2 at; varying vec3 out3; varying vec3 eye;
        void main() { at = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); out3 = normalMatrix * normal; eye = -seen.xyz; gl_Position = projectionMatrix * seen; }`,
    }),
  );
}

export function createCredits(quality: Quality): Credits {
  const group = new Group();
  const cut = new CylinderGeometry(1.15, 1.32, stoneHigh + 0.1, 32, 3);
  weather(cut, 0.05, (at) => at.clone().setY(0).normalize());
  const paint = rockPaint({ bright: "#b09c80" });
  for (const { fighters, floor, x, z } of stations) {
    const stone = new Mesh(cut, paint);
    stone.scale.set(
      1 + (fighters.length - 1) * 0.36,
      1,
      1 + (fighters.length - 1) * 0.2,
    );
    stone.position.set(x, floor + stoneHigh / 2 - 0.05, z);
    stone.castShadow = true;
    stone.receiveShadow = true;
    group.add(stone);
  }
  // Where there are no shadows to be had, one light does.
  const many = quality.shadows > 0 && quality.amount >= 0.8 ? 3 : 1;
  // (They grow with distance, as no lamp does, so the wall far behind is as bright as whoever stands close before them.)
  const low = Array.from({ length: many }, () => {
    const light = new SpotLight("#ffffff", 0, 0, 0.5, 0.35, -1);
    light.castShadow = quality.shadows > 0;
    light.shadow.mapSize.setScalar(Math.max(512, quality.shadows / 2));
    light.shadow.camera.near = 0.4;
    light.shadow.bias = -0.0008;
    light.shadow.normalBias = 0.03;
    group.add(light, light.target);
    return light;
  });
  const key = Math.floor(many / 2);
  const above = new SpotLight("#fff2dc", 0, 20, 0.26, 0.6, 1);
  const behind = new SpotLight("#ffffff", 0, 22, 0.8, 0.8, 1.1);
  const beam = shaft();
  const comet = createComet();
  group.add(above, above.target, behind, behind.target, beam, comet.mesh);
  const own = new Color();
  const white = new Color("#fff0dc");
  const shine = (much: number): void => {
    const uniform: { value: unknown } | undefined =
      beam.material.uniforms["much"];
    if (uniform !== undefined) uniform.value = much;
    beam.visible = much > 0.001;
  };
  const rest = (): void => {
    for (const light of [...low, above, behind]) {
      light.intensity = 0;
      light.shadow.autoUpdate = false;
    }
    shine(0);
    comet.mesh.visible = false;
  };
  rest();
  return {
    group,
    rest,
    update(time, { eye, front, into, lit, station, trail, was }) {
      if (station === null || lit <= 0) rest();
      else {
        const { floor, side, tall, x, z } = station;
        const colours = coloursOf(station);
        const chest = floor + stoneHigh + tall * 0.62;
        low.forEach((light, n) => {
          // Down by the camera's feet, side by side, all of them swinging past as the camera goes by.
          const across = 0.7 + (n - key) * 1.9 + (0.5 - into) * 1.8;
          light.position.set(
            x - side * (2.7 + across * 0.72),
            floor + 0.5,
            z + 2.8 - across * 0.69,
          );
          light.target.position.set(x, chest + tall * 0.35, z);
          light.color
            .copy(white)
            .lerp(own.set(colours[n % 2] ?? "#ffffff"), n === key ? 0.1 : 0.85);
          light.intensity = (n === key ? 0.36 : 0.11) * lit * front;
          light.shadow.autoUpdate = true;
        });
        above.position.set(x, floor + 9, z + 0.5);
        above.target.position.set(x, floor, z);
        above.intensity = 4 * lit;
        behind.position.set(x + side * 1.7, floor + 3, z - 3.6);
        behind.target.position.set(x, chest, z);
        behind.color.set(colours[0] ?? "#ffffff").lerp(white, 0.25);
        behind.intensity = 3 * lit;
        beam.position.set(x, floor + 9.2, z);
        own.set(colours[0] ?? "#ffffff").lerp(white, 0.5);
        const hue: { value: unknown } | undefined =
          beam.material.uniforms["colour"];
        if (hue !== undefined && hue.value instanceof Color)
          hue.value.copy(own);
        shine(0.12 * lit);
      }
      comet.update({
        colours: station === null ? ["#9ff6ff", "#ffb45a"] : coloursOf(station),
        eye,
        lasts: 1.15,
        much: trail,
        time,
        was,
        wide: 0.3,
      });
    },
  };
}
