import {
  CatmullRomCurve3,
  Group,
  Mesh,
  type MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from "three";

import {
  energy,
  type EnergyMaterial,
  ray,
  ringOf,
  together,
} from "../fx/energy.ts";
import { glowing, painted, type Tone } from "../palette.ts";
import { relicStuffs } from "./relics.ts";
import { ball, turned } from "./shapes.ts";

// A lamp of the house, on its tall foot: a globe of blown glass held in four ribs of brass, and in it a filament wound by hand, as the first
// ones that lasted were. Lit, a current runs in it.
export interface Lamp {
  readonly bulb: MeshStandardMaterial;
  readonly filament: EnergyMaterial;
  readonly group: Group;
}

const high = 1.6;
const wide = 0.155;

export function buildLamp(tone: Tone): Lamp {
  const group = new Group();
  const brass = painted(tone, { color: "#c98a3c", stuff: "brass" });
  group.add(
    turned(
      brass,
      [
        [0, 0],
        [0.17, 0],
        [0.175, 0.012],
        [0.15, 0.028],
        [0.06, 0.045],
        [0.03, 0.09],
        [0.022, 0.2],
        [0.03, 0.23],
        [0.016, 0.26],
        [0.013, 0.82],
        [0.024, 0.85],
        [0.013, 0.88],
        [0.012, 1.34],
        [0.045, 1.4],
        [0.075, 1.425],
        [0.06, 1.455],
        [0, 1.46],
      ],
      [0, 0, 0],
    ),
    ball(brass, 0.02, [0, high + wide + 0.022, 0]),
  );
  const ribs = Array.from({ length: 4 }, (_, k) => {
    const a = (k / 4) * Math.PI * 2;
    return ray(
      Array.from({ length: 19 }, (_unused, n) => {
        const t = -1.32 + (n / 18) * 2.89;
        const r = Math.cos(t) * (wide + 0.006);
        return new Vector3(
          Math.cos(a) * r,
          high + Math.sin(t) * (wide + 0.006),
          Math.sin(a) * r,
        );
      }),
      0.0045,
      6,
    );
  });
  const cage = new Mesh(
    together([...ribs, ray(ringOf(wide + 0.006, high), 0.0045, 6)]),
    brass,
  );
  cage.castShadow = true;
  const globe = new Mesh(new SphereGeometry(wide, 28, 20), relicStuffs().glass);
  globe.position.y = high;
  // The filament: a loop of three turns; and the glow of it, a small heart that the picture's bloom makes large.
  const filament = energy({
    core: "#fffbe8",
    edge: "#ffae45",
    far: "#ffd98a",
    pulses: 4,
    speed: 1.2,
  });
  const wound = new Mesh(
    ray(
      new CatmullRomCurve3(
        Array.from({ length: 34 }, (_, k) => {
          const t = k / 33;
          const a = t * Math.PI * 6;
          const r = 0.045 * Math.sin(Math.PI * t) + 0.006;
          return new Vector3(
            Math.cos(a) * r,
            high - 0.085 + t * 0.15,
            Math.sin(a) * r,
          );
        }),
      ).getPoints(120),
      0.0036,
      6,
    ),
    filament,
  );
  const bulb = glowing("#ffd27a", 0.05);
  const heart = ball(bulb, 0.034, [0, high - 0.005, 0]);
  heart.castShadow = false;
  group.add(cage, globe, wound, heart);
  return { bulb, filament, group };
}
