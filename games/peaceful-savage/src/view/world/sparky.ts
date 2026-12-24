import {
  AdditiveBlending,
  Group,
  Mesh,
  PointLight,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from "three";

import { energy, ray, ringOf, together } from "../fx/energy.ts";
import { createMotes } from "../fx/motes.ts";
import { lightMesh, solidLight } from "../fx/solid-light.ts";
import { glowing, softGlow } from "../palette.ts";

// Sparky: the ancestors' whisper made visible, a smiling golden atom with three rings (the shape of the atom Daddy built at eleven). He
// is forged ring by ring at the lamp that would not go out, then flies with the lead, a living compass that leans toward where the story
// goes next.
export interface Sparky {
  readonly group: Group;
  // How many rings are lit (0 to 3; Sparky's face shows at 3), where he should be, and how bright the lead's spark is.
  update(
    rings: number,
    at: Vector3,
    brightness: number,
    time: number,
    dt: number,
  ): void;
}

// Sparky is small: a third of the size he was first drawn at, a little light that rides at the lead's shoulder.
export const sparkySize = 1 / 3;

// His face: big eyes with a light in them, that blink; brows that go up; warm cheeks, and a smile.
function faceOf(): { eyes: Group; group: Group } {
  const group = new Group();
  const dark = glowing("#2a1206", 0);
  dark.roughness = 0.15;
  const eyes = new Group();
  const cheek = glowing("#ff7a4a", 0.35);
  for (const s of [1, -1]) {
    const eye = new Mesh(new SphereGeometry(1, 16, 12), dark);
    eye.scale.set(0.019, 0.027, 0.012);
    eye.position.set(s * 0.036, 0, 0.099);
    const glint = new Mesh(
      new SphereGeometry(0.0065, 8, 6),
      glowing("#ffffff", 1.2),
    );
    glint.position.set(s * 0.036 - 0.006, 0.009, 0.112);
    eyes.add(eye, glint);
    const brow = new Mesh(
      ray(
        [
          new Vector3(s * 0.02, 0.058, 0.096),
          new Vector3(s * 0.037, 0.064, 0.093),
          new Vector3(s * 0.054, 0.057, 0.088),
        ],
        0.0042,
        6,
      ),
      dark,
    );
    const blush = new Mesh(new SphereGeometry(1, 12, 8), cheek);
    blush.scale.set(0.015, 0.009, 0.004);
    blush.position.set(s * 0.061, -0.012, 0.09);
    group.add(brow, blush);
  }
  eyes.position.y = 0.022;
  const smile = new Mesh(
    ray(
      Array.from({ length: 13 }, (_, k) => {
        const x = (k / 12 - 0.5) * 0.075;
        return new Vector3(
          x,
          -0.036 + 0.018 * (x / 0.0375) ** 2,
          0.106 - 0.012 * (x / 0.0375) ** 2,
        );
      }),
      0.0052,
      7,
    ),
    dark,
  );
  group.add(eyes, smile);
  return { eyes, group };
}

export function buildSparky(lights: boolean): Sparky {
  const group = new Group();
  group.scale.setScalar(sparkySize);
  // What is seen of him. His light is not in it: a light that comes and goes makes every shader in the picture be built again, which holds
  // the page still for seconds, so it is always there and only turned down.
  const body = new Group();
  body.name = "sparky";
  group.add(body);
  // A ball of warm light in a skin of brighter light that moves over it.
  const core = new Mesh(
    new SphereGeometry(0.105, 28, 20),
    glowing("#ffb52e", 0.72),
  );
  const skin = lightMesh(
    new SphereGeometry(0.122, 28, 20),
    solidLight("#ffd25a", "#ff8a3d"),
  );
  body.add(core, skin);
  const { eyes, group: face } = faceOf();
  core.add(face);
  const ways = energy({
    edge: "#ffb52e",
    far: "#ff86c4",
    power: 1.1,
    pulses: 2,
    speed: 1.1,
  });
  const spark = glowing("#ffcf6a", 0.9);
  const rings = [0, 1, 2].map((index) => {
    const ring = new Group();
    ring.rotation.set(index * 1.05, index * 0.6, 0);
    const line = new Mesh(
      ray(ringOf(0.26, 0, 1, 56), 0.0085, 6).rotateX(Math.PI / 2),
      ways,
    );
    ring.add(line);
    // Two sparks to a ring, each with a tail.
    const sparks = [0, Math.PI].flatMap((from) =>
      Array.from({ length: 5 }, (_, k) => {
        const a = from - k * 0.13;
        return new SphereGeometry(0.019 * (1 - k * 0.18), 10, 8).translate(
          Math.cos(a) * 0.26,
          Math.sin(a) * 0.26,
          0,
        );
      }),
    );
    ring.add(new Mesh(together(sparks), spark));
    body.add(ring);
    return ring;
  });
  const dust = createMotes({
    colours: ["#ffe2a0", "#ffb0d8", "#fff8dc"],
    count: 34,
    flow: "orbit",
    high: 0,
    seed: 97,
    size: 0.05,
    wide: 0.42,
  });
  dust.show(1);
  body.add(dust.points);
  const halo = new Sprite(
    new SpriteMaterial({
      blending: AdditiveBlending,
      color: "#ffc84a",
      depthWrite: false,
      map: softGlow(),
      opacity: 0.6,
      transparent: true,
    }),
  );
  halo.scale.setScalar(0.5);
  body.add(halo);
  // His light reaches a third as far, too (a light's reach does not shrink with its group).
  const light = lights
    ? new PointLight("#ffcf6a", 0, 3.5 * sparkySize, 1.8)
    : null;
  if (light !== null) group.add(light);
  const velocity = new Vector3();
  return {
    group,
    update(lit, at, brightness, time, dt) {
      body.visible = lit > 0;
      rings.forEach((ring, index) => {
        ring.visible = index < lit;
        ring.rotation.z += dt * (1.4 + index * 0.5);
      });
      face.visible = lit >= 3;
      skin.rotation.y = time * 0.6;
      // A blink, quick, every few seconds.
      const t = (time * 0.37) % 1;
      eyes.scale.y = t > 0.965 ? 0.12 : 1;
      const wanted = at
        .clone()
        .add(
          new Vector3(
            Math.sin(time * 1.3) * 0.15 * sparkySize,
            Math.sin(time * 2.1) * 0.1 * sparkySize,
            0,
          ),
        );
      velocity.lerp(
        wanted.sub(group.position).multiplyScalar(4),
        1 - Math.exp(-6 * dt),
      );
      group.position.addScaledVector(velocity, dt);
      halo.material.opacity = 0.06 + brightness * 0.12;
      if (light !== null)
        light.intensity = lit > 0 ? 0.2 + brightness * 0.32 : 0;
    },
  };
}
