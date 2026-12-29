import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Points,
  ShaderMaterial,
} from "three";

import { clock, tall } from "../matter.ts";
import { noise } from "../palette.ts";

// Stardust: a cloud of tiny sparks, each with four fine rays, that wind up and round their middle and wink as they go. `flow` says how
// they move: "rise" up a widening spiral and out at the top, "orbit" round and round, or "burst" out from the middle once.
export interface Motes {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  // How many are shown (0 to 1), and for a burst how far through it is (0 to 1).
  show(amount: number, through?: number): void;
}

export interface MoteLook {
  readonly colours: readonly string[];
  readonly count: number;
  readonly flow: "burst" | "orbit" | "rise";
  readonly high: number;
  readonly seed: number;
  readonly size?: number;
  readonly wide: number;
}

const flows = {
  burst: `float go = through; float ease_ = 1.0 - pow(1.0 - go, 3.0);
  vec3 out_ = normalize(vec3(cos(own.x * 6.2832), own.y * 1.6 - 0.35, sin(own.x * 6.2832)));
  at = out_ * wide * (0.25 + own.z) * ease_; at.y += high * ease_ * 0.4 - go * go * 0.6 * own.z; life = pow(1.0 - go, 1.4);`,
  orbit: `float a = own.x * 6.2832 + t * (0.3 + 0.5 * own.z) * (own.y > 0.5 ? 1.0 : -1.0); float lean = (own.y - 0.5) * 2.4;
  float r = wide * (0.7 + 0.45 * own.z); at = vec3(cos(a) * r, sin(a) * r * sin(lean) + high * 0.5, sin(a) * r * cos(lean)); life = 0.8;`,
  rise: `float go = fract(own.y + t * (0.05 + 0.09 * own.z)); float a = own.x * 6.2832 + go * 5.5 + t * 0.35;
  float r = wide * (0.3 + 0.7 * own.z) * (0.75 + 0.5 * go); at = vec3(cos(a) * r, go * high, sin(a) * r); life = smoothstep(0.0, 0.12, go) * smoothstep(1.0, 0.72, go);`,
} as const;

export function createMotes(look: MoteLook): Motes {
  const random = noise(look.seed);
  const own: number[] = [];
  const tint: number[] = [];
  const chosen = look.colours.map((one) => new Color(one));
  for (let i = 0; i < look.count; i += 1) {
    own.push(random(), random(), random());
    const colour = chosen[Math.floor(random() * chosen.length)] ?? new Color();
    tint.push(colour.r, colour.g, colour.b);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(own, 3));
  shape.setAttribute("tint", new Float32BufferAttribute(tint, 3));
  const through = { value: 0 };
  const points = new Points(
    shape,
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `varying vec3 vTint; varying float vBright;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q);
  float heart = exp(-d * d * 30.0) * 1.7 + exp(-d * 5.5) * 0.3;
  float rays = exp(-abs(q.x) * 24.0) * max(0.0, 1.0 - abs(q.y)) + exp(-abs(q.y) * 24.0) * max(0.0, 1.0 - abs(q.x));
  float light = (heart + rays * 0.5 * vBright) * vBright * smoothstep(1.0, 0.7, d);
  gl_FragColor = vec4(mix(vTint, vec3(1.0), clamp(heart - 0.5, 0.0, 1.0)) * light, 1.0);
  #include <colorspace_fragment>
}`,
      transparent: true,
      uniforms: {
        high: { value: look.high },
        savageClock: clock,
        size: { value: look.size ?? 0.05 },
        tall,
        through,
        wide: { value: look.wide },
      },
      vertexShader: `attribute vec3 tint; uniform float savageClock; uniform float size; uniform float tall; uniform float through; uniform float wide; uniform float high; varying vec3 vTint; varying float vBright;
void main() {
  vec3 own = position; float t = savageClock; vec3 at = vec3(0.0); float life = 1.0;
  ${flows[look.flow]}
  float wink = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * (2.0 + own.x * 5.0) + own.y * 60.0), 3.0);
  vTint = tint; vBright = life * wink;
  vec4 eye = modelViewMatrix * vec4(at, 1.0);
  gl_Position = projectionMatrix * eye;
  gl_PointSize = clamp(size * (0.5 + own.z) * projectionMatrix[1][1] * tall / max(0.1, -eye.z), 1.0, 0.09 * tall);
}`,
    }),
  );
  points.frustumCulled = false;
  points.name = "motes";
  return {
    points,
    show(amount, way = 0) {
      through.value = way;
      points.visible = amount > 0.004;
      shape.setDrawRange(
        0,
        Math.round(look.count * Math.max(0, Math.min(1, amount))),
      );
    },
  };
}
