import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Points,
  ShaderMaterial,
} from "three";

import { tall } from "../matter.ts";
import { noise } from "../palette.ts";

// What the air is full of when something happens: dust at a footfall and where things are knocked about, embers going up over a fire, sparks,
// and drops where a foot goes in the water. All of it one pool of soft points, the oldest used again.
export type Puff = "drop" | "dust" | "ember" | "spark";

interface Kind {
  readonly colour: string;
  // Whether it adds its light (1) or only covers (0).
  readonly glow: number;
  readonly falls: number;
  readonly grows: number;
  readonly lasts: number;
  readonly size: number;
  readonly slowed: number;
  readonly strong: number;
}

const kinds: Readonly<Record<Puff, Kind>> = {
  drop: {
    colour: "#cfe8ff",
    falls: -8.5,
    glow: 0.6,
    grows: 0,
    lasts: 0.65,
    size: 0.035,
    slowed: 0.2,
    strong: 0.85,
  },
  dust: {
    colour: "#a99bb8",
    falls: 0.12,
    glow: 0,
    grows: 2.4,
    lasts: 1.4,
    size: 0.2,
    slowed: 2.4,
    strong: 0.11,
  },
  ember: {
    colour: "#ff9a3a",
    falls: 0.55,
    glow: 1,
    grows: -0.5,
    lasts: 2.1,
    size: 0.032,
    slowed: 0.7,
    strong: 1,
  },
  spark: {
    colour: "#ffe3a0",
    falls: -4.5,
    glow: 1,
    grows: -0.7,
    lasts: 0.6,
    size: 0.04,
    slowed: 0.6,
    strong: 1,
  },
};

export interface Air {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  // So many of a kind from a place, going a way (metres a second) and spread about it.
  puff(
    kind: Puff,
    at: readonly [number, number, number],
    way?: readonly [number, number, number],
    more?: { readonly count?: number; readonly spread?: number },
  ): void;
  update(dt: number): void;
}

interface Mote {
  age: number;
  readonly at: [number, number, number];
  readonly kind: Kind;
  readonly lasts: number;
  readonly tint: Color;
  readonly way: [number, number, number];
}

const most = 420;

export function createAir(): Air {
  const random = noise(811);
  const place = new BufferAttribute(new Float32Array(most * 3), 3);
  const look = new BufferAttribute(new Float32Array(most * 4), 4);
  const size = new BufferAttribute(new Float32Array(most), 1);
  const glow = new BufferAttribute(new Float32Array(most), 1);
  const shape = new BufferGeometry()
    .setAttribute("position", place)
    .setAttribute("look", look)
    .setAttribute("size", size)
    .setAttribute("glow", glow);
  const points = new Points(
    shape,
    new ShaderMaterial({
      // Light added, or a veil laid over what is behind, by how much of the point covers it.
      blendDst: OneMinusSrcAlphaFactor,
      blendSrc: OneFactor,
      blending: CustomBlending,
      depthWrite: false,
      fragmentShader: `varying vec4 vLook; varying float vGlow;
void main() {
  float d = length(gl_PointCoord * 2.0 - 1.0); float soft = smoothstep(1.0, 0.0, d); float hot = exp(-d * d * 9.0) * 1.6 + soft * 0.25;
  float much = vLook.a * mix(soft, hot, vGlow);
  gl_FragColor = vec4(vLook.rgb * much, much * (1.0 - vGlow));
  #include <colorspace_fragment>
}`,
      transparent: true,
      uniforms: { tall },
      vertexShader: `attribute vec4 look; attribute float size; attribute float glow; uniform float tall; varying vec4 vLook; varying float vGlow;
void main() {
  vLook = look; vGlow = glow; vec4 eye = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * eye;
  gl_PointSize = min(0.3 * tall, size * projectionMatrix[1][1] * tall * 0.5 / max(0.1, -eye.z));
}`,
    }),
  );
  points.frustumCulled = false;
  points.name = "air";
  const motes: (Mote | null)[] = Array.from({ length: most }, () => null);
  let next = 0;
  return {
    points,
    puff(name, at, way = [0, 0.4, 0], { count = 1, spread = 0.4 } = {}) {
      const kind = kinds[name];
      const off = (): number => (random() - 0.5) * 2 * spread;
      for (let k = 0; k < count; k += 1) {
        motes[next] = {
          age: 0,
          at: [at[0] + off() * 0.4, at[1] + off() * 0.2, at[2] + off() * 0.4],
          kind,
          lasts: kind.lasts * (0.6 + random() * 0.8),
          tint: new Color(kind.colour),
          way: [way[0] + off(), way[1] + Math.abs(off()) * 0.7, way[2] + off()],
        };
        next = (next + 1) % most;
      }
    },
    update(dt) {
      let any = false;
      motes.forEach((mote, k) => {
        if (mote === null) return;
        mote.age += dt;
        const u = mote.age / mote.lasts;
        if (u >= 1) {
          motes[k] = null;
          size.setX(k, 0);
          look.setW(k, 0);
          any = true;
          return;
        }
        any = true;
        const { at, kind, tint, way } = mote;
        const slow = Math.exp(-kind.slowed * dt);
        way[0] *= slow;
        way[1] = way[1] * slow + kind.falls * dt;
        way[2] *= slow;
        at[0] += way[0] * dt;
        at[1] += way[1] * dt;
        at[2] += way[2] * dt;
        place.setXYZ(k, at[0], at[1], at[2]);
        size.setX(k, kind.size * Math.max(0.1, 1 + kind.grows * u) * 2);
        glow.setX(k, kind.glow);
        look.setXYZW(
          k,
          tint.r,
          tint.g,
          tint.b,
          kind.strong * Math.min(1, u * 8) * (1 - u) ** 1.2,
        );
      });
      points.visible = any;
      if (!any) return;
      for (const attribute of [place, look, size, glow])
        attribute.needsUpdate = true;
    },
  };
}
