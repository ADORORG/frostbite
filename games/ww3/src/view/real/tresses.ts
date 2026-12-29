import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  Uint16BufferAttribute,
  Vector3,
} from "three";

import { at as boneAt } from "../body/joints.ts";
import { matter, noise } from "../people/matter.ts";
import type { Growing } from "./scalp.ts";

// Straight and wavy hair (and beards): locks, each a narrow ribbon of many strands, grown from their roots the way a style combs them, falling
// under their own weight, never through the skull or the neck, and hung from the head, or lower down from the neck and chest.

export interface Comb {
  // How long a lock is (metres), which way it sets off, and how quickly it falls (0 stands, 1 hangs).
  readonly long: number;
  readonly toward: Vector3;
  readonly fall: number;
  // How far it waves from side to side (metres) and how many times.
  readonly wave?: number;
  readonly waves?: number;
  readonly wide: number;
  // In how many steps it bends (fewer for what is short).
  readonly steps?: number;
  // Somewhere it is drawn to (a tie, the tip of a spike).
  readonly to?: Vector3;
  // How thick it is, if it is a rope of hair (a loc, a braid) and not loose (metres).
  readonly rope?: number;
  // The second colour, for hair of two.
  readonly other?: boolean;
  // How far it stands off the skin (metres), and how closely it keeps to it (0 not at all, 1 combed flat).
  readonly lift?: number;
  readonly cling?: number;
}

export interface Skull {
  // The middle of the skull from the joint of the head, and half its size each way.
  readonly centre: Vector3;
  readonly half: Vector3;
}

interface Drawn {
  readonly index: number[];
  readonly lock: number[];
  readonly normals: number[];
  readonly places: number[];
  readonly skin: number[];
  readonly uv: number[];
  readonly weight: number[];
}

const sides = 6;
const down = new Vector3(0, -1, 0);

// Pushes a place out of the skull (and, under it, out of the neck), and says which way out is there and how far off the skin it still is.
function clear(
  place: Vector3,
  skull: Skull,
  lift: number,
  out: Vector3,
): number {
  out.copy(place).sub(skull.centre);
  if (out.y < -skull.half.y * 0.6) {
    // The neck and the back of the shoulders.
    const depth = Math.min(1, (-out.y - skull.half.y * 0.6) / 0.16);
    const round = 0.058 + 0.075 * depth * depth;
    const z = out.z + 0.028;
    const far = Math.hypot(out.x * (1 - 0.35 * depth), z) || 1e-4;
    if (far < round + lift) {
      const more = (round + lift) / far;
      place.x *= 1 + (more - 1) * (1 - 0.35 * depth);
      place.z += z * (more - 1);
    }
    out.set(out.x, 0, z).normalize();
    return 0;
  }
  out.divide(skull.half);
  const far = out.length() || 1e-4;
  const least = 1 + lift / skull.half.x;
  if (far < least) {
    out.multiplyScalar(least / far);
    place.copy(out).multiply(skull.half).add(skull.centre);
  }
  out.divide(skull.half).normalize();
  return (far - least) * skull.half.x;
}

