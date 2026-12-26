import { Euler, Group, type Material, Mesh, Quaternion, Vector3 } from "three";

import type { Burnt } from "./burnt.ts";
import {
  boughAt,
  boughs,
  boulderAt,
  boulders,
  log,
  onTree,
  stumpHeight,
  tilt,
  topples,
} from "./hazards.ts";
import { flameColour, haloColour, hotColour, type Painter } from "./painter.ts";
import { lastShotEnds, shotStarts } from "./story.ts";
import { buildThicket } from "./thicket.ts";

// The hazards as things: each tree toppling on its splintered stump and lying where it falls, the log across the last run, the boughs, the
// boulders tumbling as they bounce and trailing fire, and the pieces of the one blown apart. They stand where `hazards.ts` says they are.
export interface Wreck {
  readonly group: Group;
  // Moves everything to `story` and draws its flames.
  update(story: number, time: number, painter: Painter): void;
}

const up = new Vector3(0, 1, 0);
const spot = new Vector3();
const axis = new Vector3();
const roll = new Quaternion();
const euler = new Euler();

const boughSize = 0.27;
const gravity = 7;

function solid(
  geometry: Mesh["geometry"],
  material: Material,
  into: Group,
): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  into.add(mesh);
  return mesh;
}

export function buildWreck(burnt: Burnt): Wreck {
  const group = new Group();
  const trees = topples.map((tree, k) => {
    const stump = solid(burnt.piece("Stump"), burnt.bark, group);
    stump.position.copy(tree.foot);
    stump.rotation.y = k * 1.7;
    const trunk = solid(burnt.piece("Tree"), burnt.bark, group);
    trunk.scale.setScalar(tree.size);
    return trunk;
  });
  const lying = solid(burnt.piece("Tree"), burnt.bark, group);
  lying.position.copy(log.foot);
  lying.scale.setScalar(log.size);
  lying.quaternion
    .setFromUnitVectors(up, spot.copy(log.way).setY(0.02).normalize())
    .multiply(roll.setFromAxisAngle(up, 2.1));
  const dropping = boughs.map(() => {
    const bough = solid(burnt.piece("Tree"), burnt.bark, group);
    bough.scale.setScalar(boughSize);
    return bough;
  });
  const rolling = boulders.map((boulder, k) => {
    const rock = solid(
      burnt.piece(
        boulder.burst !== undefined || k % 2 === 1 ? "BoulderA" : "BoulderB",
      ),
      burnt.rock,
      group,
    );
    if (boulder.radius > 1) {
      // Its picture stays the size it is on the others.
      const uv = rock.geometry.getAttribute("uv");
      for (let i = 0; i < uv.count; i += 1)
        uv.setXY(i, uv.getX(i) * 2.6, uv.getY(i) * 2.6);
    }
    rock.scale.setScalar(boulder.radius / 0.47);
    return rock;
  });
  const bursts = boulders
    .filter((boulder) => boulder.burst !== undefined)
    .map((boulder) => ({
      boulder,
      // The great one is pulverised: its pieces, and twice as many again, smaller and faster.
      pieces: (boulder.radius > 1 ? [1, 0.5, 0.3] : [1]).flatMap((size, set) =>
        burnt.shards.map((shard) => ({
          mesh: solid(shard.geometry, burnt.rock, group),
          set,
          shard,
          size,
        })),
      ),
    }));
  const thicket = buildThicket(burnt);
  group.add(thicket.group);
  const flames = (
    mesh: Mesh,
    scale: number,
    power: number,
    time: number,
    painter: Painter,
  ): void => {
    mesh.updateMatrix();
    burnt.flames.forEach((flame, k) => {
      const leap = 0.75 + 0.25 * Math.sin(time * 9 + k * 2.3);
      const tall = flame.size * scale * leap * 1.5;
      spot.copy(flame.at).applyMatrix4(mesh.matrix);
      if (spot.y < -0.3) return;
      spot.y = Math.max(0.05, spot.y) + tall * 0.46;
      painter.put(spot, tall, flameColour, power, 1);
    });
  };
  return {
    group,
    update(story, time, painter) {
      topples.forEach((tree, k) => {
        const trunk = trees[k];
        if (trunk === undefined) return;
        trunk.position.copy(onTree(tree, story, 0));
        axis.crossVectors(up, tree.way);
        trunk.quaternion
          .setFromAxisAngle(axis, tilt(tree, story))
          .multiply(roll.setFromAxisAngle(up, k * 2.2));
        const near = Math.abs(story - tree.land) < 1.6;
        if (near) flames(trunk, 1.15 * tree.size, 0.9, time, painter);
        // Its broken foot, white hot as it tears off its stump.
        const tear = Math.max(0, 1 - Math.abs(story - tree.from - 0.35) / 0.7);
        if (tear > 0)
          painter.put(
            spot.copy(tree.foot).setY(stumpHeight + 0.1),
            1.4,
            hotColour,
            0.6 * tear,
            0,
          );
      });
      // Only where the last shot runs: it would stand in the way of the others.
      lying.visible = story >= shotStarts[3] && story < lastShotEnds;
      if (lying.visible) flames(lying, 0.95, 0.8, time, painter);
      boughs.forEach((bough, k) => {
        const mesh = dropping[k];
        if (mesh === undefined) return;
        const falling = bough.land - story;
        mesh.visible = falling < 0.62 && falling > -1.7;
        if (!mesh.visible) return;
        mesh.position.copy(boughAt(bough, story));
        const spin = Math.max(0, falling);
        mesh.quaternion.setFromEuler(
          euler.set(1.45 + spin * 3.4, bough.turn + spin * 2, spin * 2.6),
        );
        // It hangs from its middle, not its foot.
        mesh.position.sub(
          spot.set(0, 2.6 * boughSize, 0).applyQuaternion(mesh.quaternion),
        );
        flames(mesh, 0.62, 1, time, painter);
      });
      boulders.forEach((boulder, k) => {
        const rock = rolling[k];
        if (rock === undefined) return;
        rock.visible =
          story > boulder.from && story < (boulder.burst ?? boulder.at + 1.6);
        if (!rock.visible) return;
        rock.position.copy(boulderAt(boulder, story));
        axis.crossVectors(up, boulder.speed).normalize();
        rock.quaternion.setFromAxisAngle(
          axis,
          (story - boulder.at) *
            (boulder.speed.length() / boulder.radius) *
            0.62,
        );
        const big = boulder.radius > 1;
        painter.put(
          rock.position,
          boulder.radius * (big ? 3.2 : 4.6),
          haloColour,
          0.3,
          0,
        );
        // Fire streaming off behind it; and off the whole top of the great one.
        for (let j = 0; j < (big ? 16 : 9); j += 1) {
          const back = boulderAt(boulder, story - 0.02 - j * 0.024);
          if (big) {
            const a = j * 2.4 + story * 2.6;
            back.x += boulder.radius * 0.95 * Math.cos(a);
            back.y += boulder.radius * (0.35 + 0.65 * Math.abs(Math.sin(a)));
            back.z -= boulder.radius * 0.5;
          } else back.x += 0.16 * Math.sin(time * 17 + j * 2.4);
          back.y += 0.12 + j * 0.035;
          painter.put(
            back,
            big
              ? 1.5 + 0.4 * Math.sin(j * 3.1)
              : boulder.radius * (2.1 - j * 0.15),
            flameColour,
            big ? 0.6 : 0.85 - j * 0.075,
            1,
          );
        }
      });
      for (const { boulder, pieces } of bursts) {
        const at = boulder.burst ?? boulder.at;
        const flown = story - at;
        const from = boulderAt(boulder, at);
        const grown = boulder.radius / 0.5;
        const big = boulder.radius > 1;
        pieces.forEach(({ mesh: piece, set, shard, size }, k) => {
          piece.visible = flown >= 0 && flown < (big ? 1.9 - 0.35 * set : 1);
          if (!piece.visible) return;
          // Out from its middle every way, most of them on past the camera (which is ahead of the fliers, and behind the last run).
          axis.copy(shard.at).normalize();
          if (set > 0)
            axis.set(axis.z, axis.x, -axis.y).multiplyScalar(1 + set);
          piece.position
            .copy(from)
            .addScaledVector(shard.at, grown)
            .addScaledVector(
              axis,
              flown * (big ? 5 : 3.4) + flown * (k % 3) * 1.1,
            );
          piece.position.z += flown * (2.2 + (k % 4) * 0.9) * (big ? -1.3 : 1);
          piece.position.y +=
            flown * (1.6 + (k % 2)) * (big ? 1.9 : 1) -
            (gravity / 2) * flown * flown;
          // The great one's pieces come down and lie where they fall.
          if (big) piece.position.y = Math.max(0.25, piece.position.y);
          const small = big ? 1 - 0.45 * Math.min(1, flown * 3) : 1;
          piece.scale.setScalar(grown * small * size);
          piece.quaternion.setFromAxisAngle(
            spot.set(axis.y, axis.z, axis.x).normalize(),
            flown * (big ? 3.4 : 7 + (k % 5) * 1.6),
          );
          const heat = Math.max(0, 1 - flown);
          painter.put(
            piece.position,
            0.85 * (big ? 2 : 1) * size,
            haloColour,
            0.4 * heat,
            0,
          );
          spot.copy(piece.position).setY(piece.position.y + 0.1);
          painter.put(
            spot,
            0.55 * (big ? 2.2 : 1) * size,
            flameColour,
            0.8 * heat,
            1,
          );
        });
      }
      thicket.update(story, time, painter);
    },
  };
}
