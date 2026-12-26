import {
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";

import { loft, loftHole, loftTree } from "../../rules/places.ts";
import type { PlayState } from "../../rules/types.ts";
import { butterflyModel } from "../fx/butterfly.ts";
import type { Glows } from "../fx/glow.ts";
import type { Particles } from "../fx/particles.ts";
import { rockShape } from "../fx/rocks.ts";
import { groundNoise, metres } from "../lair/build.ts";
import { nightSky } from "../lair/night.ts";
import type { Lamp } from "../lights.ts";
import { dressed } from "../treasures/looks.ts";
import { tuftShape } from "../world/acacias.ts";
import { createKit } from "../world/kit.ts";
import { surfacing } from "../world/stone.ts";
import { cloud, turf } from "./garden-looks.ts";
import { buildGifts, giftColours } from "./gifts.ts";
import { caveEdge } from "./cave.ts";
import { farBelow } from "./hole.ts";
import { buildTree } from "./tree.ts";
import { chance, hangingVines } from "./vines.ts";

// The sky garden: the top of a ruined tower, afloat over a sea of cloud under a great moon. Grass with stars in it has grown over its
// flagstones; broken columns stand round its edge with vines on them; the tree stands in the middle of it all shedding light and petals;
// and seven gifts wait on mossy stones.
export interface Garden {
  readonly group: Group;
  update(
    state: PlayState,
    time: number,
    glows: Glows,
    from: number,
    lamps: Lamp[],
    fire: Particles,
  ): number;
}

const middle = { x: 0, z: metres(loft.z0 + loft.z1) / 2 };
const radius = 10.6;
// The broken flags of the hole show where the turf has fallen in round them.
const holeSize = 0.82;
const holeInTurf = `
{
  vec2 h = vOwn.xz - vec2(${metres(loftHole.x).toFixed(3)}, ${(metres(loftHole.z) - middle.z).toFixed(3)});
  if (length(h) < 1.36 + 0.34 * (wave_(h * 2.7 + 3.0) - 0.5) + 0.10 * (wave_(h * 11.0) - 0.5)) discard;
}`;
const matrix = new Matrix4();
const turn = new Quaternion();
const up = new Vector3(0, 1, 0);
const spot = new Vector3();
const size = new Vector3();
export function buildGarden(amount: number): Garden {
  const group = new Group();
  group.name = "garden";
  const at = new Vector3(middle.x, 0, middle.z);
  const sky = nightSky("#3a2f7c", "#8a7aff", new Vector3(0.42, 0.4, -0.82));
  sky.position.copy(at);
  const kit = createKit();
  const top = new Mesh(
    new CircleGeometry(radius, 72).rotateX(-Math.PI / 2),
    dressed(
      new MeshStandardMaterial(),
      `${holeInTurf}${turf}`,
      {},
      groundNoise,
    ),
  );
  top.position.copy(at);
  top.receiveShadow = true;
  const clouds = new Mesh(
    new CircleGeometry(110, 40).rotateX(-Math.PI / 2),
    dressed(
      new MeshStandardMaterial({ fog: false, transparent: true }),
      cloud,
      {},
      groundNoise,
    ),
  );
  clouds.position.copy(at).setY(-7.5);
  clouds.renderOrder = -1;
  // The tower's broken head, going down into the cloud.
  const drum = new Mesh(
    new CylinderGeometry(radius * 1.005, radius * 0.86, 8, 48, 6, true),
    kit.stone,
  );
  drum.position.copy(at).setY(-4.02);
  group.add(sky, top, clouds, drum);
  // Its parapet: blocks, some gone, some fallen in.
  const blocks = new InstancedMesh(rockShape(1, 3, 0.5, 2), kit.stone, 54);
  blocks.castShadow = true;
  blocks.receiveShadow = true;
  for (let k = 0; k < blocks.count; k += 1) {
    const a = (k / blocks.count) * Math.PI * 2;
    const gone = chance(k + 2) < 0.16;
    const r = radius - 0.42 - (chance(k + 8) < 0.12 ? 0.5 : 0);
    turn.setFromAxisAngle(up, -a + (chance(k) - 0.5) * 0.3);
    blocks.setMatrixAt(
      k,
      matrix.compose(
        spot.set(
          at.x + Math.cos(a) * r,
          0.18 + 0.12 * chance(k + 4),
          at.z + Math.sin(a) * r,
        ),
        turn,
        gone
          ? size.setScalar(0.18)
          : size.set(0.55, 0.62 + 0.5 * chance(k + 6), 0.82),
      ),
    );
  }
  group.add(blocks);
  // Columns, snapped off at their own heights, vines hanging on them.
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const tall = 1.4 + 2.9 * chance(k + 11);
    const place = spot
      .set(at.x + Math.cos(a) * 9.35, 0, at.z + Math.sin(a) * 9.35)
      .clone();
    const column = new Mesh(
      new CylinderGeometry(0.34, 0.4, tall, 18, 4),
      kit.stone,
    );
    column.position.copy(place).setY(tall / 2);
    const base = new Mesh(
      new CylinderGeometry(0.52, 0.58, 0.28, 18),
      kit.stone,
    );
    base.position.copy(place).setY(0.14);
    const cap = new Mesh(rockShape(0.42, k + 2, 0.5, 1), kit.stone);
    cap.position.copy(place).setY(tall);
    for (const part of [column, base, cap]) {
      part.castShadow = true;
      part.receiveShadow = true;
      group.add(part);
    }
    const vine = hangingVines(tall * 0.9, 0.42, 4, k * 7 + 11);
    vine.position.copy(place).setY(tall + 0.05);
    group.add(vine);
  }
  const tree = buildTree(
    new Vector3(metres(loftTree.x), 0, metres(loftTree.z)),
    amount,
  );
  group.add(tree.group);
  // Grass in the moss, thick round the edge and the tree.
  const blades = new InstancedMesh(
    tuftShape(),
    dressed(
      new MeshStandardMaterial({ roughness: 0.8, side: 2 }),
      "totalEmissiveRadiance += diffuseColor.rgb * 0.16 + vec3(0.10, 0.22, 0.30) * smoothstep(0.3, 1.0, vOwn.y) * 0.3;",
    ),
    Math.round(260 + 620 * amount),
  );
  const tints = ["#2f6a4a", "#3f8a58", "#4a7a7a", "#5a9a5a"].map(
    (name) => new Color(name),
  );
  for (let k = 0; k < blades.count; k += 1) {
    const a = chance(k * 1.3) * Math.PI * 2;
    const r = radius * Math.sqrt(chance(k * 1.7 + 5)) * 0.94;
    const [x, z] = [at.x + Math.cos(a) * r, at.z + Math.sin(a) * r];
    const clear =
      Math.hypot(x - metres(loftHole.x), z - metres(loftHole.z)) < 1.6;
    const thick =
      r > 7.6 || Math.hypot(x, z - metres(loftTree.z)) < 2.6 ? 1 : 0.55;
    turn.setFromAxisAngle(up, chance(k + 0.7) * 6.28);
    blades.setMatrixAt(
      k,
      matrix.compose(
        spot.set(x, 0, z),
        turn,
        size.setScalar(clear ? 0 : (0.22 + 0.3 * chance(k + 0.2)) * thick),
      ),
    );
    blades.setColorAt(k, tints[k % 4] ?? new Color("#3f8a58"));
  }
  blades.receiveShadow = true;
  group.add(blades);
  // The hole the vines go down through, its rim of broken flags.
  const holeAt = new Vector3(metres(loftHole.x), 0.02, metres(loftHole.z));
  const vines = hangingVines(5.7, 0.5, 8, 41, 2.3);
  vines.position.copy(holeAt).setY(0);
  const broken = caveEdge(
    new MeshStandardMaterial({ ...surfacing("wall"), color: "#9aa0a8" }),
  );
  broken.rotation.x = Math.PI;
  broken.scale.setScalar(holeSize);
  broken.position.copy(holeAt).setY(-0.03);
  group.add(broken, farBelow(holeAt), vines);
  // Butterflies about the tree.
  const fliers = [0, 1, 2].map(() => butterflyModel());
  for (const { group: one } of fliers) {
    one.scale.setScalar(0.17);
    group.add(one);
  }
  const given = buildGifts(kit);
  group.add(given.group);
  const moonLamp: Lamp = {
    at: new Vector3(at.x + 2, 4.2, at.z - 4.6),
    colour: new Color("#c79aff"),
    flicker: 0,
    power: 22,
    reach: 13,
  };
  return {
    group,
    update(state, time, glows, from, lamps, fire) {
      let glow = from;
      lamps.push(moonLamp);
      tree.ends.forEach((end, k) => {
        if (k % 3 !== 0) return;
        glows.set(
          glow,
          end,
          2.4,
          giftColours[k % 2 === 0 ? "life" : "plasma"],
          0.07 + 0.03 * Math.sin(time + k),
          0,
        );
        glow += 1;
      });
      // Petals coming down on the air, and fireflies.
      for (let k = 0; k < 34; k += 1) {
        const life = (time * (0.05 + 0.03 * chance(k)) + chance(k + 9)) % 1;
        const end = tree.ends[k % tree.ends.length] ?? at;
        spot.set(
          end.x + Math.sin(life * 9 + k) * 0.8 + life * 1.4,
          end.y * (1 - life),
          end.z + Math.cos(life * 7 + k) * 0.8 + life,
        );
        glows.set(
          glow,
          spot,
          0.09,
          giftColours[k % 3 === 0 ? "star" : "life"],
          0.9 * Math.min(1, life * 8) * (1 - life),
          0,
        );
        glow += 1;
      }
      for (let k = 0; k < 18; k += 1) {
        const a = k * 2.4 + time * 0.12;
        const r = 2 + 7 * chance(k + 5);
        spot.set(
          at.x + Math.cos(a) * r,
          0.5 + 0.9 * chance(k) + 0.35 * Math.sin(time * 0.9 + k),
          at.z + Math.sin(a * 1.2) * r,
        );
        glows.set(
          glow,
          spot,
          0.1,
          giftColours.plasma,
          Math.max(0, Math.sin(time * 1.7 + k * 2)) * 1.2,
          0,
        );
        glow += 1;
      }
      fliers.forEach(({ beat, group: one }, k) => {
        const a = time * (0.42 + 0.09 * k) + k * 2.1;
        const r = 2.3 + 0.8 * Math.sin(time * 0.31 + k * 2);
        spot.set(
          metres(loftTree.x) + Math.cos(a) * r,
          1.5 +
            0.5 * k +
            0.35 * Math.sin(time * 1.3 + k) +
            0.06 * Math.sin(time * 6 + k),
          metres(loftTree.z) + Math.sin(a) * r,
        );
        one.rotation.y = Math.atan2(
          spot.x - one.position.x,
          spot.z - one.position.z,
        );
        one.position.copy(spot);
        beat(time, k + 1);
      });
      glow = given.update(state, time, glows, glow, fire);
      vines.rotation.z = 0.01 * Math.sin(time * 0.8);
      return glow;
    },
  };
}
