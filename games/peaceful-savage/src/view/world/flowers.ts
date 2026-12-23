import {
  type BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  type MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { painted, type Tone } from "../palette.ts";

// The book's wildflowers, each as it grows: lupins in tall spires of little hoods, opening from the bottom up; poppies like crumpled silk
// cups; daisies with their petals flat to the sky; bluebells hanging from a bent stem. A flower takes its own colour from its instance
// (its stem, leaves and eye keep theirs), and holds a little light, so the meadow is dotted with small lights even in the dark.
const green = [0.12, 0.3, 0.13] as const;

// A piece of a flower in one colour (over which its instance's own is laid, where `own` is 1).
function tinted(
  geometry: BufferGeometry,
  [red, green_, blue]: readonly [number, number, number],
  own: number,
): BufferGeometry {
  const made = geometry.index === null ? geometry : geometry.toNonIndexed();
  const count = made.getAttribute("position").count;
  const colours = new Float32Array(count * 3);
  for (let at = 0; at < count; at += 1)
    colours.set([red, green_, blue], at * 3);
  made.setAttribute("color", new Float32BufferAttribute(colours, 3));
  made.setAttribute(
    "own",
    new Float32BufferAttribute(new Float32Array(count).fill(own), 1),
  );
  return made;
}

const stem = (high: number, thick = 0.005): BufferGeometry =>
  tinted(
    new CylinderGeometry(thick * 0.7, thick, high, 4, 1, true).translate(
      0,
      high / 2,
      0,
    ),
    green,
    0,
  );

// A petal lying along +x from the middle, `cup` how far it curls up.
function petal(long: number, wide: number, cup: number): BufferGeometry {
  const made = new PlaneGeometry(1, 1, 3, 2).rotateX(-Math.PI / 2);
  const at = made.getAttribute("position");
  for (let i = 0; i < at.count; i += 1) {
    const t = at.getX(i) + 0.5;
    const across = at.getZ(i) * 2;
    const half = wide * Math.sin(Math.min(1, 0.16 + t * 0.92) * Math.PI) ** 0.6;
    at.setXYZ(
      i,
      long * t * (1 - cup * 0.35 * t),
      long * cup * t * t + Math.abs(across) * half * 0.35,
      across * half,
    );
  }
  made.computeVertexNormals();
  return made;
}

const joined = (parts: readonly BufferGeometry[]): BufferGeometry =>
  mergeGeometries([...parts]) ?? new SphereGeometry(0.05);

// A spire of little pea flowers, each a broad petal thrown back over a folded one, opening from the bottom up; the last at the tip are buds.
export function lupin(): BufferGeometry {
  const hoods = Array.from({ length: 38 }, (_, k) => {
    const t = k / 37;
    const size = 0.052 * (1 - t * 0.68);
    const open = 1 - t;
    const shade = 0.66 + 0.5 * open * ((k * 0.618) % 1) + t * 0.12;
    return (
      [
        [0.95 * open + 0.35, 0.5, 1.12, 0.0],
        [0.55, 0.34, 0.82, -0.004],
      ] as const
    ).map(([cup, wide, light, low]) =>
      tinted(
        petal(size, size * wide, cup)
          .rotateZ(0.12 + t * 0.7)
          .translate(0.006, low, 0)
          .rotateY(k * 2.39996)
          .translate(0, 0.2 + t * 0.36, 0),
        [shade * light, shade * light, shade * light],
        1,
      ),
    );
  }).flat();
  const leaves = Array.from({ length: 12 }, (_, k) =>
    tinted(
      petal(0.085, 0.012, 0.25)
        .rotateY((k % 6) * 1.047)
        .translate(
          k < 6 ? 0.05 : -0.045,
          0.07 + (k < 6 ? 0 : 0.045),
          k < 6 ? 0.03 : -0.04,
        ),
      green,
      0,
    ),
  );
  return joined([stem(0.56, 0.006), ...hoods, ...leaves]);
}

export function poppy(): BufferGeometry {
  const petals = Array.from({ length: 5 }, (_, k) =>
    tinted(
      petal(0.07, 0.046, 0.75 + (k % 2) * 0.25)
        .rotateY((k / 5) * Math.PI * 2)
        .translate(0, 0.36, 0),
      k % 2 === 0 ? [1, 1, 1] : [0.82, 0.8, 0.8],
      1,
    ),
  );
  const eye = tinted(
    new SphereGeometry(0.013, 7, 5).translate(0, 0.378, 0),
    [0.02, 0.012, 0.02],
    0,
  );
  const leaves = Array.from({ length: 5 }, (_, k) =>
    tinted(
      petal(0.1, 0.011, 0.55)
        .rotateY(k * 1.3)
        .translate(0, 0.03, 0),
      green,
      0,
    ),
  );
  return joined([stem(0.37), ...petals, eye, ...leaves]);
}

export function daisy(): BufferGeometry {
  const petals = Array.from({ length: 14 }, (_, k) =>
    tinted(
      petal(0.052, 0.0085, 0.12 + (k % 3) * 0.05)
        .rotateY((k / 14) * Math.PI * 2)
        .translate(0, 0.27, 0),
      [1, 1, 1],
      1,
    ),
  );
  const eye = tinted(
    new SphereGeometry(0.016, 9, 6).scale(1, 0.6, 1).translate(0, 0.274, 0),
    [0.95, 0.42, 0.04],
    0,
  );
  return joined([stem(0.27, 0.004), ...petals, eye]);
}

export function bluebell(): BufferGeometry {
  const bells = Array.from({ length: 6 }, (_, k) =>
    tinted(
      new CylinderGeometry(0.007, 0.018, 0.034, 6, 1, true)
        .translate(0, -0.02, 0)
        .rotateZ(0.5)
        .translate(0.03 + k * 0.012, 0.31 - k * 0.022, (k % 2) * 0.02 - 0.01),
      [1, 1, 1],
      1,
    ),
  );
  return joined([stem(0.3, 0.004), ...bells]);
}

// The flowers' paint: their own colour, holding a little light, swaying on their stems.
export function flowerPaint(tone: Tone): MeshStandardMaterial {
  return painted(
    tone,
    { color: "#ffffff", stuff: "petal", vertexColors: true },
    {
      // The instance's colour was laid over everything: taken off again where a piece keeps its own.
      colour: `
  #ifdef USE_INSTANCING_COLOR
    diffuseColor.rgb = mix(vPiece, vColor, vOwn);
  #endif`,
      head: "varying float vOwn;\nvarying vec3 vPiece;",
      key: "flower",
      move: `
  vOwn = own; vPiece = color;
  float bend_ = position.y * position.y;
  transformed.x += sin(savageClock * 1.6 + instanceMatrix[3].x * 0.9 + instanceMatrix[3].z) * 0.22 * bend_;
  transformed.z += cos(savageClock * 1.2 + instanceMatrix[3].z * 0.8) * 0.14 * bend_;`,
      vertexHead:
        "attribute float own;\nvarying float vOwn;\nvarying vec3 vPiece;",
    },
  );
}
