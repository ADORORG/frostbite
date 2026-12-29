import {
  type Bone,
  CatmullRomCurve3,
  type BufferGeometry,
  Color,
  Group,
  type InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  Quaternion,
  type SkinnedMesh,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import type { BoneName } from "../dragons/rig-map.ts";
import { wear } from "./cloth.ts";
import {
  fit,
  type Fitting,
  type Lies,
  loopRound,
  onSkin,
  type Pull,
} from "./fitting.ts";
import { hangLoose, type Hanging } from "./hanging.ts";
import { type HoloUniforms, withHolo } from "./holo.ts";
import { hang } from "./wardrobe.ts";

// The gold an outfit hangs on a dragon, fitted to its own shape: a chain of links on its shoulders that comes down in a point on its chest
// and goes with the skin; a diamond medallion that hangs and swings from the lowest link; and two bangles round each front leg.
export interface Kept {
  readonly parts: (Mesh | Group | InstancedMesh)[];
  readonly geometries: BufferGeometry[];
  readonly materials: Material[];
  readonly loose: Hanging[];
}

// Its shoulders, its neck and its chest: what a necklace lies on.
export const shoulders =
  /^(spine_0[12]x|neckx|shoulder[lr]|thigh_(stretch|twist)_dupli_001[lr]|rootx)$/u;
// How far off the skin it lies, over a shirt.
const over = 0.0105;

// One link, long the way the chain runs: how long it is through the middle of its gold, and how thick that is.
const link = { long: 0.0084, thick: 0.0022, wide: 0.0062 } as const;
const apart = 2 * link.long - 2 * link.thick;

// Round its neck: from its nape, over its shoulders, down to a point on its chest; and how far forward its chest comes below that, which is
// how what hangs there leans.
export interface Neckline {
  readonly loop: readonly Lies[];
  readonly lean: number;
}
const middle = 0.1;
export function necklineOf(body: SkinnedMesh): Neckline {
  const fitting = fit(body, (_, bone) => shoulders.test(bone));
  const loop = loopRound(fitting, 0.19, 0.144, middle, 72);
  const at = loop[0]?.at ?? new Vector3();
  const slope = Math.max(
    0.1,
    ...[0.02, 0.04, 0.06].map((down) => {
      const chest = fitting.hit(
        new Vector3(0, at.y - down, middle),
        new Vector3(0, 0, 1),
      );
      return chest === null ? 0 : (chest.at.z - at.z) / down;
    }),
  );
  return { lean: slope / Math.hypot(1, slope), loop };
}
// The front of a necklace, or the place on the chest over it at a height of its own.
export function lowest(round: readonly Lies[], y: number): Lies | null {
  const [front] = round;
  const next = round[Math.round(round.length / 12)];
  if (front === undefined || next === undefined) return null;
  const up = Math.max(0, Math.min(1, (y - front.at.y) / 0.05));
  return {
    ...front,
    at: new Vector3(0, y, front.at.z + (next.at.z - front.at.z) * up),
  };
}
// Straight ahead, as the bone something hangs from sees it.
export const facesOf = (bone: Bone): Vector3 =>
  new Vector3(0, 0, 1).applyQuaternion(
    bone.getWorldQuaternion(new Quaternion()).invert(),
  );

export function kerchiefCloth(
  holo: HoloUniforms,
  materials: Material[],
): MeshStandardMaterial {
  const cloth = withHolo(
    new MeshStandardMaterial({ color: new Color("#b8241c"), roughness: 0.9 }),
    holo,
  );
  materials.push(cloth);
  return cloth;
}

// Cloth rolled up and tied round its neck.
export function rollRound(
  body: SkinnedMesh,
  round: readonly Lies[],
  thick: number,
): BufferGeometry {
  const line = new CatmullRomCurve3(
    round.map(({ at, out }) => at.clone().addScaledVector(out, thick * 0.9)),
    true,
  );
  const sides = 8;
  const roll = new TubeGeometry(line, round.length, thick, sides, true);
  return onSkin(
    body,
    roll,
    (v) => round[Math.trunc(v / (sides + 1)) % round.length]?.by ?? new Map(),
  );
}

// Places all the same distance apart along a loop.
function evenly(loop: readonly Lies[], step: number): readonly Lies[] {
  const lengths = loop.map((one, i) =>
    one.at.distanceTo((loop[(i + 1) % loop.length] ?? one).at),
  );
  const total = lengths.reduce((sum, long) => sum + long, 0);
  // An even number, so that the chain closes, with a link at the very front.
  const count = Math.max(8, 2 * Math.round(total / step / 2));
  const out: Lies[] = [];
  let i = 0;
  let before = 0;
  for (let k = 0; k < count; k += 1) {
    const want = (k / count) * total;
    while (i < loop.length - 1 && before + (lengths[i] ?? 0) < want) {
      before += lengths[i] ?? 0;
      i += 1;
    }
    const a = loop[i];
    const b = loop[(i + 1) % loop.length];
    if (a === undefined || b === undefined) continue;
    const t = (want - before) / Math.max(1e-9, lengths[i] ?? 0);
    out.push({
      at: a.at.clone().lerp(b.at, t),
      out: a.out.clone().lerp(b.out, t).normalize(),
      by: t < 0.5 ? a.by : b.by,
    });
  }
  return out;
}

function chainOf(body: SkinnedMesh, loop: readonly Lies[]): BufferGeometry {
  const places = evenly(loop, apart);
  const one = new TorusGeometry(link.wide, link.thick, 6, 12).scale(
    link.long / link.wide,
    1,
    1,
  );
  const each = one.getAttribute("position").count;
  const along = new Vector3();
  const across = new Vector3();
  const facing = new Vector3();
  const basis = new Matrix4();
  const links = places.map((place, i) => {
    const next = places[(i + 1) % places.length] ?? place;
    const last = places[(i + places.length - 1) % places.length] ?? place;
    along.subVectors(next.at, last.at).normalize();
    facing.copy(place.out).addScaledVector(along, -place.out.dot(along));
    facing.normalize();
    // Every other one leans the other way, so each goes through the next.
    facing.applyAxisAngle(along, i % 2 === 0 ? 0.62 : -0.78);
    across.crossVectors(facing, along);
    basis.makeBasis(along, across, facing);
    basis.setPosition(place.at.clone().addScaledVector(place.out, over));
    return one.clone().applyMatrix4(basis);
  });
  one.dispose();
  const all = mergeGeometries(links) ?? new TorusGeometry(0.1, 0.002, 4, 8);
  for (const one_ of links) one_.dispose();
  return onSkin(
    body,
    all,
    (v) => places[Math.trunc(v / each)]?.by ?? new Map(),
  );
}

// Two bangles, each lying loose round a front leg just above its paw: the leg measured there, all round.
function bangles(
  leg: Fitting,
  side: 1 | -1,
  low: Vector3,
): BufferGeometry | null {
  const way = new Vector3();
  const rings: BufferGeometry[] = [];
  let by: Pull = new Map();
  for (const [up, thick] of [
    [0, 0.0042],
    [0.0105, 0.003],
  ] as const) {
    const from = new Vector3(low.x, low.y + up, low.z);
    const around = Array.from({ length: 12 }, (_, k) => {
      const a = (k / 12) * Math.PI * 2;
      return leg.hit(from, way.set(Math.sin(a), 0, Math.cos(a)));
    }).filter((one) => one !== null);
    if (around.length < 9) return null;
    const middle = around
      .reduce((sum, one) => sum.add(one.at), new Vector3())
      .divideScalar(around.length);
    const wide = Math.max(
      ...around.map((one) =>
        Math.hypot(one.at.x - middle.x, one.at.z - middle.z),
      ),
    );
    by = around[0]?.by ?? by;
    rings.push(
      new TorusGeometry(wide + thick * 0.55, thick, 8, 28)
        .rotateX(Math.PI / 2 + 0.16 - up * 14)
        .rotateZ(side * (0.1 - up * 16))
        .translate(middle.x, from.y, middle.z),
    );
  }
  const both = mergeGeometries(rings);
  for (const ring of rings) ring.dispose();
  return both === null ? null : onSkin(leg.body, both, () => by);
}

export function addGold(
  body: SkinnedMesh,
  bones: Readonly<Record<BoneName, Bone>>,
  { lean, loop }: Neckline,
  [goldColour, gemColour]: readonly [string, string],
  holo: HoloUniforms,
  kept: Kept,
): void {
  const { geometries, loose, materials, parts } = kept;
  const gold = withHolo(
    new MeshStandardMaterial({
      color: new Color(goldColour),
      metalness: 1,
      roughness: 0.28,
    }),
    holo,
  );
  const gem = withHolo(
    new MeshStandardMaterial({
      color: new Color(gemColour),
      emissive: new Color(gemColour),
      emissiveIntensity: 0.25,
      metalness: 0.1,
      roughness: 0.05,
    }),
    holo,
  );
  materials.push(gold, gem);
  const chain = chainOf(body, loop);
  geometries.push(chain);
  parts.push(wear(body, chain, gold));
  // The medallion: a gold diamond with a gem in it, on a ring of its own through the lowest link.
  const front = loop[0];
  if (front !== undefined) {
    const medallion = new Group();
    const ring = new TorusGeometry(0.0058, 0.0016, 6, 14)
      .rotateY(Math.PI / 2)
      .translate(0, -0.005, 0);
    const frame = new OctahedronGeometry(0.03, 0)
      .scale(0.8, 1.1, 0.35)
      .translate(0, -0.042, 0);
    const stone = new OctahedronGeometry(0.018, 0)
      .scale(0.8, 1.1, 0.6)
      .translate(0, -0.042, 0.006);
    geometries.push(ring, frame, stone);
    medallion.add(
      new Mesh(ring, gold),
      new Mesh(frame, gold),
      new Mesh(stone, gem),
    );
    const at = front.at.clone().setZ(front.at.z + over + 0.003);
    hang(bones.chest, medallion, at.setY(at.y - link.wide * 0.6));
    parts.push(medallion);
    loose.push(hangLoose(medallion, facesOf(bones.chest), 0.042, lean));
  }
  const paw = new Vector3();
  for (const [side, low] of [
    [1, bones.frontLowL],
    [-1, bones.frontLowR],
  ] as const) {
    low.getWorldPosition(paw).setY(0.046);
    const leg = fit(
      body,
      (at) => at.x * side > 0.035 && at.z > 0.01 && at.y < 0.12,
    );
    const pair = bangles(leg, side, paw);
    if (pair === null) continue;
    geometries.push(pair);
    parts.push(wear(body, pair, gold));
  }
}
