import {
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
} from "three";

import { ease } from "../beast/stance.ts";
import type { Burnt } from "./burnt.ts";
import { flameColour, haloColour, type Painter } from "./painter.ts";
import { vinesBurstAt, vinesZ } from "./plan.ts";
import { seeded } from "../seeded.ts";
import { shotStarts } from "./story.ts";

// The thicket across the third shot's path: thorny vines as thick as an arm hanging from a fallen bough and clawing up from the ground,
// tangled and burning. The fliers' breath sets it blazing, then it bursts: the vines in the middle are flung out past them end over end,
// those at the sides whip back, and the ragged edge goes on burning.
export interface Thicket {
  readonly group: Group;
  update(story: number, time: number, painter: Painter): void;
}

const kinds = ["Thorn0", "Thorn1", "Thorn2"] as const;
const each = 9;
const spot = new Vector3();
const turn = new Quaternion();
const spin = new Quaternion();
const euler = new Euler();
const size = new Vector3();
const place = new Matrix4();
const ahead = new Vector3(0, 0, 1);

export function buildThicket(burnt: Burnt): Thicket {
  const group = new Group();
  const random = seeded(77);
  const beam = new Mesh(burnt.piece("Tree"), burnt.bark);
  beam.scale.set(0.8, 1.1, 0.8);
  beam.position.set(-3.3, 2.75, vinesZ);
  beam.rotation.z = -Math.PI / 2 + 0.05;
  beam.castShadow = true;
  group.add(beam);
  const meshes = kinds.map((kind) => {
    const mesh = new InstancedMesh(burnt.piece(kind), burnt.bark, each);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  });
  const strands = Array.from({ length: kinds.length * each }, (_, k) => {
    const across = -2.7 + (k / (kinds.length * each - 1)) * 5.4;
    const rising = k % 4 === 3;
    return {
      at: new Vector3(
        across + (random() - 0.5) * 0.3,
        rising ? -0.1 : 2.75 + random() * 0.2,
        vinesZ + (random() - 0.5) * 0.5,
      ),
      out: new Vector3(
        Math.sign(across || 1) * (1.2 + random() * 2.2),
        1.4 + random() * 2.4,
        2.6 + random() * 2.6,
      ),
      // Those that rise from the ground are turned over; all lean across one another.
      lean: (rising ? Math.PI : 0) + (random() - 0.5) * 1.15,
      size: 0.85 + random() * 0.35,
      torn: Math.abs(across) < 1.95,
      turn: random() * 6,
      whirl: (random() - 0.5) * 9,
    };
  });
  return {
    group,
    update(story, time, painter) {
      group.visible = story >= shotStarts[2] && story < shotStarts[3];
      if (!group.visible) return;
      const flown = Math.max(0, story - vinesBurstAt);
      const lit = ease((story - 6.4) / 0.35);
      strands.forEach((strand, k) => {
        const mesh = meshes[k % kinds.length];
        if (mesh === undefined) return;
        const sway = 0.05 * Math.sin(time * 2.6 + k * 1.3);
        spot.copy(strand.at);
        turn.setFromEuler(euler.set(0, strand.turn, strand.lean + sway, "ZXY"));
        if (strand.torn) {
          spot.addScaledVector(strand.out, flown);
          spot.y -= 4.6 * flown * flown;
          turn.premultiply(spin.setFromAxisAngle(ahead, strand.whirl * flown));
        } else
          turn.premultiply(
            spin.setFromAxisAngle(
              ahead,
              Math.sign(strand.at.x) *
                0.9 *
                (1 - Math.exp(-7 * flown)) *
                Math.cos(flown * 9) *
                Math.exp(-2 * flown),
            ),
          );
        mesh.setMatrixAt(
          Math.floor(k / kinds.length),
          place.compose(spot, turn, size.setScalar(strand.size)),
        );
        if (spot.y < -1) return;
        // Flames along it, fiercer once the fliers breathe on it.
        for (let j = 1; j <= 3; j += 1) {
          if (!strand.torn && j === 2) continue;
          const at = new Vector3(0, -0.72 * j, 0).applyMatrix4(place);
          const leap = 0.7 + 0.3 * Math.sin(time * 8 + k * 2.1 + j);
          const tall = (0.42 + 0.25 * lit) * leap;
          at.y += tall * 0.3;
          painter.put(at, tall, flameColour, 0.5 + 0.15 * lit, 1);
        }
      });
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
      const glow = lit * Math.max(0, 1 - flown * 1.2);
      if (glow > 0)
        for (const x of [-1.2, 0, 1.2])
          painter.put(
            spot.set(x, 1.3, vinesZ),
            3.6 * (0.6 + 0.4 * lit),
            haloColour,
            0.12 * glow,
            0,
          );
    },
  };
}
