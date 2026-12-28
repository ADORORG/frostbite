import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  NormalBlending,
  Points,
  ShaderMaterial,
} from "three";

// What is in the air: dust, embers, sparks, spray and motes, from one pool of soft points. What glows is added to what is behind it; what
// does not is laid over it.

export type AirKind = "dust" | "ember" | "mote" | "spark" | "spray";

interface Kind {
  readonly big: number;
  readonly colour: string;
  // How the air slows it, how it falls (metres a second squared), how it grows, how long it lasts (seconds) and how strong it is.
  readonly drag: number;
  readonly falls: number;
  readonly grows: number;
  readonly lasts: number;
  readonly strong: number;
}
// prettier-ignore
const kinds: Readonly<Record<AirKind, Kind>> = {
  dust: { big: 0.4, colour: "#b8a684", drag: 2.2, falls: 0.25, grows: 1.9, lasts: 1.6, strong: 0.3 },
  ember: { big: 0.07, colour: "#ff8a2a", drag: 0.8, falls: 0.9, grows: -0.4, lasts: 2.4, strong: 1 },
  mote: { big: 0.05, colour: "#ffe6b0", drag: 0.4, falls: 0.01, grows: 0, lasts: 7, strong: 0.5 },
  spark: { big: 0.09, colour: "#ffe9a0", drag: 0.5, falls: -7, grows: -0.8, lasts: 0.8, strong: 1 },
  spray: { big: 0.09, colour: "#d8ecf4", drag: 0.3, falls: -9, grows: 0.4, lasts: 0.7, strong: 0.6 },
};

type Spot = readonly [number, number, number];
interface Live {
  age: number;
  readonly at: [number, number, number];
  readonly kind: Kind;
  readonly long: number;
  readonly way: [number, number, number];
}

export interface Air {
  readonly points: Points;
  puff(
    kind: AirKind,
    at: Spot,
    way: Spot,
    count: number,
    spread: number,
    colour?: string,
  ): void;
  update(dt: number): void;
}

export function createAir(most: number, glows: boolean): Air {
  const place = new Float32Array(most * 3);
  const look = new Float32Array(most * 4);
  const size = new Float32Array(most);
  const tints = Array.from({ length: most }, () => new Color());
  const live: (Live | null)[] = Array.from({ length: most }, () => null);
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(place, 3));
  shape.setAttribute("look", new BufferAttribute(look, 4));
  shape.setAttribute("size", new BufferAttribute(size, 1));
  const points = new Points(
    shape,
    new ShaderMaterial({
      blending: glows ? AdditiveBlending : NormalBlending,
      depthWrite: false,
      fragmentShader: `varying vec4 tint;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(tint.rgb * ${glows ? "2.2" : "1.0"}, tint.a * smoothstep(1.0, 0.0, d));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true,
      vertexShader: `attribute vec4 look; attribute float size; varying vec4 tint;
        void main() {
          tint = look;
          vec4 seen = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * seen;
          gl_PointSize = size <= 0.0 ? 0.0 : min(160.0, size * 900.0 * projectionMatrix[1][1] * 0.5 / max(0.1, -seen.z));
        }`,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 6;
  let next = 0;
  let seed = 7;
  const roll = (): number => {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
    return seed / 4_294_967_296;
  };
  let any = false;
  return {
    points,
    puff(name, [x, y, z], [vx, vy, vz], count, spread, colour) {
      const kind = kinds[name];
      any = true;
      for (let k = 0; k < count; k += 1) {
        const off = (): number => (roll() - 0.5) * 2 * spread;
        live[next] = {
          age: 0,
          at: [x + off() * 0.5, y + off() * 0.3, z + off() * 0.5],
          kind,
          long: kind.lasts * (0.6 + roll() * 0.8),
          way: [vx + off(), vy + Math.abs(off()) * 0.6, vz + off()],
        };
        tints[next]?.set(colour ?? kind.colour);
        next = (next + 1) % most;
      }
    },
    update(dt) {
      points.visible = any;
      if (!any) return;
      any = false;
      live.forEach((one, k) => {
        if (one === null) return;
        one.age += dt;
        if (one.age >= one.long) {
          live[k] = null;
          size[k] = 0;
          return;
        }
        any = true;
        const { big, drag, falls, grows, strong } = one.kind;
        one.way[1] += falls * dt;
        const slow = Math.exp(-drag * dt);
        for (const c of [0, 1, 2] as const) {
          one.way[c] *= slow;
          one.at[c] += one.way[c] * dt;
          place[k * 3 + c] = one.at[c];
        }
        const u = one.age / one.long;
        size[k] = big * Math.max(0.1, 1 + grows * u);
        const tint = tints[k] ?? new Color();
        look.set(
          [
            tint.r,
            tint.g,
            tint.b,
            strong * Math.min(1, u * 8) * (1 - u) ** 1.2,
          ],
          k * 4,
        );
      });
      for (const name of ["position", "look", "size"])
        shape.getAttribute(name).needsUpdate = true;
    },
  };
}
