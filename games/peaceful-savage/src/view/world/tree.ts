import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  PointsMaterial,
  Uint16BufferAttribute,
} from "three";

import { noise, painted } from "../palette.ts";
import { bytesOf } from "../body/people.ts";
import { figures, galaxy, leaves } from "./canopy.ts";
import packed from "./data/tree.json" with { type: "json" };
import { growTree, treeSeed } from "./limbs.ts";
import { buildStrand } from "./strands.ts";

// The ancestor tree in the hall: the book's tree of light. Three strands of trunk twist round each other (the third out of balance, see
// strands.ts) and part into great branches that arch out under the hall's vault, fork, and end in clusters of leaves; roots spread over the floor; the figures of the grands and the
// greats sit along the boughs; a galaxy turns under the vault above. It is the dial of the whole house: moonlit silver and barely
// glowing at the start, its gold lines, leaves and figures warming as wounds are healed and the family comes home, blazing when lit.
export interface Tree {
  readonly group: Group;
  // How lit the tree is (0 to 1), and the time.
  // How lit it is (0 to 1), the time, and how brightly the third strand flares as it lights fully (0 to 1).
  update(lit: number, time: number, dt: number, flare?: number): void;
}

// How the wood stands in the dim house, under the moon, and how it glows when the tree is lit.
const dusk = new Color("#b9a9b4");
const warm = new Color("#ffffff");
const silverLeaf = [
  new Color("#9aa6d8"),
  new Color("#c3c8ea"),
  new Color("#7f8fc8"),
];
const goldLeaf = [
  new Color("#ffcf5a"),
  new Color("#ffe39a"),
  new Color("#42d4c4"),
];

// The wood itself, carved in Blender along the lines the tree grows by (limbs.ts, `art/tree/build.py`). Each corner knows where it is in its
// own limb as if that were straight, so the grain runs true; and how open to the light it is.
function carved(): BufferGeometry {
  const numbers = (from: ArrayLike<number>, size: number, one: number) =>
    new Float32BufferAttribute(
      Float32Array.from(from, (n) => n * one),
      size,
    );
  const shape = new BufferGeometry();
  shape.setAttribute(
    "position",
    new Float32BufferAttribute(
      Float32Array.from(
        new Uint16Array(bytesOf(packed.at)),
        (n, k) => (packed.low[k % 3] ?? 0) + (n / 65_535) * packed.span,
      ),
      3,
    ),
  );
  shape.setAttribute(
    "normal",
    numbers(new Int8Array(bytesOf(packed.to)), 3, 1 / 127),
  );
  shape.setAttribute(
    "grain",
    numbers(new Int16Array(bytesOf(packed.grain)), 3, packed.reach / 32_767),
  );
  // How open it is, which limb it is of, and how far it is from where that limb runs into another.
  const [open = [], own = [], clear = []] = [
    packed.open,
    packed.own,
    packed.clear,
  ].map((one) => new Uint8Array(bytesOf(one)));
  shape.setAttribute(
    "about",
    new Float32BufferAttribute(
      Array.from(open, (n, k) => [
        n / 255,
        own[k] ?? 0,
        (clear[k] ?? 0) / 255,
      ]).flat(),
      3,
    ),
  );
  shape.setIndex(
    new Uint16BufferAttribute(new Uint16Array(bytesOf(packed.index)), 1),
  );
  return shape;
}

export function buildTree(): Tree {
  const random = noise(treeSeed);
  const group = new Group();
  const grown = growTree(random);
  const bark: MeshStandardMaterial = painted(
    { value: 1 },
    {
      color: dusk.clone(),
      emissive: "#ffb03a",
      emissiveIntensity: 0.05,
      stuff: "mahogany",
    },
    // Light lives in the furrows of it: it wells up from the roots, and the ridges stand red against it.
    {
      colour: `
  furrow_ *= vAbout.z; high_ *= vAbout.z;
  diffuseColor.rgb = mix(vec3(0.16, 0.04, 0.017), diffuseColor.rgb, 0.25 + 0.75 * vAbout.z) * (0.22 + 0.78 * vAbout.x * vAbout.x);`,
      glow: `
  {
    float well_ = smoothstep(0.35, 1.0, 0.5 + 0.5 * sin(savageClock * 0.9 - vGrain.z * 2.4 + cloud_(vWhere_ * 1.3) * 7.0));
    totalEmissiveRadiance *= 1.5 * furrow_ * furrow_ * (0.25 + 0.75 * well_) + 0.012;
  }`,
      head: "varying vec3 vAbout;",
      key: "ancestor",
      move: "vGrain = grain + vec3(0.0, 0.0, about.y * 3.7); vAbout = about;",
      vertexHead:
        "attribute vec3 grain; attribute vec3 about; varying vec3 vGrain; varying vec3 vAbout;",
    },
  );
  const wood = new Mesh(carved(), bark);
  wood.castShadow = true;
  wood.receiveShadow = true;
  group.add(wood);
  const crown = leaves(grown.tips, random);
  const sitters = figures(grown.perches, random);
  const stars = galaxy(random);
  const strand = buildStrand();
  group.add(crown, sitters, stars, strand.mesh);
  const tint = new Color();
  let shown = -1;
  return {
    group,
    update(lit, time, dt, flare = 0) {
      const target = Math.max(0, Math.min(1, lit));
      const next =
        shown < 0
          ? target
          : shown + (target - shown) * (1 - Math.exp(-1.5 * dt));
      const changed = Math.abs(next - shown) > 0.004;
      shown = next;
      const pulse = Math.sin(time * 1.4) * 0.5 + 0.5;
      bark.color.copy(dusk).lerp(warm, shown);
      strand.update(shown, time, pulse, flare);
      bark.emissiveIntensity =
        0.12 + shown * 1.6 + pulse * 0.15 * (0.3 + shown);
      // Leaves and figures glow brighter than white as the tree lights, so they bloom.
      if (crown.material instanceof MeshBasicMaterial)
        crown.material.color.setScalar(
          0.6 + shown * 0.95 + pulse * 0.1 + flare * 0.5,
        );
      if (sitters.material instanceof MeshBasicMaterial)
        sitters.material.color.setScalar(0.45 + shown * 1.25);
      if (changed) {
        for (let at = 0; at < crown.count; at += 1) {
          const pick = at % 3;
          tint
            .copy(silverLeaf[pick] ?? dusk)
            .lerp(goldLeaf[pick] ?? warm, shown);
          crown.setColorAt(at, tint);
        }
        if (crown.instanceColor !== null)
          crown.instanceColor.needsUpdate = true;
      }
      stars.rotation.y = time * 0.05;
      if (stars.material instanceof PointsMaterial)
        stars.material.opacity = 0.18 + shown * 0.7;
    },
  };
}