function lock(
  drawn: Drawn,
  root: Growing,
  comb: Comb,
  skull: Skull,
  head: Vector3,
  next: () => number,
): void {
  const place = root.at.clone();
  const way = comb.toward.clone().normalize();
  const out = root.out.clone();
  const across = new Vector3();
  const own = [
    next(),
    next(),
    (comb.other === true ? 1 : 0) + (comb.rope === undefined ? 0 : 2),
    next(),
  ];
  const { steps = 9 } = comb;
  const length = comb.long * (0.82 + 0.36 * next());
  const each = length / steps;
  const base = drawn.places.length / 3;
  const phase = next() * 6.28;
  const lift = comb.lift ?? 0.004;
  const depth = lift * (0.4 + next());
  for (let k = 0; k <= steps; k += 1) {
    const t = k / steps;
    across.crossVectors(way, out);
    if (across.lengthSq() < 1e-6) across.set(1, 0, 0);
    across.normalize();
    const sway =
      (comb.wave ?? 0) *
      Math.min(1, t * 2.5) *
      Math.sin(phase + t * (comb.waves ?? 2) * 6.28);
    const half =
      (comb.wide / 2) *
      (0.7 + 0.5 * Math.sin(Math.min(1, t * 1.3) * 3.14)) *
      (1 - 0.5 * t);
    // Under the jaw it rests on the shoulders and goes with them.
    const low = Math.min(1, Math.max(0, (-place.y - 0.03) / 0.12));
    const corner = (
      offX: number,
      offY: number,
      offZ: number,
      normal: readonly [number, number, number],
      round: number,
    ): void => {
      drawn.places.push(
        place.x + head.x + offX,
        place.y + head.y + offY,
        place.z + head.z + offZ,
      );
      drawn.normals.push(...normal);
      drawn.uv.push(round, t);
      drawn.lock.push(...own);
      drawn.skin.push(boneAt("head"), boneAt("neck"), boneAt("chest"), 0);
      drawn.weight.push(1 - low, low * (1 - low), low * low, 0);
    };
    if (comb.rope === undefined)
      for (const side of [-1, 1]) {
        const far = side * half + sway;
        // Rounded a little across, so a flat ribbon is lit as hair is.
        corner(
          across.x * far,
          across.y * far,
          across.z * far,
          [
            out.x + across.x * side * 0.55,
            out.y + across.y * side * 0.55,
            out.z + across.z * side * 0.55,
          ],
          side * 0.5 + 0.5,
        );
      }
    else {
      const thick =
        comb.rope * (1 + 0.16 * Math.sin(t * 40 + phase)) * (1 - 0.55 * t ** 6);
      for (let i = 0; i <= sides; i += 1) {
        const a = (i / sides) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const n: readonly [number, number, number] = [
          across.x * c + out.x * s,
          across.y * c + out.y * s,
          across.z * c + out.z * s,
        ];
        corner(
          n[0] * thick + across.x * sway,
          n[1] * thick + across.y * sway,
          n[2] * thick + across.z * sway,
          n,
          i / sides,
        );
      }
    }
    if (k < steps) {
      const wide = comb.rope === undefined ? 2 : sides + 1;
      for (let i = 0; i < wide - 1; i += 1) {
        const a = base + k * wide + i;
        drawn.index.push(a, a + 1, a + wide, a + 1, a + wide + 1, a + wide);
      }
    }
    if (comb.to !== undefined) {
      const pull = across.copy(comb.to).sub(place);
      const far = pull.length();
      way
        .lerp(pull.divideScalar(far || 1), Math.min(1, 0.25 + t * 0.7))
        .normalize();
      if (far < each) continue;
    } else way.addScaledVector(down, comb.fall * (0.25 + 0.75 * t)).normalize();
    place.addScaledVector(way, each);
    const far = clear(place, skull, depth, out);
    const { cling = 0 } = comb;
    if (cling > 0) {
      // Combed down: back to the skin, and on along it.
      place.addScaledVector(out, -Math.max(0, far) * cling);
      way.addScaledVector(out, -Math.max(0, way.dot(out)) * cling).normalize();
    }
  }
}

