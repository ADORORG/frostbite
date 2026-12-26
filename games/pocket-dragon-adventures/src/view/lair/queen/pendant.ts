import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  TorusGeometry,
  Vector3,
} from "three";

import { beatAt } from "../../core/clock.ts";
import {
  fleshed,
  forged,
  hornColours,
  horned,
  living,
} from "../../core/look.ts";
import {
  coreRadius,
  edges,
  heartAt,
  heartShape,
  ringShape,
  talonShape,
} from "../../core/shape.ts";
import { measured } from "./load.ts";

// The other dragon heart, at her throat: the relic core of the shrine's gate made small, its three rings, its talons and the heart beating
// behind them, in a gold setting on a thin gold snake chain, worn short. It beats slowly while she is calm; as her temper rises it races, its talons open, and the
// fire runs out along its channels.
export interface Pendant {
  readonly group: Group;
  update(time: number, dt: number, fury: number, swing: number): void;
}

const across = 0.03;
const crimson = new Color("#ff2418");
const gold = new Color("#ffb04a");

// A thin snake chain: one round rope of plates laid so close that it bends like a cord, with a slight twist running along it.
function snakeRope(line: readonly (readonly number[])[]): BufferGeometry {
  const curve = new CatmullRomCurve3(
    line.map(([x = 0, y = 0, z = 0]) => new Vector3(x, y, z)),
    true,
  );
  const thick = 0.00155;
  const plate = 0.0021;
  const steps = Math.round(curve.getLength() / (plate / 5));
  const sides = 9;
  const frames = curve.computeFrenetFrames(steps, true);
  const at: number[] = [];
  const index: number[] = [];
  const spot = new Vector3();
  const out = new Vector3();
  for (let i = 0; i <= steps; i += 1) {
    curve.getPointAt(i / steps, spot);
    const n = frames.normals[i] ?? out;
    const b = frames.binormals[i] ?? out;
    for (let k = 0; k < sides; k += 1) {
      const a = (k / sides) * Math.PI * 2;
      const ridge = Math.abs(Math.sin((i / 5) * Math.PI + a / 2));
      const r = thick * (0.8 + 0.26 * ridge);
      at.push(
        spot.x + r * (n.x * Math.cos(a) + b.x * Math.sin(a)),
        spot.y + r * (n.y * Math.cos(a) + b.y * Math.sin(a)),
        spot.z + r * (n.z * Math.cos(a) + b.z * Math.sin(a)),
      );
      if (i === steps) continue;
      const [p, q] = [i * sides + k, i * sides + ((k + 1) % sides)];
      index.push(p, q, p + sides, q, q + sides, p + sides);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

export function createPendant(metal: Material): Pendant {
  const group = new Group();
  const [px = 0, py = 0, pz = 0, tip = 0] = measured.pendant;
  for (const line of measured.chain) {
    const rope = new Mesh(snakeRope(line), metal);
    rope.castShadow = true;
    rope.frustumCulled = false;
    group.add(rope);
  }
  const hung = new Group();
  hung.position.set(px, py + across * 1.32, pz);
  const face = new Group();
  face.position.y = -across * 1.32;
  face.rotation.x = tip;
  hung.add(face);
  group.add(hung);
  const now = living();
  now.reach.value = 1;
  now.inner.value.set("#ff7a2a");
  now.outer.value.set("#ffb04a");
  const bronze = forged(now);
  const [inner, middle, outer] = edges;
  const core = new Group();
  core.scale.setScalar(across / coreRadius);
  const rings = [
    new Mesh(ringShape(middle, outer, 0.6), bronze),
    new Mesh(ringShape(inner, middle, 0.6), bronze),
    new Mesh(ringShape(0, inner, 0.8), bronze),
  ];
  const horn = horned(now);
  hornColours(horn);
  const talons = new Mesh(talonShape(), horn);
  talons.frustumCulled = false;
  const heart = new Mesh(heartShape(), fleshed(now));
  heart.position.z = heartAt;
  rings[2]?.add(talons, heart);
  core.add(...rings);
  const setting = new Mesh(
    new TorusGeometry(across * 1.03, 0.0021, 10, 60),
    metal,
  );
  const back = new Mesh(
    new TorusGeometry(across * 0.55, across * 0.42, 6, 40).scale(1, 1, 0.08),
    metal,
  );
  back.position.z = -0.0028;
  const bail = new Mesh(new TorusGeometry(0.0062, 0.0016, 8, 24), metal);
  bail.position.y = across * 1.2;
  bail.rotation.y = Math.PI / 2;
  // Three small points round it, as the great one has its keystones.
  for (let k = 0; k < 6; k += 1) {
    const stud = new Mesh(new TorusGeometry(0.0016, 0.0013, 6, 10), metal);
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
    stud.position.set(
      Math.cos(a) * across * 1.1,
      Math.sin(a) * across * 1.1,
      0,
    );
    face.add(stud);
  }
  face.add(core, setting, back, bail);
  let phase = 0;
  return {
    group,
    update(time, dt, fury, swing) {
      phase += dt * (0.95 + 1.5 * fury);
      const beat = beatAt(phase);
      now.time.value = time;
      now.beat.value = beat;
      now.heat.value = 0.72 + 0.5 * fury;
      now.open.value = 0.1 + 0.12 * beat + 0.6 * fury;
      now.blaze.value = fury > 0.5 ? 0.2 : 2;
      now.runes.value.setScalar(0.55 + 0.35 * beat + 0.6 * fury);
      now.heart.value.copy(crimson).lerp(gold, 0.35 * fury);
      // The rings creep round against one another, as a clock's do.
      rings.forEach((ring, k) => {
        ring.rotation.z = (k === 1 ? -1 : 1) * time * (0.03 + 0.35 * fury);
      });
      const swell = 1 + 0.035 * beat;
      core.scale.setScalar((across / coreRadius) * swell);
      hung.rotation.set(
        0.02 * Math.sin(time * 1.35),
        0,
        swing * 1.2 + 0.03 * Math.sin(time * 1.1),
      );
    },
  };
}
