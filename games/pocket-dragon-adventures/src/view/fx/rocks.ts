import {
  Color,
  DodecahedronGeometry,
  InstancedMesh,
  Matrix4,
  type MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";

import { at } from "../../rules/geometry.ts";
import { roomIds, rooms } from "../../rules/level.ts";
import { fixedSolids, standable } from "../../rules/world.ts";
import { ask } from "../../heard.ts";
import { inside } from "../camera.ts";
import { heightAt } from "../world/relief.ts";

// Loose rocks lying about the Depths' floors, which the dragon kicks as it runs into them: they skip ahead of it, bounce off the walls,
// roll and come to rest where they stop, with a clack. Only seen and heard: the run knows nothing of them.
export interface Rocks {
  readonly mesh: InstancedMesh;
  update(hero: Vector3, yaw: number, speed: number, dt: number): void;
}

interface Rock {
  readonly at: Vector3;
  readonly velocity: Vector3;
  readonly turn: Quaternion;
  readonly axis: Vector3;
  readonly size: number;
  spin: number;
}

const random = (n: number): number => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const gravity = 9.8;

// Where the rocks lie: about one for every fourteen square metres of floor, wherever the dragon could stand.
export function rockSpots(): readonly { x: number; z: number; size: number }[] {
  const spots: { x: number; z: number; size: number }[] = [];
  let seed = 1;
  for (const id of roomIds) {
    if (id === "outside") continue;
    const room = rooms[id];
    const area = ((room.x1 - room.x0) * (room.z1 - room.z0)) / 1e6;
    for (let k = 0; k < Math.round(area / 14); k += 1) {
      seed += 1;
      const x = room.x0 + 400 + random(seed) * (room.x1 - room.x0 - 800);
      const z = room.z0 + 400 + random(seed + 0.5) * (room.z1 - room.z0 - 800);
      if (!standable(at(Math.round(x), Math.round(z)), fixedSolids)) continue;
      spots.push({
        size: 0.05 + random(seed + 0.25) * 0.07,
        x: x / 1000,
        z: z / 1000,
      });
    }
  }
  return spots;
}

export function createRocks(stone: MeshStandardMaterial): Rocks {
  const spots = rockSpots();
  const shape = new DodecahedronGeometry(1, 1);
  const position = shape.getAttribute("position");
  for (let i = 0; i < position.count; i += 1) {
    const k = 0.8 + 0.35 * random(i * 3.1);
    position.setXYZ(
      i,
      position.getX(i) * k,
      position.getY(i) * k * 0.75,
      position.getZ(i) * k,
    );
  }
  shape.computeVertexNormals();
  const material = stone.clone();
  material.color = new Color("#8a857b");
  const mesh = new InstancedMesh(shape, material, Math.max(1, spots.length));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const rocks: Rock[] = spots.map((spot, index) => ({
    at: new Vector3(spot.x, heightAt(spot.x, spot.z) + spot.size * 0.6, spot.z),
    axis: new Vector3(
      random(index),
      random(index + 1),
      random(index + 2),
    ).normalize(),
    size: spot.size,
    spin: 0,
    turn: new Quaternion().setFromAxisAngle(
      new Vector3(0, 1, 0),
      random(index) * 6,
    ),
    velocity: new Vector3(),
  }));
  const matrix = new Matrix4();
  const scale = new Vector3();
  const step = new Quaternion();
  const before = new Vector3();
  let lastClack = -1;
  let clock = 0;
  const place = (): void => {
    rocks.forEach((rock, index) => {
      matrix.compose(rock.at, rock.turn, scale.setScalar(rock.size));
      mesh.setMatrixAt(index, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  place();
  return {
    mesh,
    update(hero, yaw, speed, dt) {
      clock += dt;
      let moved = false;
      for (const rock of rocks) {
        const dx = rock.at.x - hero.x;
        const dz = rock.at.z - hero.z;
        const near = Math.hypot(dx, dz);
        if (
          speed > 0.4 &&
          near < 0.3 + rock.size &&
          rock.velocity.lengthSq() < 1
        ) {
          // Kicked: off the way it was struck, along the way the dragon goes.
          const fx = Math.sin(yaw) * 0.6 + (dx / Math.max(near, 0.01)) * 0.4;
          const fz = -Math.cos(yaw) * 0.6 + (dz / Math.max(near, 0.01)) * 0.4;
          const push = 1.4 + speed * 0.6;
          rock.velocity.set(fx * push, 1.1 + rock.size * 6, fz * push);
          rock.spin = 10 + push * 3;
          if (clock - lastClack > 0.12) {
            ask("kick");
            lastClack = clock;
          }
        }
        if (rock.velocity.lengthSq() < 1e-4) continue;
        moved = true;
        before.copy(rock.at);
        rock.velocity.y -= gravity * dt;
        rock.at.addScaledVector(rock.velocity, dt);
        // Off the walls.
        if (!inside(scale.set(rock.at.x, 1, rock.at.z))) {
          rock.at.x = before.x;
          rock.at.z = before.z;
          rock.velocity.x *= -0.45;
          rock.velocity.z *= -0.45;
        }
        const floor = heightAt(rock.at.x, rock.at.z) + rock.size * 0.6;
        if (rock.at.y < floor) {
          rock.at.y = floor;
          rock.velocity.y =
            Math.abs(rock.velocity.y) > 0.6 ? -rock.velocity.y * 0.35 : 0;
          rock.velocity.x *= 0.82;
          rock.velocity.z *= 0.82;
        }
        if (rock.at.y <= floor + 0.001) {
          const roll = Math.exp(-2.6 * dt);
          rock.velocity.x *= roll;
          rock.velocity.z *= roll;
          rock.spin *= roll;
        }
        rock.turn.premultiply(step.setFromAxisAngle(rock.axis, rock.spin * dt));
        if (rock.velocity.lengthSq() < 0.004 && rock.at.y <= floor + 0.001)
          rock.velocity.set(0, 0, 0);
      }
      if (moved) place();
    },
  };
}