export function tressesOf(
  roots: readonly Growing[],
  combed: (root: Growing, chance: number) => Comb | null,
  skull: Skull,
  head: Vector3,
  seed: number,
): BufferGeometry | null {
  const next = noise(seed * 104_729 + 5);
  const drawn: Drawn = {
    index: [],
    lock: [],
    normals: [],
    places: [],
    skin: [],
    uv: [],
    weight: [],
  };
  for (const root of roots) {
    const comb = combed(root, next());
    if (comb !== null) lock(drawn, root, comb, skull, head, next);
  }
  if (drawn.index.length === 0) return null;
  const shape = new BufferGeometry();
  const floats = (values: number[], each: number) =>
    new Float32BufferAttribute(values, each);
  shape.setAttribute("position", floats(drawn.places, 3));
  shape.setAttribute("normal", floats(drawn.normals, 3));
  shape.setAttribute("uv", floats(drawn.uv, 2));
  shape.setAttribute("lock", floats(drawn.lock, 4));
  shape.setAttribute("skinIndex", new Uint16BufferAttribute(drawn.skin, 4));
  shape.setAttribute("skinWeight", floats(drawn.weight, 4));
  shape.setIndex(drawn.index);
  return shape;
}

// Strands: fine lines along each lock, every one its own shade, ending where it ends; light runs across them in a band, as it does on hair.
export const tressStuff = (
  colour: string,
  other: string,
): MeshStandardMaterial =>
  matter(
    new MeshPhysicalMaterial({
      roughness: 0.46,
      side: 2,
      specularIntensity: 0.7,
    }),
    {},
    {
      colour: `
  float at_ = vUv.x * 11.0 + vLock.x * 40.0;
  float which_ = floor(at_);
  float own_ = hash_(vec3(which_, vLock.y * 91.0, 3.0));
  float in_ = abs(fract(at_) - 0.5) * 2.0;
  float rope_ = step(1.5, vLock.z);
  // It thins toward the end, strand by strand, and is ragged at its edges.
  if (rope_ < 0.5 && vUv.y > 0.52 + 0.48 * own_) discard;
  if (rope_ < 0.5 && abs(vUv.x - 0.5) > 0.5 - 0.22 * own_ * smoothstep(0.1, 0.9, vUv.y)) discard;
  vec3 tone_ = mix(hairA, hairB, step(0.5, mod(vLock.z, 2.0)));
  // A rope is wound: cords that go round it as they go down.
  float cord_ = 0.5 + 0.5 * sin(vUv.x * 6.2832 * 2.0 + vUv.y * 110.0);
  float deep_ = rope_ > 0.5 ? (0.45 + 0.65 * cord_) * (0.85 + 0.3 * own_) : mix(0.42, 1.0, smoothstep(0.0, 0.35, vUv.y)) * mix(0.72, 1.12, own_) * (1.0 - 0.35 * in_ * in_) * (0.78 + 0.3 * vLock.w);
  diffuseColor.rgb = tone_ * deep_;`,
      glow: `
  vec2 acrossX_ = dFdx(vUv), acrossY_ = dFdy(vUv);
  vec3 along_ = dFdy(vViewPosition) * acrossX_.x - dFdx(vViewPosition) * acrossY_.x;
  along_ /= max(length(along_), 1e-7);
  vec3 eye_ = normalize(vViewPosition);
  float shift_ = dot(along_, eye_) + (own_ - 0.5) * 0.3;
  totalEmissiveRadiance += (tone_ * 0.5 + vec3(0.05)) * pow(max(0.0, 1.0 - shift_ * shift_), 14.0) * 0.11 * smoothstep(0.1, 0.4, vUv.y);`,
      head: "varying vec4 vLock; uniform vec3 hairA; uniform vec3 hairB;",
      key: "tresses",
      laid: true,
      move: "vLock = lock;",
      surface:
        "roughnessFactor = clamp(0.36 + 0.3 * own_, 0.2, 1.0);\n  normal = bent_(normal, mix((1.0 - in_) * 0.0004, cord_ * 0.0016 * clamp(0.0007 / length(fwidth(vRest)), 0.0, 1.0), rope_), 1.0);\n  roughnessFactor = mix(roughnessFactor, 0.8, rope_);",
      uniforms: {
        hairA: { value: new Color(colour) },
        hairB: { value: new Color(other) },
      },
      vertexHead: "attribute vec4 lock;\nvarying vec4 vLock;",
    },
  );
