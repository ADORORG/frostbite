import {
  BufferGeometry,
  Float32BufferAttribute,
  type Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";

import type { HeroId } from "../../rules/constants.ts";
import { matter } from "../matter.ts";
import type { Tone } from "../palette.ts";
import { placeOf } from "./people.ts";

// The family's gold: Daddy's earring, Mama's feather earrings and the feathers that stand in her headband, Zora's little feathers and the
// beads that tie her puffs. Gold is the magic coming back, so it catches every light there is.
const goldOf = (tone: Tone): Material =>
  matter(
    new MeshStandardMaterial({
      color: "#e8ae48",
      emissive: "#5a3206",
      envMapIntensity: 1.6,
      metalness: 1,
      roughness: 0.2,
    }),
    tone,
    { key: "gold" },
  );

// A feather standing along +y from its quill: a curved vane whose barbs are drawn one by one, parting here and there.
function feather(long: number, wide: number, tone: Tone): Mesh {
  const at: number[] = [];
  const uv: number[] = [];
  const to: number[] = [];
  const index: number[] = [];
  const steps = 18;
  const across = 6;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const half =
      wide * Math.sin(Math.min(1, t * 1.08 + 0.06) * Math.PI) ** 0.65;
    for (let k = 0; k <= across; k += 1) {
      const x = (k / across) * 2 - 1;
      at.push(
        x * half + Math.sin(t * 1.5) * long * 0.1,
        t * long - Math.abs(x) * half * 0.7,
        Math.sin(t * 1.7) * long * 0.1 - x * x * half * 0.35,
      );
      uv.push(x, t);
      to.push(x * 0.35, 0.1, 1);
      if (i < steps && k < across) {
        const n = i * (across + 1) + k;
        index.push(n, n + 1, n + across + 2, n, n + across + 2, n + across + 1);
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("normal", new Float32BufferAttribute(to, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  const vane = matter(
    new MeshPhysicalMaterial({
      roughness: 0.6,
      sheen: 1,
      sheenColor: "#7fe0d8",
      side: 2,
    }),
    tone,
    {
      colour: `
  float s_ = abs(vUv.x); float barb = vUv.y * 46.0 + s_ * 5.0;
  if (s_ > 0.9 + 0.1 * sin(barb * 6.2832) || (s_ > 0.35 && soft_(vec3(floor(barb * 0.33), sign(vUv.x), 2.0) * 3.7) > 0.86)) discard;
  float fine = 0.75 + 0.25 * sin(barb * 6.2832);
  vec3 cream = vec3(0.72, 0.56, 0.38), rose = vec3(0.62, 0.20, 0.09), teal = vec3(0.006, 0.17, 0.18);
  diffuseColor.rgb = mix(mix(cream, rose, smoothstep(0.12, 0.5, vUv.y)), teal, smoothstep(0.56, 0.7, vUv.y + 0.05 * s_)) * fine;
  float shaft = 1.0 - smoothstep(0.03, 0.09, s_);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.58, 0.2), shaft);`,
      glow: "totalEmissiveRadiance += diffuseColor.rgb * 0.1;",
      key: "feather",
      laid: true,
    },
  );
  const made = new Mesh(shape, vane);
  made.name = "feather";
  return made;
}

export function adorn(
  hero: HeroId,
  head: Object3D,
  lobes: readonly (readonly number[])[],
  unit: number,
  brow: Vector3,
  ties: readonly Object3D[],
  tone: Tone,
): void {
  const gold = goldOf(tone);
  const hoop = (r: number, thick: number): Mesh =>
    new Mesh(new TorusGeometry(r, thick, 8, 24), gold);
  const bead = (r: number): Mesh =>
    new Mesh(new SphereGeometry(r, 16, 12), gold);
  lobes.forEach((lobe, k) => {
    const s = k === 0 ? 1 : -1;
    const drop = new Object3D();
    drop.position.copy(placeOf(lobe)).add(new Vector3(s * 0.002, -0.001, 0));
    if (hero === "ali") {
      const ring = hoop(unit * 0.22, unit * 0.05);
      ring.position.y = -unit * 0.14;
      ring.rotation.y = 1.15 * s;
      drop.add(ring);
    } else if (hero !== "kai") {
      const big = hero === "heerah" ? 1 : 0.62;
      const ring = hoop(unit * 0.24 * big, unit * 0.035);
      ring.position.y = -unit * 0.24 * big;
      const plume = feather(unit * 1.75 * big, unit * 0.27 * big, tone);
      plume.position.y = -unit * 0.42 * big;
      plume.rotation.set(Math.PI, 0.5 * s, 0.06 * s);
      const gem = bead(unit * 0.09 * big);
      gem.position.y = -unit * 0.46 * big;
      drop.add(ring, plume, gem);
    } else return;
    head.add(drop);
  });
  if (hero === "heerah") {
    // Three feathers in the headband, the tallest in the middle.
    (
      [
        [1.7, 4.3, 0.6, -0.1],
        [1.1, 3.1, 0.44, 0.22],
        [2.3, 3.0, 0.44, -0.44],
      ] as const
    ).forEach(([x, long, wide, lean]) => {
      const plume = feather(unit * long, unit * wide, tone);
      plume.position
        .copy(brow)
        .add(new Vector3(x * unit * 0.5, unit * 0.05, unit * 0.42));
      plume.rotation.set(0.3, 0, lean);
      head.add(plume);
    });
  }
  for (const tie of ties) {
    const ring = hoop(unit * 0.92, unit * 0.2);
    tie.add(ring);
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * Math.PI * 2;
      const one = bead(unit * 0.2);
      one.position.set(
        Math.cos(a) * unit * 1.12,
        Math.sin(a) * unit * 1.12,
        unit * 0.06,
      );
      tie.add(one);
    }
  }
}
